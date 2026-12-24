/**
 * Gestión de barberos desde el panel (gestion-barberos D1, D3, D4; AD5, AD7): lista con
 * métricas del mes, y quitar el rol reasignando sus citas futuras en una transacción.
 * `barberStatus` y `planReassignment` son puras.
 */
import type { Auth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { logger } from 'firebase-functions/v2';
import { ruleForDate } from '../barber/blockRules.js';
import { activeWorkDaysFromSchedule, type WeeklyScheduleMap } from '../barber/weeklySchedule.js';
import { hoursOnDate, slotId, slotTimes, type ScheduleSource } from '../booking/rules.js';
import { BookingError } from '../booking/store.js';
import { laPazDateKey, laPazInstant } from '../booking/time.js';
import { slugOf } from '../catalog/service.js';
import { setClientRole, type ClientRole } from './clientIndex.js';
import { loadBookingDays, sumDays } from './dailyBookings.js';
import { logAdminAction } from './log.js';
import { monthRange } from './summary.js';

export type BarberStatus = 'active' | 'paused' | 'inactive';

const DEFAULT_INITIAL_SCHEDULE: WeeklyScheduleMap = {
  '0': null,
  '1': { start: 9, end: 21 },
  '2': { start: 9, end: 21 },
  '3': { start: 9, end: 21 },
  '4': { start: 9, end: 21 },
  '5': { start: 9, end: 21 },
  '6': { start: 9, end: 21 },
};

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
  const today = laPazDateKey(now);
  const month = monthRange(today.slice(0, 7));
  // Días cerrados desde los agregados; hoy y el resto del mes, en vivo (metricas-con-agregados-diarios).
  const [barbers, { days }] = await Promise.all([
    db.collection('barbers').get(),
    loadBookingDays(db, month.from, month.to, today),
  ]);
  const uids = barbers.docs
    .map((d) => d.get('userId') as unknown)
    .filter((u): u is string => typeof u === 'string' && u.length > 0);
  const emails = new Map<string, string>();
  if (uids.length) {
    const { users } = await auth.getUsers(uids.map((uid) => ({ uid })));
    for (const u of users) if (u.email) emails.set(u.uid, u.email);
  }
  const monthTotals = sumDays(days, month.from, month.to).barbers;
  const cuts = new Map(
    Object.entries(monthTotals).map(([id, b]) => [id, { n: b.cuts, total: b.income }]),
  );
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

/** ¿La cita se reasigna? Sigue vigente y todavía no empezó. */
const isMovable = (a: DocumentData, now: Date) =>
  MOVABLE.has(String(a.status)) &&
  laPazInstant(String(a.date), String(a.startTime)).getTime() > now.getTime();

/** Fechas de las citas que se pueden mover: los únicos días cuyos horarios importan (D6). */
export function movableDates(appointments: Snapshot[], now: Date): string[] {
  const dates = appointments
    .map((d) => d.data() ?? {})
    .filter((a) => isMovable(a, now))
    .map((a) => String(a.date));
  return [...new Set(dates)].sort();
}

/** Grupos de hasta 30 fechas (límite de `in` en Firestore). */
export function dateChunks(dates: string[]): string[][] {
  const out: string[][] = [];
  for (let i = 0; i < dates.length; i += 30) out.push(dates.slice(i, i + 30));
  return out;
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
    .filter((a) => isMovable(a, now));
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
  const [barber, appointments, barbers] = await Promise.all([
    db.doc(`barbers/${barberId}`).get(),
    db
      .collection('appointments')
      .where('barberId', '==', barberId)
      .where('date', '>=', today)
      .get(),
    db.collection('barbers').get(),
  ]);
  if (!barber.exists) throw new BookingError('not-found', 'No encontramos a este barbero.');
  // Solo los horarios de los días con citas por mover (metricas-con-agregados-diarios D6).
  const slotSnaps = await Promise.all(
    dateChunks(movableDates(appointments.docs, now)).map((dates) =>
      db.collection('slots').where('date', 'in', dates).get(),
    ),
  );
  const slots = slotSnaps.flatMap((s) => s.docs);
  const { future, plan } = planInputs(barberId, appointments.docs, barbers.docs, slots, now);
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
    const [barber, appointments, barbers] = await Promise.all([
      tx.get(barberRef),
      tx.get(
        db.collection('appointments').where('barberId', '==', barberId).where('date', '>=', today),
      ),
      tx.get(db.collection('barbers')),
    ]);
    if (!barber.exists) throw new BookingError('not-found', 'No encontramos a este barbero.');
    // Solo los horarios de los días con citas por mover (D6); se leen antes de escribir.
    const slotSnaps = await Promise.all(
      dateChunks(movableDates(appointments.docs, now)).map((dates) =>
        tx.get(db.collection('slots').where('date', 'in', dates)),
      ),
    );
    const slots = { docs: slotSnaps.flatMap((s) => s.docs) };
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

/**
 * Saca o devuelve a la cuenta de la lista de clientes del panel (clientes-paginacion-y-contadores
 * D2). Un fallo no deshace el cambio de rol: se registra y la fila se repara con el script.
 */
async function syncClientRole(db: Firestore, uid: string, role: ClientRole) {
  try {
    await setClientRole(db, uid, role);
  } catch (error) {
    logger.warn('No se actualizó el rol en adminClients', { uid, role, error: String(error) });
  }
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
      await syncClientRole(db, result.userId, 'client');
    }
  }
  return { removed: true, moved: result.moved };
}

