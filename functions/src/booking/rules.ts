/**
 * Reglas de la reserva en el servidor (puras). El servidor es la autoridad; el frontend solo muestra.
 * Diseño: openspec/changes/pago-qr/design.md D2, D3, D5. Producto: §6.1, §6.3.
 */
import { addDays, laPazDateKey, laPazInstant, weekdayOf } from './time.js';

/** Adelanto fijo por defecto (pago-qr-estatico-bnb); se configura en `business_config/shop`. */
export const DEFAULT_DEPOSIT = 10;
/** Minutos para pagar con el QR y tocar "Ya pagué" (retención del horario): 10 (producto P3). */
export const HOLD_MINUTES = 10;
export const BOOKING_DAYS = 10;
const ALLOWED_BOOKING_DAYS = new Set([5, 7, 10, 14, 30]);

export function parseBookingDays(value: unknown): number {
  return typeof value === 'number' && ALLOWED_BOOKING_DAYS.has(value) ? value : BOOKING_DAYS;
}

export function parseHoldMinutes(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 5 && value <= 60
    ? value
    : HOLD_MINUTES;
}
/** Minutos desde el inicio de la hora en curso durante los cuales se permite reservarla. */
export const CURRENT_BLOCK_CUTOFF_MINUTES = 15;

/**
 * Modo de pruebas (provisional): `ALLOW_PAST_BOOKINGS=true` en functions/.env.<proyecto> permite
 * reservar y registrar walk-ins en horas de hoy que ya pasaron. Debe estar apagado en producción.
 */
export const pastBookingsAllowed = () => process.env.ALLOW_PAST_BOOKINGS === 'true';

export type Shift = 'morning' | 'afternoon';

const SHIFT_HOURS: Record<Shift, [number, number]> = { morning: [9, 14], afternoon: [14, 21] };

/** Horario del barbero: horas en punto, `end` exclusivo (horario-por-barbero D1). */
export interface WorkHours {
  start: number;
  end: number;
}

/** Horario semanal: claves "0" (domingo) … "6" (sábado); ausente o `null` = descanso (horario-por-dia D1). */
export type WeeklySchedule = Partial<Record<string, WorkHours | null>>;

export interface ScheduleSource {
  shift?: Shift;
  hours?: WorkHours | null;
  workDays?: number[];
  schedule?: WeeklySchedule | null;
  /** Días de descanso habilitados para una eventualidad: "YYYY-MM-DD" → horario (dia-extra-barbero D1). */
  extraDays?: Record<string, WorkHours> | null;
}

/**
 * Horario de un día de la semana (0 = domingo), o `null` si descansa (horario-por-dia D1).
 * Sin `schedule` (datos anteriores): `hours` o el turno en sus `workDays`, con el domingo cerrado.
 */
export function hoursOn(barber: ScheduleSource, weekday: number): WorkHours | null {
  if (barber.schedule) return barber.schedule[String(weekday)] ?? null;
  if (weekday === 0 || !(barber.workDays ?? []).includes(weekday)) return null;
  if (barber.hours) return barber.hours;
  const [start, end] = SHIFT_HOURS[barber.shift ?? 'morning'];
  return { start, end };
}

/** Horario de una fecha "YYYY-MM-DD": el día extra si lo habilitó, si no el de su día de la semana. */
export function hoursOnDate(barber: ScheduleSource, date: string): WorkHours | null {
  return barber.extraDays?.[date] ?? hoursOn(barber, weekdayOf(date));
}

/** Horas de inicio de los bloques de una fecha (vacío si descansa). */
export function blockStartsOn(barber: ScheduleSource, date: string): string[] {
  const hours = hoursOnDate(barber, date);
  return hours ? startsOf(hours.start, hours.end) : [];
}

/** Días de la semana con horario. */
export function workingWeekdays(barber: ScheduleSource): number[] {
  return [0, 1, 2, 3, 4, 5, 6].filter((d) => hoursOn(barber, d) !== null);
}

const startsOf = (from: number, to: number) =>
  Array.from(
    { length: Math.max(0, to - from) },
    (_, i) => `${String(from + i).padStart(2, '0')}:00`,
  );

/**
 * Horas de inicio de los bloques de 1 h: de un turno, o del barbero ese día de la semana
 * (vacío si descansa).
 */
export function blockStarts(source: Shift): string[];
export function blockStarts(source: ScheduleSource, weekday: number): string[];
export function blockStarts(source: Shift | ScheduleSource, weekday?: number): string[] {
  if (typeof source === 'string') return startsOf(...SHIFT_HOURS[source]);
  const hours = hoursOn(source, weekday ?? 1);
  return hours ? startsOf(hours.start, hours.end) : [];
}

export interface ServiceData {
  name: string;
  active: boolean;
}

export interface OfferingData {
  price: number;
  durationMinutes: number;
  active: boolean;
}

