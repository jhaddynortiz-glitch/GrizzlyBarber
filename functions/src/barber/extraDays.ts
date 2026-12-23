/**
 * Día / horario especial: el barbero o admin habilita un día de descanso o ajusta el horario
 * puntual de cualquier día dentro de la ventana de reservas.
 */
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import {
  BOOKING_DAYS,
  hoursOn,
  parseBookingDays,
  type BarberData,
  type WorkHours,
} from '../booking/rules.js';
import { BookingError } from '../booking/store.js';
import { addDays, laPazDateKey, weekdayOf } from '../booking/time.js';

export interface ExtraDayInput {
  date: string;
  /** `null` desactiva el día extra. */
  hours: WorkHours | null;
}

const validHours = (h: WorkHours) =>
  Number.isInteger(h.start) &&
  Number.isInteger(h.end) &&
  h.start >= 6 &&
  h.start < h.end &&
  h.end <= 23;

export function parseExtraDay(data: unknown): ExtraDayInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { date, hours } = data as Record<string, unknown>;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  if (hours === null) return { date, hours: null };
  if (typeof hours !== 'object' || hours === undefined) return null;
  const { start, end } = hours as Record<string, unknown>;
  const parsed = { start: Number(start), end: Number(end) };
  if (typeof start !== 'number' || typeof end !== 'number' || !validHours(parsed)) return null;
  return { date, hours: parsed };
}

/** Días extra y `blockedDates` resultantes (sin fechas pasadas), o un mensaje de error. */
export function applyExtraDay(
  barber: Pick<
    BarberData,
    'shift' | 'hours' | 'workDays' | 'schedule' | 'extraDays' | 'blockedDates'
  >,
  input: ExtraDayInput,
  today: string,
  bookingDays = BOOKING_DAYS,
): { extraDays: Record<string, WorkHours>; blockedDates: string[] } | { error: string } {
  const windowDays = parseBookingDays(bookingDays);
  const kept = Object.fromEntries(
    Object.entries(barber.extraDays ?? {}).filter(([d]) => d >= today && d !== input.date),
  );
  const keptBlocked = (barber.blockedDates ?? []).filter((d) => d >= today);
  if (input.hours === null) {
    return { extraDays: kept, blockedDates: keptBlocked };
  }
  if (input.date < today || input.date > addDays(today, windowDays - 1)) {
    return { error: `Solo puedes habilitar hoy o los ${windowDays - 1} días siguientes.` };
  }
  return {
    extraDays: { ...kept, [input.date]: input.hours },
    blockedDates: keptBlocked.filter((d) => d !== input.date),
  };
}

const ACTIVE_APPT_STATUSES = ['confirmed', 'awaiting_payment', 'payment_review'] as const;

const hourOfTime = (time: string) => Number(time.split(':')[0]);

const isOutsideHours = (time: string, hours: WorkHours | null) =>
  hours === null || hourOfTime(time) < hours.start || hourOfTime(time) >= hours.end;

async function countConflictsOutsideHours(
  db: Firestore,
  barberId: string,
  date: string,
  resultingHours: WorkHours | null,
  now: Date,
): Promise<number> {
  const [apptsSnap, slotsSnap] = await Promise.all([
    db
      .collection('appointments')
      .where('barberId', '==', barberId)
      .where('date', '==', date)
      .where('status', 'in', [...ACTIVE_APPT_STATUSES])
      .get(),
    db.collection('slots').where('barberId', '==', barberId).where('date', '==', date).get(),
  ]);

  let count = 0;
  for (const doc of apptsSnap.docs) {
    const data = doc.data() as { startTime?: string; extraSlots?: string[] };
    const times = [data.startTime, ...(data.extraSlots ?? [])].filter(
      (t): t is string => typeof t === 'string',
    );
    if (times.some((t) => isOutsideHours(t, resultingHours))) count += 1;
  }

  for (const doc of slotsSnap.docs) {
    const data = doc.data() as {
      status?: string;
      heldUntil?: Timestamp | null;
      startTime?: string;
    };
    if (
      data.status === 'held' &&
      data.heldUntil instanceof Timestamp &&
      data.heldUntil.toMillis() > now.getTime() &&
      typeof data.startTime === 'string' &&
      isOutsideHours(data.startTime, resultingHours)
    ) {
      count += 1;
    }
  }
  return count;
}

/** Guarda o limpia el horario especial. Devuelve las citas/retenciones activas fuera del nuevo rango. */
export async function setExtraDay(
  db: Firestore,
  barberId: string,
  input: ExtraDayInput,
  now = new Date(),
): Promise<{ appointments: number }> {
  const ref = db.doc(`barbers/${barberId}`);
  let resultingHours: WorkHours | null = input.hours;
  await db.runTransaction(async (tx) => {
    const [snap, shopSnap] = await Promise.all([
      tx.get(ref),
      tx.get(db.doc('business_config/shop')),
    ]);
    if (!snap.exists) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
    const barberData = snap.data() as BarberData;
    const bookingDays = parseBookingDays(shopSnap.get('bookingDays'));
    const result = applyExtraDay(barberData, input, laPazDateKey(now), bookingDays);
    if ('error' in result) throw new BookingError('invalid', result.error);
    if (input.hours === null) {
      resultingHours = hoursOn(barberData, weekdayOf(input.date));
    }
    tx.update(ref, { extraDays: result.extraDays, blockedDates: result.blockedDates });
  });
  const appointments = await countConflictsOutsideHours(
    db,
    barberId,
    input.date,
    resultingHours,
    now,
  );
  return { appointments };
}
