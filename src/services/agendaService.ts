/**
 * Agenda del barbero: lectura en vivo y armado del día (agenda-barbero D3).
 */
import { FirebaseError } from 'firebase/app';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '@/config/firestore';
import { functions } from '@/config/functions';
import { addLaPazDays, laPazDateKey } from '@/lib/boliviaTime';
import type { Appointment, Barber, HaircutProfile } from '@/types';
import { appointmentStart } from './appointmentService';
import {
  ALLOW_PAST_BOOKINGS,
  blockStartsOn,
  bookingDays,
  dateAt,
  hoursOnDate,
  type ScheduleSource,
} from './availabilityService';
import { toAppointment } from './bookingService';

export const PAST_AGENDA_DAYS = 7;
export const MAX_RANGE_DAYS = 31;

/** Días por defecto en la agenda: 7 días anteriores, hoy y los `bookingDaysCount - 1` siguientes. */
export function agendaDefaultDays(now: Date, bookingDaysCount?: number): string[] {
  const today = laPazDateKey(now);
  const past = Array.from({ length: PAST_AGENDA_DAYS }, (_, i) =>
    addLaPazDays(today, i - PAST_AGENDA_DAYS),
  );
  return [...past, ...bookingDays(now, bookingDaysCount)];
}

/** Lista de fechas YYYY-MM-DD entre `from` y `to` (inclusive, máx. `MAX_RANGE_DAYS`). */
export function agendaRangeDays(from: string, to: string): string[] {
  if (!from || !to || from > to) return [];
  const out: string[] = [];
  let cursor = from;
  while (cursor <= to && out.length < MAX_RANGE_DAYS) {
    out.push(cursor);
    cursor = addLaPazDays(cursor, 1);
  }
  return out;
}

/** Citas del barbero en el rango de días dado (usa el índice `barberId + date + startTime`). */
export function watchBarberAppointments(
  barberId: string,
  days: string[],
  onChange: (list: Appointment[]) => void,
  onError: (error: Error) => void,
): () => void {
  if (days.length === 0) {
    onChange([]);
    return () => undefined;
  }
  const from = days[0];
  const to = days[days.length - 1];
  return onSnapshot(
    query(
      collection(db, 'appointments'),
      where('barberId', '==', barberId),
      where('date', '>=', from),
      where('date', '<=', to),
    ),
    (snapshot) => onChange(snapshot.docs.map((d) => toAppointment(d.id, d.data()))),
    onError,
  );
}

export type BlockState = 'free' | 'holding' | 'booked' | 'blocked';

export interface AgendaBlock {
  startTime: string;
  state: BlockState;
  /** El bloque ya empezó (hoy) o el día ya pasó. */
  started: boolean;
  /** Motivo del bloqueo recurrente, si lo hay. */
  reason: string | null;
  /** Finalizadas antes de tiempo que liberaron el bloque (liberar-bloque-al-cobrar). */
  released: Appointment[];
  /** Canceladas y "no se presentó" de esa hora (se muestran en "Todos"; agenda-tabs-formato D1). */
  cancelled: Appointment[];
  /** Libre, de hoy y sin terminar: admite registrar un walk-in (registrar-walk-in D3). */
  walkInOpen: boolean;
  appointment: Appointment | null;
  /** Cita para 2 personas que empezó en el bloque anterior y continúa en este (cupones D6). */
  continues: Appointment | null;
}

export interface AgendaCounts {
  all: number;
  pending: number;
  finished: number;
  cancelled: number;
}

export interface AgendaDay {
  date: string;
  workable: boolean;
  blocks: AgendaBlock[];
  counts: AgendaCounts;
  pending: Appointment[];
  finished: Appointment[];
  cancelled: Appointment[];
  /** Bloques libres que aún no empezaron. */
  freeCount: number;
}

const isHolding = (a: Appointment, now: Date) =>
  a.status === 'awaiting_payment' &&
  a.paymentDeadline !== null &&
  a.paymentDeadline.getTime() > now.getTime();

const byStart = (a: Appointment, b: Appointment) =>
  appointmentStart(a).getTime() - appointmentStart(b).getTime();