export interface BarberData {
  name: string;
  active: boolean;
  shift?: Shift;
  hours?: WorkHours | null;
  workDays?: number[];
  schedule?: WeeklySchedule | null;
  extraDays?: Record<string, WorkHours> | null;
  blockedDates?: string[];
  /** Bloqueos recurrentes (bloquear-horas-recurrentes D1). */
  blockRules?: { reason: string; weekdays: number[]; times: string[] }[];
  offerings: Record<string, OfferingData | undefined>;
}

export interface BookingRequest {
  serviceId: string;
  barberId: string;
  date: string;
  startTime: string;
  /** Código de cupón en mayúsculas (cupones-y-promociones D4). */
  couponCode?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:00$/;

/** Lee y valida la forma de la solicitud; cualquier otro campo (p. ej. un monto) se ignora. */
export function parseRequest(data: unknown): BookingRequest | null {
  if (typeof data !== 'object' || data === null) return null;
  const { serviceId, barberId, date, startTime } = data as Record<string, unknown>;
  if (
    typeof serviceId !== 'string' ||
    typeof barberId !== 'string' ||
    typeof date !== 'string' ||
    typeof startTime !== 'string' ||
    !serviceId ||
    !barberId ||
    !DATE.test(date) ||
    !TIME.test(startTime)
  ) {
    return null;
  }
  const { couponCode } = data as Record<string, unknown>;
  if (couponCode === undefined || couponCode === null || couponCode === '') {
    return { serviceId, barberId, date, startTime };
  }
  const code = typeof couponCode === 'string' ? normalizeCouponCode(couponCode) : null;
  if (!code) return null;
  return { serviceId, barberId, date, startTime, couponCode: code };
}

/** Código de cupón en mayúsculas, o `null` si no tiene la forma válida (cupones-y-promociones D7). */
export function normalizeCouponCode(code: string): string | null {
  const value = code.trim().toUpperCase();
  return /^[A-Z0-9-]{4,20}$/.test(value) ? value : null;
}

/** "10:00" → "11:00". */
export function nextHour(time: string): string {
  return `${String(Number(time.slice(0, 2)) + 1).padStart(2, '0')}:00`;
}

/** Cantidad de bloques consecutivos de 1 h que ocupa una duración (30–360 min). */
export function blocksForDuration(durationMinutes: number): number {
  if (!Number.isFinite(durationMinutes) || durationMinutes <= 60) return 1;
  return Math.ceil(durationMinutes / 60);
}

/** Horas en punto consecutivas desde `startTime`; vacío si supera las 23:00. */
export function consecutiveHours(startTime: string, count: number): string[] {
  const start = Number(startTime.slice(0, 2));
  if (!Number.isInteger(start) || count < 1 || start + count - 1 > 23) return [];
  return Array.from({ length: count }, (_, i) => `${String(start + i).padStart(2, '0')}:00`);
}

/** Bloques que ocupa una cita: el de inicio y los adicionales en `extraSlots` (D4). */
export function slotTimes(appointment: { startTime?: unknown; extraSlots?: unknown }): string[] {
  const extra = Array.isArray(appointment.extraSlots)
    ? appointment.extraSlots.filter((t): t is string => typeof t === 'string')
    : [];
  return [String(appointment.startTime), ...extra];
}

/**
 * Verifica que `totalBlocks` bloques consecutivos (incluyendo `startTime`) estén dentro del
 * horario del barbero ese día y sin bloqueos recurrentes. `null` si sirve.
 */
export function consecutiveBlocksProblem(
  barber: BarberData,
  date: string,
  startTime: string,
  totalBlocks: number,
  reasonLabel = 'este servicio',
): string | null {
  const hours = consecutiveHours(startTime, totalBlocks);
  if (hours.length !== totalBlocks) {
    return `El último horario no alcanza para ${reasonLabel} (${totalBlocks} h seguidas).`;
  }
  const starts = blockStartsOn(barber, date);
  const weekday = weekdayOf(date);
  for (const h of hours.slice(1)) {
    const blocked = (barber.blockRules ?? []).some(
      (r) => r.weekdays.includes(weekday) && r.times.includes(h),
    );
    if (!starts.includes(h) || blocked) {
      return `El horario siguiente (${h}) no está disponible para ${reasonLabel}.`;
    }
  }
  return null;
}

/**
 * Para 2 personas: la hora siguiente debe ser del horario del barbero ese día y no estar
 * bloqueada por una regla recurrente (cupones-y-promociones D4). `null` si sirve.
 */
export function pairProblem(barber: BarberData, date: string, startTime: string): string | null {
  const next = nextHour(startTime);
  const weekday = weekdayOf(date);
  const blocked = (barber.blockRules ?? []).some(
    (r) => r.weekdays.includes(weekday) && r.times.includes(next),
  );
  if (!blockStartsOn(barber, date).includes(next) || blocked) {
    return 'Para 2 personas necesitas también la hora siguiente libre.';
  }
  return null;
}

/** Mensaje de error para el cliente, o `null` si la reserva es válida. */
export function validateBooking(
  request: BookingRequest,
  service: ServiceData | null,
  barber: BarberData | null,
  now: Date,
  bookingDays = BOOKING_DAYS,
): string | null {
  if (!service?.active) return 'El servicio no está disponible.';
  if (!barber?.active) return 'El barbero no está disponible.';
  if (!barber.offerings[request.serviceId]?.active) return 'El barbero no ofrece este servicio.';

  const windowDays = parseBookingDays(bookingDays);
  const today = laPazDateKey(now);
  const last = addDays(today, windowDays - 1);
  if (request.date < today || request.date > last) {
    return `Solo se puede reservar hoy y los ${windowDays - 1} días siguientes.`;
  }
  const weekday = weekdayOf(request.date);
  if (
    hoursOnDate(barber, request.date) === null ||
    (barber.blockedDates ?? []).includes(request.date)
  ) {
    return 'El barbero no atiende ese día.';
  }
  if (!blockStartsOn(barber, request.date).includes(request.startTime)) {
    return 'Ese horario no es del horario del barbero.';
  }
  // El bloque en curso se puede reservar solo durante los primeros `CURRENT_BLOCK_CUTOFF_MINUTES`
  // minutos en hora de Bolivia (UTC−4); después se rechaza.
  if (!pastBookingsAllowed()) {
    const startMs = laPazInstant(request.date, request.startTime).getTime();
    if (startMs + 60 * 60_000 <= now.getTime()) {
      return 'Ese horario ya pasó.';
    }
    if (startMs + CURRENT_BLOCK_CUTOFF_MINUTES * 60_000 <= now.getTime()) {
      return `El plazo de ${CURRENT_BLOCK_CUTOFF_MINUTES} minutos para reservar esta hora ya pasó.`;
    }
  }
  if (
    (barber.blockRules ?? []).some(
      (r) => r.weekdays.includes(weekday) && r.times.includes(request.startTime),
    )
  ) {
    return 'Ese horario no está disponible.';
  }
  return null;
}

/** Adelanto fijo (Bs 10 o el de la barbería), sin superar el precio; a 2 decimales. */
export function depositFor(price: number, deposit: unknown = DEFAULT_DEPOSIT): number {
  const fixed = typeof deposit === 'number' && deposit > 0 ? deposit : DEFAULT_DEPOSIT;
  return Math.round(Math.min(fixed, price) * 100) / 100;
}

export function holdDeadline(now: Date, holdMinutes = HOLD_MINUTES): Date {
  return new Date(now.getTime() + parseHoldMinutes(holdMinutes) * 60_000);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** "#GB-XXXXX" sin caracteres ambiguos (0/O, 1/I). */
export function bookingCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 5; i++) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return `#GB-${code}`;
}

