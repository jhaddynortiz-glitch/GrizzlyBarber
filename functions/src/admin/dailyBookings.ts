/**
 * Agregados diarios de citas del panel (metricas-con-agregados-diarios D1, D3, D4).
 *
 * `metrics_daily/{YYYY-MM-DD}.bookings` guarda los totales de las citas de un día que usan
 * Caja, Conversión y Barberos. Los días anteriores a hoy se leen de ahí; hoy y los días futuros
 * (y un día cerrado sin agregado) se calculan desde sus citas. Lo escriben solo el servidor: un
 * disparador para las citas de días pasados, un trabajo nocturno y el script de carga.
 * `aggregateDay`, `aggregateByDay` y `bookingFieldsChanged` son puras.
 */
import { FieldPath, FieldValue, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { addDays } from '../booking/time.js';

export const METRICS_DAILY = 'metrics_daily';
/** Días que rehace el trabajo nocturno: ayer y los 7 anteriores. */
export const CLOSE_DAYS = 8;

/** Campos de una cita que usan los agregados. */
export interface DailyAppointment {
  id?: string;
  barberId?: string;
  barberName?: string;
  date: string;
  status: string;
  price?: number;
  depositAmount?: number;
  depositStatus?: string;
  balancePaymentMethod?: string | null;
  source?: string;
  cancellation?: { reason?: string; by?: string; released?: boolean } | null;
}

export interface BarberDay {
  cuts: number;
  income: number;
  /** `barberName` de su primera cita cobrada del día (respaldo si ya no está en `barbers`). */
  name: string;
}

/** Totales de las citas de un día (D1). Sin datos personales. */
export interface DayBookings {
  cuts: number;
  income: number;
  qr: number;
  cash: number;
  walkIns: number;
  barbers: Record<string, BarberDay>;
  /** Canceladas sin liberar. */
  cancelled: number;
  noShows: number;
  qrConfirmed: number;
  qrUnpaid: number;
  qrExpired: number;
  cancelledByBarber: number;
  reasons: { reason: string; count: number }[];
  /** No liberadas y no vencidas: base del % de cancelación. */
  valid: number;
}

export const emptyDay = (): DayBookings => ({
  cuts: 0,
  income: 0,
  qr: 0,
  cash: 0,
  walkIns: 0,
  barbers: {},
  cancelled: 0,
  noShows: 0,
  qrConfirmed: 0,
  qrUnpaid: 0,
  qrExpired: 0,
  cancelledByBarber: 0,
  reasons: [],
  valid: 0,
});

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const isReleased = (a: DailyAppointment) =>
  a.status === 'cancelled' && a.cancellation?.released === true;

/** Lo cobrado por QR (adelanto pagado + saldo por QR) y en efectivo (resto). */
export function split(a: DailyAppointment): { qr: number; cash: number } {
  const price = num(a.price);
  const deposit = a.depositStatus === 'paid' ? num(a.depositAmount) : 0;
  const balance = Math.max(price - deposit, 0);
  return a.balancePaymentMethod === 'qr'
    ? { qr: deposit + balance, cash: 0 }
    : { qr: deposit, cash: balance };
}

/** Totales de las citas de un día, en el orden de la consulta (D1). */
export function aggregateDay(appointments: DailyAppointment[]): DayBookings {
  const day = emptyDay();
  const reasons = new Map<string, number>();
  for (const a of appointments) {
    if (a.status === 'completed') {
      const price = num(a.price);
      const s = split(a);
      day.cuts += 1;
      day.income += price;
      day.qr += s.qr;
      day.cash += s.cash;
      if (a.source === 'walk_in') day.walkIns += 1;
      const id = String(a.barberId);
      const b = day.barbers[id] ?? { cuts: 0, income: 0, name: a.barberName ?? '' };
      day.barbers[id] = { cuts: b.cuts + 1, income: b.income + price, name: b.name };
    }
    if (a.status === 'no_show') day.noShows += 1;
    const released = isReleased(a);
    if (a.status === 'cancelled' && !released) {
      day.cancelled += 1;
      if (a.cancellation?.by === 'barber') day.cancelledByBarber += 1;
      const reason = a.cancellation?.reason?.trim() || 'Sin motivo';
      reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    }
    if (!released && a.status !== 'expired') day.valid += 1;
    if (a.source !== 'walk_in' && num(a.depositAmount) > 0) {
      if (
        ['confirmed', 'completed', 'no_show'].includes(a.status) ||
        (a.status === 'cancelled' && !released)
      ) {
        day.qrConfirmed += 1;
      }
      if (released) day.qrUnpaid += 1;
      if (a.status === 'expired') day.qrExpired += 1;
    }
  }
  day.reasons = [...reasons.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((x, y) => x.reason.localeCompare(y.reason, 'es'));
  return day;
}

/** Agrupa por fecha (conservando el orden) y agrega cada día. */
export function aggregateByDay(appointments: DailyAppointment[]): Map<string, DayBookings> {
  const byDate = new Map<string, DailyAppointment[]>();
  for (const a of appointments) byDate.set(a.date, [...(byDate.get(a.date) ?? []), a]);
  return new Map([...byDate].map(([date, list]) => [date, aggregateDay(list)]));
}

/** Fechas "YYYY-MM-DD" de un rango, ambos extremos incluidos. */
export function daysIn(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Suma los días de `[from, to]`; los que no están en el mapa no tuvieron citas. */
export function sumDays(days: Map<string, DayBookings>, from: string, to: string): DayBookings {
  const total = emptyDay();
  const reasons = new Map<string, number>();
  for (const date of daysIn(from, to)) {
    const d = days.get(date);
    if (!d) continue;
    for (const k of [
      'cuts',
      'income',
      'qr',
      'cash',
      'walkIns',
      'cancelled',
      'noShows',
      'qrConfirmed',
      'qrUnpaid',
      'qrExpired',
      'cancelledByBarber',
      'valid',
    ] as const) {
      total[k] += d[k];
    }
    for (const [id, b] of Object.entries(d.barbers)) {
      const t = total.barbers[id] ?? { cuts: 0, income: 0, name: b.name };
      total.barbers[id] = { cuts: t.cuts + b.cuts, income: t.income + b.income, name: t.name };
    }
    for (const r of d.reasons) reasons.set(r.reason, (reasons.get(r.reason) ?? 0) + r.count);
  }
  total.reasons = [...reasons.entries()].map(([reason, count]) => ({ reason, count }));
  return total;
}

// ── Qué cambios recalculan un día (D4) ─────────────────────────────────────

function projection(d: DocumentData | undefined): string {
  if (!d) return '';
  const c = d.cancellation as Record<string, unknown> | null | undefined;
  return JSON.stringify([
    d.date,
    d.status,
    d.price,
    d.depositAmount,
    d.depositStatus,
    d.balancePaymentMethod,
    d.source,
    d.barberId,
    d.barberName,
    c ? [c.reason, c.by, c.released] : null,
  ]);
}

/** Días anteriores a hoy cuyo agregado cambia con esta escritura de una cita. */
export function bookingFieldsChanged(
  before: DocumentData | undefined,
  after: DocumentData | undefined,
  today: string,
): string[] {
  if (projection(before) === projection(after)) return [];
  const dates = [before?.date, after?.date].filter(
    (d): d is string => typeof d === 'string' && d.length > 0 && d < today,
  );
  return [...new Set(dates)];
}

// ── Lectura y escritura ────────────────────────────────────────────────────

const toAppointment = (d: { id: string; data: () => DocumentData | undefined }) =>
  ({ ...(d.data() ?? {}), id: d.id }) as DailyAppointment;

async function readAppointments(db: Firestore, from: string, to: string) {
  const snap =
    from === to
      ? await db.collection('appointments').where('date', '==', from).get()
      : await db.collection('appointments').where('date', '>=', from).where('date', '<=', to).get();
  return snap.docs.map(toAppointment);
}

/** Guarda el agregado sin tocar los contadores del embudo del mismo documento. */
async function writeDay(db: Firestore, date: string, bookings: DayBookings) {
  await db
    .doc(`${METRICS_DAILY}/${date}`)
    .set(
      { bookings, bookingsUpdatedAt: FieldValue.serverTimestamp() },
      { mergeFields: ['bookings', 'bookingsUpdatedAt'] },
    );
}

/** Recalcula el agregado de un día desde sus citas. */
export async function rebuildBookingDay(db: Firestore, date: string): Promise<DayBookings> {
  const bookings = aggregateDay(await readAppointments(db, date, date));
  await writeDay(db, date, bookings);
  return bookings;
}

/** Trabajo nocturno: rehace ayer y los 7 días anteriores (D4). */
export async function closeRecentDays(db: Firestore, today: string): Promise<string[]> {
  const days = Array.from({ length: CLOSE_DAYS }, (_, i) => addDays(today, -(i + 1)));
  for (const day of days) await rebuildBookingDay(db, day);
  return days;
}

/** Agrupa fechas ordenadas en rangos de días seguidos. */
export function contiguous(dates: string[]): { from: string; to: string }[] {
  const out: { from: string; to: string }[] = [];
  for (const d of dates) {
    const last = out.at(-1);
    if (last && addDays(last.to, 1) === d) last.to = d;
    else out.push({ from: d, to: d });
  }
  return out;
}

const isDayBookings = (v: unknown): v is DayBookings =>
  typeof v === 'object' && v !== null && typeof (v as DayBookings).cuts === 'number';

/**
 * Días de `[from, to]` (D3): los cerrados desde su agregado, los cerrados sin agregado y los de
 * hoy en adelante desde sus citas. Devuelve también los documentos de `metrics_daily` leídos
 * (Conversión los usa para el embudo).
 */
export async function loadBookingDays(
  db: Firestore,
  from: string,
  to: string,
  today: string,
): Promise<{ days: Map<string, DayBookings>; metrics: DocumentData[] }> {
  const metricsSnap = await db
    .collection(METRICS_DAILY)
    .where(FieldPath.documentId(), '>=', from)
    .where(FieldPath.documentId(), '<=', to)
    .get();
  const days = new Map<string, DayBookings>();
  const stored = new Map(metricsSnap.docs.map((d) => [d.id, d.data()]));

  const yesterday = addDays(today, -1);
  const missing: string[] = [];
  if (from <= yesterday) {
    for (const date of daysIn(from, to < yesterday ? to : yesterday)) {
      const b = stored.get(date)?.bookings as unknown;
      if (isDayBookings(b)) days.set(date, b);
      else missing.push(date);
    }
  }
  const live: { from: string; to: string }[] = contiguous(missing);
  if (to >= today) live.push({ from: from > today ? from : today, to });

  const read = await Promise.all(live.map((r) => readAppointments(db, r.from, r.to)));
  for (const [date, day] of aggregateByDay(read.flat())) days.set(date, day);
  return { days, metrics: metricsSnap.docs.map((d) => d.data()) };
}