/** Arma la jornada de un día: bloques del turno con su cita, listas por estado y contadores. */
export function agendaDay(
  barber: ScheduleSource & Pick<Barber, 'blockedDates' | 'blockRules'>,
  date: string,
  appointments: Appointment[],
  now: Date,
  /** Horas bloqueadas por el barbero ese día (perfil-barbero-pantalla D1). */
  blockedTimes: ReadonlySet<string> = new Set(),
): AgendaDay {
  const day = appointments.filter((a) => a.date === date);
  const pending = day
    .filter((a) => a.status === 'confirmed' || a.status === 'payment_review')
    .sort(byStart);
  const finished = day.filter((a) => a.status === 'completed').sort(byStart);
  // Las liberadas por el cliente antes de pagar no son parte de la agenda (liberar-horario D5).
  const cancelled = day
    .filter(
      (a) => (a.status === 'cancelled' && !a.cancellation?.released) || a.status === 'no_show',
    )
    .sort(byStart);

  const weekday = dateAt(date).getDay();
  const workable =
    hoursOnDate(barber, date) !== null && !(barber.blockedDates ?? []).includes(date);

  // Una cita activa por bloque; las canceladas no ocupan el bloque.
  // Una finalizada que liberó su bloque ya no lo ocupa: se muestra aparte y el bloque queda libre.
  const released = day.filter((a) => a.status === 'completed' && a.slotReleased);
  const active = day.filter(
    (a) =>
      a.status === 'confirmed' ||
      a.status === 'payment_review' ||
      (a.status === 'completed' && !a.slotReleased) ||
      isHolding(a, now),
  );
  // Bloques siguientes de las citas para 2 personas (cupones-y-promociones D4).
  const continuesAt = (time: string) =>
    active.find((a) => (a.extraSlots ?? []).includes(time)) ?? null;
  const times = new Set([
    ...(workable ? blockStartsOn(barber, date) : []),
    ...active.map((a) => a.startTime),
    ...active.flatMap((a) => a.extraSlots ?? []),
    ...cancelled.map((a) => a.startTime),
    ...released.map((a) => a.startTime),
  ]);
  const isToday = date === bookingDays(now)[0];
  const blocks = [...times].sort().map((startTime): AgendaBlock => {
    const appointment = active.find((a) => a.startTime === startTime) ?? null;
    const continues = appointment ? null : continuesAt(startTime);
    const rule = (barber.blockRules ?? []).find(
      (r) => r.weekdays.includes(weekday) && r.times.includes(startTime),
    );
    const owner = appointment ?? continues;
    const state: BlockState = owner
      ? owner.status === 'awaiting_payment'
        ? 'holding'
        : 'booked'
      : blockedTimes.has(startTime) || rule
        ? 'blocked'
        : 'free';
    const start = dateAt(date, startTime).getTime();
    return {
      startTime,
      state,
      cancelled: cancelled.filter((a) => a.startTime === startTime),
      released: released.filter((a) => a.startTime === startTime),
      reason: state === 'blocked' && !blockedTimes.has(startTime) ? (rule?.reason ?? null) : null,
      started: start <= now.getTime(),
      walkInOpen:
        state === 'free' && isToday && (ALLOW_PAST_BOOKINGS || start + 60 * 60_000 > now.getTime()),
      appointment: state === 'holding' ? null : appointment,
      continues: state === 'holding' ? null : continues,
    };
  });

  return {
    date,
    workable,
    blocks,
    pending,
    finished,
    cancelled,
    counts: {
      all: pending.length + finished.length + cancelled.length,
      pending: pending.length,
      finished: finished.length,
      cancelled: cancelled.length,
    },
    freeCount: blocks.filter((b) => b.state === 'free' && !b.started).length,
  };
}

export type BalanceMethod = 'qr' | 'caja';

export const BALANCE_METHOD_LABEL: Record<BalanceMethod, string> = {
  qr: 'QR / Banco',
  caja: 'Pagar en caja',
};

