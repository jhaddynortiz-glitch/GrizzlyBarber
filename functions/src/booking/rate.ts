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

/** "Juan Pablo Pérez" → "Juan P."; un solo nombre queda igual; vacío → "Cliente" (resenas-publicas D1). */
export function abbreviateName(name: unknown): string {
  const parts = typeof name === 'string' ? name.trim().split(/\s+/).filter(Boolean) : [];
  if (parts.length === 0) return 'Cliente';
  const [first, ...rest] = parts;
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}

/** Datos públicos de la reseña de una cita: sin apellido, celular ni correo (resenas-publicas D1). */
export function publicReview(appointment: Record<string, unknown>, input: RatingInput) {
  const text = (value: unknown) => (typeof value === 'string' ? value : '');
  return {
    barberId: text(appointment.barberId),
    barberName: text(appointment.barberName),
    serviceName: text(appointment.serviceName),
    stars: input.stars,
    highlights: input.highlights,
    comment: input.comment,
    clientName: abbreviateName(appointment.clientName),
  };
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
    // Reseña pública, con el mismo id que la cita: una por cita (resenas-publicas D2).
    tx.set(db.doc(`reviews/${appointmentId}`), {
      ...publicReview(data, input),
      createdAt: FieldValue.serverTimestamp(),
    });
    return next;
  });
}
