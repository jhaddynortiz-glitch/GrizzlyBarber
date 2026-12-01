import { describe, expect, it } from 'vitest';
import { abbreviateName, nextBarberRating, parseRating, publicReview } from './rate.js';

describe('parseRating', () => {
  it('acepta estrellas, destacados de la lista y comentario recortado', () => {
    expect(
      parseRating({
        stars: 5,
        highlights: ['Puntualidad', 'Puntualidad'],
        comment: '  ¡Genial!  ',
      }),
    ).toEqual({ stars: 5, highlights: ['Puntualidad'], comment: '¡Genial!' });
    expect(parseRating({ stars: 3 })).toEqual({ stars: 3, highlights: [], comment: '' });
  });
  it('rechaza datos inválidos', () => {
    expect(parseRating({ stars: 0 })).toBeNull();
    expect(parseRating({ stars: 6 })).toBeNull();
    expect(parseRating({ stars: 4.5 })).toBeNull();
    expect(parseRating({ stars: 4, highlights: ['Otro'] })).toBeNull();
    expect(parseRating({ stars: 4, comment: 'x'.repeat(301) })).toBeNull();
    expect(parseRating(null)).toBeNull();
  });
});

describe('nextBarberRating', () => {
  it('primer voto', () => {
    expect(nextBarberRating(0, 0, 4)).toEqual({ rating: 4, ratingCount: 1 });
  });
  it('promedio incremental a 2 decimales', () => {
    expect(nextBarberRating(4.5, 2, 5)).toEqual({ rating: 4.67, ratingCount: 3 });
  });
  it('ignora un rating previo con conteo 0', () => {
    expect(nextBarberRating(4.9, 0, 3)).toEqual({ rating: 3, ratingCount: 1 });
  });
});

describe('reseña pública (resenas-publicas)', () => {
  it('abrevia el nombre del cliente', () => {
    expect(abbreviateName('Juan Pablo Pérez')).toBe('Juan P.');
    expect(abbreviateName('  ana   torrez ')).toBe('ana T.');
    expect(abbreviateName('Rosa')).toBe('Rosa');
    expect(abbreviateName('')).toBe('Cliente');
    expect(abbreviateName(undefined)).toBe('Cliente');
  });
  it('solo publica datos no personales', () => {
    const review = publicReview(
      {
        barberId: 'marco-barber',
        barberName: 'Marco Barber',
        serviceName: 'Gold Experience',
        clientName: 'Juan Pablo Pérez',
        clientPhone: '+59171234567',
        clientId: 'u1',
        price: 50,
      },
      { stars: 5, highlights: ['Puntualidad'], comment: 'Excelente' },
    );
    expect(review).toEqual({
      barberId: 'marco-barber',
      barberName: 'Marco Barber',
      serviceName: 'Gold Experience',
      stars: 5,
      highlights: ['Puntualidad'],
      comment: 'Excelente',
      clientName: 'Juan P.',
    });
  });
});
