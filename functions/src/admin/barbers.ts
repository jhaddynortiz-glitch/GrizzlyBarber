/**
 * Gestión de barberos desde el panel (gestion-barberos D1, D3, D4; AD5, AD7): lista con
 * métricas del mes, y quitar el rol reasignando sus citas futuras en una transacción.
 * `barberStatus` y `planReassignment` son puras.
 */
import type { Auth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { ruleForDate } from '../barber/blockRules.js';
import { hoursOnDate, slotId, slotTimes, type ScheduleSource } from '../booking/rules.js';
import { BookingError } from '../booking/store.js';
import { laPazDateKey, laPazInstant } from '../booking/time.js';
import { logAdminAction } from './log.js';
import { monthRange } from './summary.js';

export type BarberStatus = 'active' | 'paused' | 'inactive';

const toDate = (value: unknown): Date | null =>
  value instanceof Timestamp ? value.toDate() : value instanceof Date ? value : null;

export function barberStatus(
  barber: { active?: unknown; pausedUntil?: unknown },
  now: Date,
): BarberStatus {
  if (barber.active === false) return 'inactive';
  const paused = toDate(barber.pausedUntil);
  return paused && paused.getTime() > now.getTime() ? 'paused' : 'active';
}

export interface AdminBarber {
  id: string;
  name: string;
  chairNumber: number;
  email: string | null;
  status: BarberStatus;
  rating: number;
  ratingCount: number;
  monthCuts: number;
  monthIncome: number;
}

export function parseBarberId(data: unknown): string {
  const id = (data as { barberId?: unknown } | null)?.barberId;
  if (typeof id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    throw new BookingError('invalid', 'Barbero inválido.');
  }
  return id;
}

/** Barberos con estado, correo y cortes e ingresos del mes (hora de Bolivia). */
export async function listAdminBarbers(
  db: Firestore,
  auth: Pick<Auth, 'getUsers'>,
  now = new Date(),
): Promise<AdminBarber[]> {
  const month = monthRange(laPazDateKey(now).slice(0, 7));
  const [barbers, done] = await Promise.all([
    db.collection('barbers').get(),
    db
      .collection('appointments')
      .where('date', '>=', month.from)
      .where('date', '<=', month.to)
      .get(),
  ]);
  const uids = barbers.docs
    .map((d) => d.get('userId') as unknown)
    .filter((u): u is string => typeof u === 'string' && u.length > 0);
  const emails = new Map<string, string>();
  if (uids.length) {
    const { users } = await auth.getUsers(uids.map((uid) => ({ uid })));
    for (const u of users) if (u.email) emails.set(u.uid, u.email);
  }
  const cuts = new Map<string, { n: number; total: number }>();
  for (const a of done.docs) {
    if (a.get('status') !== 'completed') continue;
    const id = String(a.get('barberId'));
    const c = cuts.get(id) ?? { n: 0, total: 0 };
    cuts.set(id, { n: c.n + 1, total: c.total + (Number(a.get('price')) || 0) });
  }
  return barbers.docs
    .map((d): AdminBarber => {
      const b = d.data();
      const userId = typeof b.userId === 'string' ? b.userId : '';
      return {
        id: d.id,
        name: typeof b.name === 'string' ? b.name : d.id,
        chairNumber: typeof b.chairNumber === 'number' ? b.chairNumber : 0,
        email: emails.get(userId) ?? null,
        status: barberStatus(b, now),
        rating: typeof b.rating === 'number' ? b.rating : 0,
        ratingCount: typeof b.ratingCount === 'number' ? b.ratingCount : 0,
        monthCuts: cuts.get(d.id)?.n ?? 0,
        monthIncome: Math.round((cuts.get(d.id)?.total ?? 0) * 100) / 100,
      };
    })
    .sort((a, b) => a.chairNumber - b.chairNumber || a.name.localeCompare(b.name, 'es'));
}

/** Citas que se reasignan: aún no empezaron y siguen vigentes. */
const MOVABLE = new Set(['awaiting_payment', 'payment_review', 'confirmed']);

export interface PlanAppointment {
  id: string;
  date: string;
  startTime: string;
  extraSlots?: string[];
  serviceId: string;
  serviceName: string;
  clientName: string;
}

export interface PlanBarber extends ScheduleSource {
  id: string;
  name: string;
  rating: number;
  active: boolean;
  blockedDates?: string[];
  blockRules?: { reason: string; weekdays: number[]; times: string[] }[];
  offerings?: Record<string, { active?: boolean } | undefined>;
}

export interface Move {
  appointmentId: string;
  toBarberId: string;
  toBarberName: string;
}

export interface Conflict {
  appointmentId: string;
  date: string;
  startTime: string;
  clientName: string;
  serviceName: string;
}

/**
 * A quién pasa cada cita (D3). `taken`: ids de slot ocupados (`slotId`). Las citas se recorren
 * por fecha y hora; gana el candidato de mejor rating y luego por nombre.
 */
export function planReassignment(
  appointments: PlanAppointment[],
  candidates: PlanBarber[],
  taken: ReadonlySet<string>,
): { moves: Move[]; conflicts: Conflict[] } {
  const used = new Set(taken);
  const ranked = candidates
    .filter((c) => c.active)
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name, 'es'));
  const moves: Move[] = [];
  const conflicts: Conflict[] = [];
  const ordered = [...appointments].sort((a, b) =>
    `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`),
  );
  for (const a of ordered) {
    const times = slotTimes(a);
    const fits = (c: PlanBarber) => {
      if (!c.offerings?.[a.serviceId]?.active || c.blockedDates?.includes(a.date)) return false;
      const hours = hoursOnDate(c, a.date);
      if (!hours) return false;
      return times.every((t) => {
        const h = Number(t.slice(0, 2));
        return (
          h >= hours.start &&
          h < hours.end &&
          !ruleForDate(c.blockRules, a.date, t) &&
          !used.has(slotId(c.id, a.date, t))
        );
      });
    };
    const to = ranked.find(fits);
    if (!to) {
      conflicts.push({
        appointmentId: a.id,
        date: a.date,
        startTime: a.startTime,
        clientName: a.clientName,
        serviceName: a.serviceName,
      });
      continue;
    }
    for (const t of times) used.add(slotId(to.id, a.date, t));
    moves.push({ appointmentId: a.id, toBarberId: to.id, toBarberName: to.name });
  }
  return { moves, conflicts };
}

