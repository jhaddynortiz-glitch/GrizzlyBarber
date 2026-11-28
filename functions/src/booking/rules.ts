/**
 * Reglas de la reserva en el servidor (puras). El servidor es la autoridad; el frontend solo muestra.
 * Diseño: openspec/changes/pago-qr/design.md D2, D3, D5. Producto: §6.1, §6.3.
 */
import { addDays, laPazDateKey, laPazInstant, weekdayOf } from './time.js';

export const DEPOSIT_RATE = 0.2;
export const HOLD_MINUTES = 5;
export const BOOKING_DAYS = 5;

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

/** Horas de inicio de los bloques: del horario del barbero o, si no tiene, de su turno. */
export function blockStarts(source: Shift | { shift?: Shift; hours?: WorkHours | null }): string[] {
  const [from, to] =
    typeof source === 'string'
      ? SHIFT_HOURS[source]
      : source.hours
        ? [source.hours.start, source.hours.end]
        : SHIFT_HOURS[source.shift ?? 'morning'];
  return Array.from(
    { length: Math.max(0, to - from) },
    (_, i) => `${String(from + i).padStart(2, '0')}:00`,
  );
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
  workDays: number[];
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
  return { serviceId, barberId, date, startTime };
}

/** Mensaje de error para el cliente, o `null` si la reserva es válida. */
export function validateBooking(
  request: BookingRequest,
  service: ServiceData | null,
  barber: BarberData | null,
  now: Date,
): string | null {
  if (!service?.active) return 'El servicio no está disponible.';
  if (!barber?.active) return 'El barbero no está disponible.';
  if (!barber.offerings[request.serviceId]?.active) return 'El barbero no ofrece este servicio.';

  const today = laPazDateKey(now);
  const last = addDays(today, BOOKING_DAYS - 1);
  if (request.date < today || request.date > last) {
    return 'Solo se puede reservar hoy y los 4 días siguientes.';
  }
  const weekday = weekdayOf(request.date);
  if (
    weekday === 0 ||
    !barber.workDays.includes(weekday) ||
    (barber.blockedDates ?? []).includes(request.date)
  ) {
    return 'El barbero no atiende ese día.';
  }
  if (!blockStarts(barber).includes(request.startTime)) {
    return 'Ese horario no es del turno del barbero.';
  }
  // El bloque en curso se puede reservar ("Reservar ahora"); los que ya terminaron, no.
  if (
    !pastBookingsAllowed() &&
    laPazInstant(request.date, request.startTime).getTime() + 60 * 60_000 <= now.getTime()
  ) {
    return 'Ese horario ya pasó.';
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

/** 20% redondeado a 2 decimales. */
export function depositFor(price: number): number {
  return Math.round(price * DEPOSIT_RATE * 100) / 100;
}

export function holdDeadline(now: Date): Date {
  return new Date(now.getTime() + HOLD_MINUTES * 60_000);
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

export type PaymentStatus = 'pending' | 'paid' | 'late' | 'expired';
export type AppointmentStatus =
  'awaiting_payment' | 'confirmed' | 'completed' | 'cancelled' | 'expired' | 'no_show';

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