/** Error de llamable con el mensaje del servidor cuando es de negocio (cobro-de-cita). */
function toMessage(error: unknown, fallback: string): Error {
  if (
    error instanceof FirebaseError &&
    [
      'functions/failed-precondition',
      'functions/invalid-argument',
      'functions/permission-denied',
      'functions/not-found',
      'functions/already-exists',
    ].includes(error.code)
  ) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

export async function completeAppointment(
  appointmentId: string,
  method: BalanceMethod,
  asAdmin = false,
): Promise<{ stamps: number | null; rewardEarned: boolean; released: boolean }> {
  try {
    const call = httpsCallable<
      { appointmentId: string; method: BalanceMethod; asAdmin?: boolean },
      { stamps: number | null; rewardEarned: boolean; released: boolean }
    >(functions, 'completeAppointment');
    return (await call({ appointmentId, method, ...(asAdmin ? { asAdmin: true } : {}) })).data;
  } catch (error) {
    throw toMessage(error, 'No pudimos registrar el cobro. Intenta de nuevo.');
  }
}

export async function markNoShow(appointmentId: string, asAdmin = false): Promise<void> {
  try {
    await httpsCallable(
      functions,
      'markNoShow',
    )({ appointmentId, ...(asAdmin ? { asAdmin: true } : {}) });
  } catch (error) {
    throw toMessage(error, 'No pudimos marcar la inasistencia. Intenta de nuevo.');
  }
}

export interface ClientFile {
  name: string;
  phone: string;
  memberCode: string | null;
  haircutProfile: HaircutProfile;
  clientNote: string | null;
}

/** Ficha del cliente de una cita propia (perfil-cliente-pantalla D6). */
export async function getClientFile(appointmentId: string, asAdmin = false): Promise<ClientFile> {
  try {
    const call = httpsCallable<{ appointmentId: string; asAdmin?: boolean }, ClientFile>(
      functions,
      'getClientProfile',
    );
    return (await call({ appointmentId, ...(asAdmin ? { asAdmin: true } : {}) })).data;
  } catch (error) {
    throw toMessage(error, 'No pudimos cargar la ficha del cliente.');
  }
}

export interface WalkInInput {
  date: string;
  startTime: string;
  serviceId: string;
  clientName: string;
  /** Celular en E.164; el servidor lo valida con la misma regla. */
  phone: string;
}

/** Registra un cliente sin reserva en un bloque libre de hoy (registrar-walk-in D2). */
export async function registerWalkIn(
  input: WalkInInput,
): Promise<{ appointmentId: string; linked: boolean }> {
  try {
    const call = httpsCallable<WalkInInput, { appointmentId: string; linked: boolean }>(
      functions,
      'registerWalkIn',
    );
    return (await call(input)).data;
  } catch (error) {
    throw toMessage(error, 'No pudimos registrar el walk-in. Intenta de nuevo.');
  }
}

/** Motivos del barbero (misma lista que `functions/src/booking/barberCancel.ts`). */
export const BARBER_CANCEL_REASONS = [
  'Imprevisto del barbero',
  'Salud',
  'Cierre de la barbería',
  'El cliente pidió cancelar',
] as const;

/** El barbero cancela una cita pendiente; el adelanto lo devuelve en físico (cancelar-cita-pendiente). */
export async function cancelByBarber(input: {
  appointmentId: string;
  reason: string;
  depositReturned: boolean;
  asAdmin?: boolean;
}): Promise<{ refundedAmount: number }> {
  try {
    const call = httpsCallable<typeof input, { refundedAmount: number }>(
      functions,
      'cancelByBarber',
    );
    return (await call(input)).data;
  } catch (error) {
    throw toMessage(error, 'No pudimos cancelar la cita. Intenta de nuevo.');
  }
}

/** El barbero o admin confirma o rechaza un pago "Por verificar" (pago-qr-estatico-bnb D4). */
export async function reviewPayment(
  appointmentId: string,
  approve: boolean,
  asAdmin = false,
): Promise<void> {
  try {
    await httpsCallable(
      functions,
      'reviewPayment',
    )({ appointmentId, approve, ...(asAdmin ? { asAdmin: true } : {}) });
  } catch (error) {
    throw toMessage(error, 'No pudimos registrar la verificación. Intenta de nuevo.');
  }
}
