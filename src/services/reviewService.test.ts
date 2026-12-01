import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { shopRating, timeAgo, toReview } = await import('./reviewService');

describe('reseñas (resenas-publicas)', () => {
  it('toReview normaliza los datos', () => {
    const created = new Date(2026, 10, 30, 10);
    expect(
      toReview('r1', {
        barberId: 'marco',
        barberName: 'Marco Barber',
        serviceName: 'Gold',
        stars: 7,
        highlights: ['Puntualidad', 3],
        comment: 'Bien',
        clientName: '',
        createdAt: { toDate: () => created },
      }),
    ).toEqual({
      id: 'r1',
      barberId: 'marco',
      barberName: 'Marco Barber',
      serviceName: 'Gold',
      stars: 5,
      highlights: ['Puntualidad'],
      comment: 'Bien',
      clientName: 'Cliente',
      createdAt: created,
    });
  });

  it('promedio general ponderado de los barberos activos', () => {
    expect(
      shopRating([
        { rating: 4.5, ratingCount: 2, active: true },
        { rating: 5, ratingCount: 2, active: true },
        { rating: 1, ratingCount: 5, active: false },
        { rating: 0, ratingCount: 0, active: true },
      ]),
    ).toEqual({ rating: 4.8, count: 4 });
    expect(shopRating([])).toEqual({ rating: 0, count: 0 });
  });

  it('fecha relativa', () => {
    const now = new Date(2026, 11, 1, 16, 0);
    expect(timeAgo(new Date(2026, 11, 1, 9, 0), now)).toBe('hoy');
    expect(timeAgo(new Date(2026, 10, 30, 23, 0), now)).toBe('ayer');
    expect(timeAgo(new Date(2026, 10, 27), now)).toBe('hace 4 días');
    expect(timeAgo(new Date(2026, 10, 17), now)).toBe('hace 2 semanas');
    expect(timeAgo(new Date(2026, 8, 1), now)).toBe('hace 3 meses');
    expect(timeAgo(null, now)).toBe('');
  });
});