export const lookupUserEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email('Escribe un correo válido.'),
});

export const assignBarberSchema = z.object({
  uid: z.string().trim().min(1, 'Falta el usuario.').max(128, 'Usuario inválido.'),
  chairNumber: z
    .number()
    .int('El sillón debe ser un número entero.')
    .min(1, 'El sillón mínimo es 1.')
    .max(99, 'El sillón máximo es 99.'),
});

function parseWithSchema<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new BookingError('invalid', parsed.error.issues[0]?.message ?? 'Datos inválidos.');
  }
  return parsed.data;
}

export function parseLookupUserEmail(data: unknown): { email: string } {
  return parseWithSchema(lookupUserEmailSchema, data);
}

export function parseAssignBarber(data: unknown): { uid: string; chairNumber: number } {
  return parseWithSchema(assignBarberSchema, data);
}

export interface LookupAuth {
  getUserByEmail(email: string): Promise<{
    uid: string;
    email?: string;
    displayName?: string;
    phoneNumber?: string;
    customClaims?: Record<string, unknown>;
  }>;
}

export interface AssignAuth extends ClaimsAuth {
  getUser(uid: string): Promise<{
    uid?: string;
    email?: string;
    displayName?: string;
    customClaims?: Record<string, unknown>;
  }>;
}

export interface UserLookupResult {
  uid: string;
  email: string;
  displayName: string;
  phone: string | null;
  isBarber: boolean;
  isAdmin: boolean;
  roleLabel: string;
}

/** Busca una cuenta registrada por correo para asignarle el rol de barbero (agregar-barbero D1). */
export async function lookupUserByEmail(
  db: Firestore,
  auth: LookupAuth,
  email: string,
): Promise<UserLookupResult> {
  let user: Awaited<ReturnType<LookupAuth['getUserByEmail']>>;
  try {
    user = await auth.getUserByEmail(email);
  } catch {
    throw new BookingError('not-found', 'No existe una cuenta registrada con ese correo.');
  }

  const userDoc = await db.doc(`users/${user.uid}`).get();
  const rawName: unknown = userDoc.get('displayName');
  const displayName =
    (typeof rawName === 'string' && rawName.trim()) ||
    user.displayName?.trim() ||
    (user.email ?? email).split('@')[0];

  const rawPhone: unknown = userDoc.get('phone');
  const phone =
    (typeof rawPhone === 'string' && rawPhone.trim()) || user.phoneNumber?.trim() || null;

  const isBarber = user.customClaims?.role === 'barber';
  const isAdmin = user.customClaims?.admin === true;
  const roleLabel = isBarber
    ? isAdmin
      ? 'Barbero · Admin'
      : 'Barbero'
    : isAdmin
      ? 'Cliente · Admin'
      : 'Cliente';

  return {
    uid: user.uid,
    email: user.email ?? email,
    displayName,
    phone,
    isBarber,
    isAdmin,
    roleLabel,
  };
}

/**
 * Convierte una cuenta existente en barbero: crea `barbers/{id}` sin jornada ni servicios activos,
 * registra `assign-barber` en `adminLog` y asigna los claims preservando `admin` (agregar-barbero D1).
 */