/** ¿El slot está ocupado? Las retenciones vencidas no cuentan. */
export function slotTaken(slot: DocumentData, now: Date): boolean {
  if (slot.status !== 'held') return true;
  const until = toDate(slot.heldUntil);
  return until !== null && until.getTime() > now.getTime();
}

interface Snapshot {
  id: string;
  data: () => DocumentData | undefined;
}

/** Arma las entradas del plan desde los documentos leídos. */
function planInputs(
  barberId: string,
  appointments: Snapshot[],
  barbers: Snapshot[],
  slots: Snapshot[],
  now: Date,
) {
  const future = appointments
    .map((d): DocumentData & { id: string } => ({ ...(d.data() ?? {}), id: d.id }))
    .filter(
      (a) =>
        MOVABLE.has(String(a.status)) &&
        laPazInstant(String(a.date), String(a.startTime)).getTime() > now.getTime(),
    );
  const candidates = barbers
    .filter((d) => d.id !== barberId)
    .map((d) => {
      const b = d.data() ?? {};
      return {
        ...(b as PlanBarber),
        id: d.id,
        name: typeof b.name === 'string' ? b.name : d.id,
        rating: typeof b.rating === 'number' ? b.rating : 0,
        active: b.active !== false,
      };
    });
  const taken = new Set(slots.filter((s) => slotTaken(s.data() ?? {}, now)).map((s) => s.id));
  const plan = planReassignment(
    future.map((a) => ({
      id: a.id,
      date: String(a.date),
      startTime: String(a.startTime),
      extraSlots: Array.isArray(a.extraSlots) ? (a.extraSlots as string[]) : undefined,
      serviceId: String(a.serviceId ?? ''),
      serviceName: String(a.serviceName ?? ''),
      clientName: String(a.clientName ?? ''),
    })),
    candidates,
    taken,
  );
  return { future, plan };
}

export interface RemovePreview {
  total: number;
  moves: Move[];
  conflicts: Conflict[];
}

/** Vista previa de la quita (D4): mismas reglas, sin escribir. */
export async function previewRemoveBarber(
  db: Firestore,
  barberId: string,
  now = new Date(),
): Promise<RemovePreview> {
  const today = laPazDateKey(now);
  const [barber, appointments, barbers, slots] = await Promise.all([
    db.doc(`barbers/${barberId}`).get(),
    db
      .collection('appointments')
      .where('barberId', '==', barberId)
      .where('date', '>=', today)
      .get(),
    db.collection('barbers').get(),
    db.collection('slots').where('date', '>=', today).get(),
  ]);
  if (!barber.exists) throw new BookingError('not-found', 'No encontramos a este barbero.');
  const { future, plan } = planInputs(barberId, appointments.docs, barbers.docs, slots.docs, now);
  return { total: future.length, ...plan };
}

