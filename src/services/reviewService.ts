/**
 * Reseñas públicas (resenas-publicas D1, D3, D4). Las escribe solo el servidor al valorar.
 */
import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { Barber, Review } from '@/types';

/** Reseñas del Inicio. */
export const HOME_REVIEWS = 6;
/** Reseñas de un barbero en el paso 2. */
export const BARBER_REVIEWS = 10;

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function toReview(id: string, data: DocumentData): Review {
  const created = data.createdAt as Timestamp | undefined;
  return {
    id,
    barberId: str(data.barberId),
    barberName: str(data.barberName),
    serviceName: str(data.serviceName),
    stars: Math.min(5, Math.max(1, Math.round(Number(data.stars) || 0))),
    highlights: Array.isArray(data.highlights)
      ? data.highlights.filter((h): h is string => typeof h === 'string')
      : [],
    comment: str(data.comment),
    clientName: str(data.clientName) || 'Cliente',
    createdAt: created && typeof created.toDate === 'function' ? created.toDate() : null,
  };
}

export async function listRecentReviews(count = HOME_REVIEWS): Promise<Review[]> {
  const snap = await getDocs(
    query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(count)),
  );
  return snap.docs.map((d) => toReview(d.id, d.data()));
}

export async function listBarberReviews(
  barberId: string,
  count = BARBER_REVIEWS,
): Promise<Review[]> {
  const snap = await getDocs(
    query(
      collection(db, 'reviews'),
      where('barberId', '==', barberId),
      orderBy('createdAt', 'desc'),
      limit(count),
    ),
  );
  return snap.docs.map((d) => toReview(d.id, d.data()));
}

/** Promedio general de la barbería a partir de los barberos activos (D3). */
export function shopRating(barbers: Pick<Barber, 'rating' | 'ratingCount' | 'active'>[]): {
  rating: number;
  count: number;
} {
  const rated = barbers.filter((b) => b.active !== false && b.ratingCount > 0);
  const count = rated.reduce((n, b) => n + b.ratingCount, 0);
  if (count === 0) return { rating: 0, count: 0 };
  const total = rated.reduce((sum, b) => sum + b.rating * b.ratingCount, 0);
  return { rating: Math.round((total / count) * 10) / 10, count };
}

/** "hoy", "ayer", "hace 3 días", "hace 2 semanas", "hace 4 meses". */
export function timeAgo(date: Date | null, now: Date): string {
  if (!date) return '';
  const days = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 7) return `hace ${days} días`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'hace 1 semana' : `hace ${weeks} semanas`;
  }
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? 'hace 1 mes' : `hace ${months} meses`;
  const years = Math.floor(days / 365);
  return years <= 1 ? 'hace 1 año' : `hace ${years} años`;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