export async function assignBarber(
  db: Firestore,
  auth: AssignAuth,
  adminId: string,
  input: { uid: string; chairNumber: number },
): Promise<{ barberId: string; name: string; chairNumber: number }> {
  let user: Awaited<ReturnType<AssignAuth['getUser']>>;
  try {
    user = await auth.getUser(input.uid);
  } catch {
    throw new BookingError('not-found', 'No encontramos esa cuenta.');
  }

  if (user.customClaims?.role === 'barber') {
    throw new BookingError('invalid', 'Esta cuenta ya tiene el rol de barbero.');
  }

  const userDoc = await db.doc(`users/${input.uid}`).get();
  const rawName: unknown = userDoc.get('displayName');
  const name =
    (typeof rawName === 'string' && rawName.trim()) ||
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    'Barbero';

  let barberId = '';
  await db.runTransaction(async (tx) => {
    const [barbersSnap, shopSnap] = await Promise.all([
      tx.get(db.collection('barbers')),
      tx.get(db.doc('business_config/shop')),
    ]);
    const rawShopSchedule: unknown = shopSnap.exists ? shopSnap.get('schedule') : null;
    const initialSchedule: WeeklyScheduleMap =
      rawShopSchedule && typeof rawShopSchedule === 'object'
        ? (rawShopSchedule as WeeklyScheduleMap)
        : DEFAULT_INITIAL_SCHEDULE;
    const initialWorkDays = activeWorkDaysFromSchedule(initialSchedule);
    const existingIds = new Set<string>();

    for (const doc of barbersSnap.docs) {
      existingIds.add(doc.id);
      if (doc.get('active') === false) continue;
      if (doc.get('userId') === input.uid) {
        throw new BookingError('invalid', 'Esta cuenta ya está vinculada a un barbero activo.');
      }
      if (doc.get('chairNumber') === input.chairNumber) {
        const owner: unknown = doc.get('name');
        const ownerName = typeof owner === 'string' && owner ? owner : 'otro barbero';
        throw new BookingError(
          'invalid',
          `El sillón #${input.chairNumber} ya está ocupado por ${ownerName}.`,
        );
      }
    }

    const baseSlug = slugOf(name);
    let candidate = baseSlug;
    let suffix = 2;
    while (existingIds.has(candidate)) {
      candidate = `${baseSlug}-${suffix++}`;
    }
    barberId = candidate;

    tx.set(db.doc(`barbers/${barberId}`), {
      userId: input.uid,
      name,
      rank: 'Barbero',
      bio: '',
      specialties: [],
      shift: 'afternoon',
      hours: null,
      workDays: initialWorkDays,
      schedule: initialSchedule,
      chairNumber: input.chairNumber,
      rating: 0,
      ratingCount: 0,
      cutsCount: 0,
      active: true,
      offerings: {},
      createdAt: FieldValue.serverTimestamp(),
    });

    await logAdminAction(
      db,
      {
        adminId,
        action: 'assign-barber',
        target: `barbers/${barberId}`,
        details: { userId: input.uid, chairNumber: input.chairNumber, name },
      },
      tx,
    );
  });

  await auth.setCustomUserClaims(input.uid, {
    ...(user.customClaims ?? {}),
    role: 'barber',
    barberId,
  });
  await syncClientRole(db, input.uid, 'barber');

  return { barberId, name, chairNumber: input.chairNumber };
}

export const setBarberDaySchema = z.object({
  barberId: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Barbero inválido.')
    .optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida.'),
  inactive: z.boolean(),
});

export function parseSetBarberDay(data: unknown): {
  barberId?: string;
  date: string;
  inactive: boolean;
} {
  return parseWithSchema(setBarberDaySchema, data);
}

/**
 * Marca o desmarca un día inactivo en `barbers/{id}.blockedDates` (barbero dueño o admin).
 * Depura fechas pasadas, limpia `extraDays[date]` al marcar inactivo y registra en `adminLog` si actúa un admin.
 */
export async function setBarberDayInactive(
  db: Firestore,
  adminId: string | undefined,
  input: { barberId: string; date: string; inactive: boolean },
  now = new Date(),
): Promise<{ barberId: string; date: string; inactive: boolean }> {
  const today = laPazDateKey(now);
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`barbers/${input.barberId}`);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new BookingError('not-found', 'No encontramos a este barbero.');
    }
    const data = snap.data() as { blockedDates?: string[]; extraDays?: Record<string, unknown> };
    const keptBlocked = (data.blockedDates ?? []).filter((d) => d >= today && d !== input.date);
    const blockedDates = input.inactive ? [...keptBlocked, input.date].sort() : keptBlocked;
    const keptExtra = Object.fromEntries(
      Object.entries(data.extraDays ?? {}).filter(
        ([d]) => d >= today && (!input.inactive || d !== input.date),
      ),
    );
    tx.update(ref, { blockedDates, extraDays: keptExtra });
    if (adminId) {
      await logAdminAction(
        db,
        {
          adminId,
          action: 'toggle-barber-day',
          target: `barbers/${input.barberId}`,
          details: { date: input.date, inactive: input.inactive },
        },
        tx,
      );
    }
  });
  return input;
}