/** Id del documento de `slots`: "mateo-silva_2026-11-24_1500". */
export function slotId(barberId: string, date: string, startTime: string): string {
  return `${barberId}_${date}_${startTime.replace(':', '')}`;
}

export type SlotStatus = 'held' | 'booked' | 'walk_in' | 'blocked';

export interface SlotData {
  status: SlotStatus;
  heldUntil: Date | null;
  appointmentId: string;
}

/**
 * ¿El bloque está tomado para esta reserva? Las retenciones del mismo cliente que se van a
 * liberar (`releasing`) y las vencidas no cuentan.
 */
export function isSlotTaken(slot: SlotData, now: Date, releasing: ReadonlySet<string>): boolean {
  if (slot.status !== 'held') return true;
  if (releasing.has(slot.appointmentId)) return false;
  return slot.heldUntil !== null && slot.heldUntil.getTime() > now.getTime();
}

export type PaymentStatus = 'pending' | 'paid' | 'late' | 'expired' | 'review' | 'rejected';
export type AppointmentStatus =
  | 'awaiting_payment'
  | 'payment_review'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'no_show';

/**
 * Un pago tardío deja el adelanto por devolver (flujo-qr D4), salvo que la cita ya tenga
 * una devolución en curso o hecha.
 */
export function lateRefundsDeposit(depositStatus: unknown): boolean {
  return depositStatus !== 'refund_pending' && depositStatus !== 'refunded';
}

/** Qué hacer al recibir un pago confirmado por el proveedor (idempotente). */
export function confirmationOutcome(
  payment: { status: PaymentStatus },
  appointment: { status: AppointmentStatus; paymentDeadline: Date } | null,
  now: Date,
): 'confirm' | 'late' | 'noop' {
  if (payment.status === 'paid' || payment.status === 'late') return 'noop';
  if (!appointment) return 'late';
  if (
    appointment.status === 'awaiting_payment' &&
    now.getTime() <= appointment.paymentDeadline.getTime()
  ) {
    return 'confirm';
  }
  return appointment.status === 'confirmed' ? 'noop' : 'late';
}
