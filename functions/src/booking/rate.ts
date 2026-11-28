/**
 * Valoración de una cita completada (producto §5.5). Diseño: mis-citas-completadas D1–D2.
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import type { AppointmentStatus } from './rules.js';
import { BookingError } from './store.js';

export const HIGHLIGHTS = [
  'Corte preciso',
  'Puntualidad',
  'Buena atención',
  'Ambiente',
  'Limpieza',
  'Buen consejo',
] as const;

export const MAX_COMMENT = 300;

export interface RatingInput {
  stars: number;
  highlights: string[];
  comment: string;
}

/** Valida la valoración; `null` si algo no cumple (nada se guarda). */
export function parseRating(data: unknown): RatingInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { stars, highlights = [], comment = '' } = data as Record<string, unknown>;
  if (typeof stars !== 'number' || !Number.isInteger(stars) || stars < 1 || stars > 5) return null;
  if (!Array.isArray(highlights) || typeof comment !== 'string') return null;
  const allowed = HIGHLIGHTS as readonly string[];
  if (highlights.some((h) => typeof h !== 'string' || !allowed.includes(h))) return null;
  const text = comment.trim();
  if (text.length > MAX_COMMENT) return null;
  return { stars, highlights: [...new Set(highlights as string[])], comment: text };
}

/** Promedio incremental redondeado a 2 decimales. */
export function nextBarberRating(rating: number, count: number, stars: number) {
  const safeCount = Number.isInteger(count) && count > 0 ? count : 0;
  const safeRating = safeCount > 0 && Number.isFinite(rating) ? rating : 0;
  const total = safeRating * safeCount + stars;
  return { rating: Math.round((total / (safeCount + 1)) * 100) / 100, ratingCount: safeCount + 1 };
}

export async function rateAppointment(
  db: Firestore,
  uid: string,
  appointmentId: string,
  input: RatingInput,
): Promise<{ rating: number; ratingCount: number }> {
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${appointmentId}`);
    const data = (await tx.get(ref)).data();
    if (!data) throw new BookingError('not-found', 'La cita no existe.');
    if (data.clientId !== uid) throw new BookingError('forbidden', 'La cita no es tuya.');
    if ((data.status as AppointmentStatus) !== 'completed') {
      throw new BookingError('precondition', 'Solo puedes valorar cortes completados.');
    }
    if (data.rating) throw new BookingError('precondition', 'Esta cita ya fue valorada.');

    const barberRef = db.doc(`barbers/${String(data.barberId)}`);
    const barber = await tx.get(barberRef);
    const next = nextBarberRating(
      Number(barber.get('rating')) || 0,
      Number(barber.get('ratingCount')) || 0,
      input.stars,
    );
    tx.update(ref, {
      rating: { ...input, createdAt: FieldValue.serverTimestamp() },
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (barber.exists) tx.update(barberRef, next);
    return next;
  });
}