export type RemoveResult =
  | { removed: true; moved: number; userId: string | null }
  | { removed: false; conflicts: Conflict[] };

/** Reasigna sus citas futuras y deja al barbero inactivo, todo o nada (D4). */
export async function removeBarberInDb(
  db: Firestore,
  adminId: string,
  barberId: string,
  now = new Date(),
): Promise<RemoveResult> {
  const today = laPazDateKey(now);
  const barberRef = db.doc(`barbers/${barberId}`);
  return db.runTransaction(async (tx) => {
    const [barber, appointments, barbers, slots] = await Promise.all([
      tx.get(barberRef),
      tx.get(
        db.collection('appointments').where('barberId', '==', barberId).where('date', '>=', today),
      ),
      tx.get(db.collection('barbers')),
      tx.get(db.collection('slots').where('date', '>=', today)),
    ]);
    if (!barber.exists) throw new BookingError('not-found', 'No encontramos a este barbero.');
    // `formerUserId` permite repetir la quita si fallaron los claims después del commit.
    const linked: unknown = barber.get('userId') ?? barber.get('formerUserId');
    const userId = typeof linked === 'string' && linked ? linked : null;
    const { future, plan } = planInputs(barberId, appointments.docs, barbers.docs, slots.docs, now);
    if (plan.conflicts.length) return { removed: false, conflicts: plan.conflicts };

    const slotById = new Map(slots.docs.map((s) => [s.id, s]));
    const byId = new Map(future.map((a) => [a.id, a]));
    for (const move of plan.moves) {
      const a = byId.get(move.appointmentId)!;
      for (const t of slotTimes({
        startTime: a.startTime as unknown,
        extraSlots: a.extraSlots as unknown,
      })) {
        const old = slotById.get(slotId(barberId, String(a.date), t));
        const status: unknown =
          old?.get('status') ?? (a.status === 'awaiting_payment' ? 'held' : 'booked');
        tx.set(db.doc(`slots/${slotId(move.toBarberId, String(a.date), t)}`), {
          barberId: move.toBarberId,
          date: String(a.date),
          startTime: t,
          status,
          heldUntil: (old?.get('heldUntil') as unknown) ?? null,
          appointmentId: a.id,
        });
        if (old && old.get('appointmentId') === a.id) tx.delete(old.ref);
      }
      tx.update(db.doc(`appointments/${a.id}`), {
        barberId: move.toBarberId,
        barberName: move.toBarberName,
        reassignedFrom: barberId,
        updatedAt: FieldValue.serverTimestamp(),
      });
      await logAdminAction(
        db,
        {
          adminId,
          action: 'reassign-appointment',
          target: `appointments/${a.id}`,
          details: { from: barberId, to: move.toBarberId },
        },
        tx,
      );
    }
    tx.update(barberRef, {
      active: false,
      userId: null,
      formerUserId: userId,
      removedAt: FieldValue.serverTimestamp(),
    });
    await logAdminAction(
      db,
      {
        adminId,
        action: 'remove-barber',
        target: `barbers/${barberId}`,
        details: { userId, moved: plan.moves.length },
      },
      tx,
    );
    return { removed: true, moved: plan.moves.length, userId };
  });
}

/** Claims sin rol de barbero; conserva el resto (p. ej. `admin`). */
export function clientClaims(
  current: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const claims = { ...(current ?? {}) };
  delete claims.role;
  delete claims.barberId;
  return claims;
}

/** Lo justo de Firebase Auth para cambiar claims (el `Auth` del Admin SDK lo cumple). */
export interface ClaimsAuth {
  getUser(uid: string): Promise<{ customClaims?: Record<string, unknown> }>;
  setCustomUserClaims(uid: string, claims: Record<string, unknown> | null): Promise<void>;
}

/** Quita el rol: transacción y luego claims de la cuenta vinculada (D4). */
export async function removeBarber(
  db: Firestore,
  auth: ClaimsAuth,
  adminId: string,
  barberId: string,
  now = new Date(),
): Promise<{ removed: true; moved: number } | { removed: false; conflicts: Conflict[] }> {
  const result = await removeBarberInDb(db, adminId, barberId, now);
  if (!result.removed) return result;
  if (result.userId) {
    const user = await auth.getUser(result.userId);
    if (user.customClaims?.barberId === barberId || user.customClaims?.role === 'barber') {
      await auth.setCustomUserClaims(result.userId, clientClaims(user.customClaims));
    }
  }
  return { removed: true, moved: result.moved };
}
