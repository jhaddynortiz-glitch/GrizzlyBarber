/**
 * Día extra: el barbero habilita un día de descanso para una eventualidad (por ejemplo, un
 * reemplazo), con su horario, solo esa fecha. Diseño: openspec/changes/dia-extra-barbero D1–D2.
 */
import type { Firestore } from 'firebase-admin/firestore';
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

/** Días extra resultantes (sin fechas pasadas), o un mensaje de error. */
export function applyExtraDay(
  barber: Pick<BarberData, 'shift' | 'hours' | 'workDays' | 'schedule' | 'extraDays'>,
  input: ExtraDayInput,
  today: string,
  bookingDays = BOOKING_DAYS,
): { extraDays: Record<string, WorkHours> } | { error: string } {
  const windowDays = parseBookingDays(bookingDays);
  const kept = Object.fromEntries(
    Object.entries(barber.extraDays ?? {}).filter(([d]) => d >= today && d !== input.date),
  );
  if (input.hours === null) return { extraDays: kept };
  if (input.date < today || input.date > addDays(today, windowDays - 1)) {
    return { error: `Solo puedes habilitar hoy o los ${windowDays - 1} días siguientes.` };
  }
  if (hoursOn(barber, weekdayOf(input.date)) !== null) {
    return { error: 'Ese día ya trabajas según tu horario.' };
  }
  return { extraDays: { ...kept, [input.date]: input.hours } };
}

/** Guarda el día extra. Al desactivarlo devuelve las citas confirmadas que quedan ese día. */
export async function setExtraDay(
  db: Firestore,
  barberId: string,
  input: ExtraDayInput,
  now = new Date(),
): Promise<{ appointments: number }> {
  const ref = db.doc(`barbers/${barberId}`);
  await db.runTransaction(async (tx) => {
    const [snap, shopSnap] = await Promise.all([
      tx.get(ref),
      tx.get(db.doc('business_config/shop')),
    ]);
    if (!snap.exists) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
    const bookingDays = parseBookingDays(shopSnap.get('bookingDays'));
    const result = applyExtraDay(snap.data() as BarberData, input, laPazDateKey(now), bookingDays);
    if ('error' in result) throw new BookingError('invalid', result.error);
    tx.update(ref, { extraDays: result.extraDays });
  });
  if (input.hours !== null) return { appointments: 0 };
  const confirmed = await db
    .collection('appointments')
    .where('barberId', '==', barberId)
    .where('date', '==', input.date)
    .where('status', '==', 'confirmed')
    .get();
  return { appointments: confirmed.size };
}
