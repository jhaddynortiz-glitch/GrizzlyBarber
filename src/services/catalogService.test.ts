import { describe, expect, it, vi } from 'vitest';
import type { Barber, ServiceItem } from '@/types';

const fs = vi.hoisted(() => ({
  collection: vi.fn((_db: unknown, name: string) => name),
  where: vi.fn(() => 'where'),
  query: vi.fn((c: string) => c),
  getDocs: vi.fn(),
}));
vi.mock('firebase/firestore', () => fs);
vi.mock('@/config/firestore', () => ({ db: {} }));

const {
  cachedCatalog,
  invalidateCatalog,
  barbersForService,
  catalogFor,
  hasConfiguredSchedule,
  isBarberBookable,
  listBarbers,
  listServices,
  priceFrom,
} = await import('./catalogService');

const service = (id: string, order: number, active = true): ServiceItem => ({
  id,
  name: id,
  description: '',
  category: 'hair',
  basePrice: 50,
  baseDuration: 45,
  featured: false,
  order,
  active,
});

const barber = (id: string, offerings: Barber['offerings'], active = true): Barber => ({
  id,
  userId: null,
  name: id,
  rank: 'Master Barber',
  bio: '',
  specialties: [],
  shift: 'morning',
  workDays: [1, 2, 3, 4, 5, 6],
  chairNumber: 1,
  rating: 0,
  ratingCount: 0,
  cutsCount: 0,
  active,
  offerings,
});

const mateo = barber('mateo', {
  'corte-completo': { price: 70, durationMinutes: 50, active: true },
  'ritual-barba': { price: 40, durationMinutes: 45, active: false },
});
const lucas = barber('lucas', {
  'corte-completo': { price: 50, durationMinutes: 45, active: true },
});
const inactivo = barber(
  'inactivo',
  { spa: { price: 10, durationMinutes: 60, active: true } },
  false,
);

describe('catalogService (lógica pura)', () => {
  it('lista los barberos que ofrecen el servicio con su precio y duración', () => {
    expect(barbersForService([mateo, lucas, inactivo], 'corte-completo')).toEqual([
      { barber: mateo, offering: { price: 70, durationMinutes: 50, active: true } },
      { barber: lucas, offering: { price: 50, durationMinutes: 45, active: true } },
    ]);
  });

  it('ignora ofertas inactivas y barberos inactivos', () => {
    expect(barbersForService([mateo, lucas], 'ritual-barba')).toEqual([]);
    expect(barbersForService([inactivo], 'spa')).toEqual([]);
  });

  it('calcula el precio "desde" como el menor entre barberos', () => {
    expect(priceFrom([mateo, lucas], 'corte-completo')).toBe(50);
    expect(priceFrom([mateo, lucas], 'spa')).toBeNull();
  });

  it('excluye barberos recién creados sin jornada o sin servicios activos (agregar-barbero)', () => {
    const sinJornada: Barber = {
      ...barber('nuevo-sin-dias', { spa: { price: 80, durationMinutes: 60, active: true } }),
      workDays: [],
      schedule: null,
      hours: null,
    };
    const sinServicios = barber('nuevo-sin-servicios', {});
    const conDiaExtra: Barber = {
      ...sinJornada,
      extraDays: { '2026-12-17': { start: 14, end: 21 } },
    };
    expect(hasConfiguredSchedule(sinJornada)).toBe(false);
    expect(isBarberBookable(sinJornada)).toBe(false);
    expect(isBarberBookable(sinServicios)).toBe(false);
    expect(isBarberBookable(conDiaExtra)).toBe(true);
    expect(isBarberBookable(mateo)).toBe(true);
    expect(barbersForService([mateo, sinServicios], 'spa')).toEqual([]);
  });

  it('el catálogo solo muestra servicios activos ofrecidos por algún barbero, en orden', () => {
    const services = [
      service('spa', 1),
      service('ritual-barba', 2),
      service('corte-completo', 3),
      service('descontinuado', 0, false),
    ];
    expect(catalogFor(services, [mateo, lucas, inactivo])).toEqual([
      { service: services[2], priceFrom: 50, barberCount: 2 },
    ]);
  });
});

describe('catalogService (Firestore)', () => {
  it('lee los servicios activos ordenados', async () => {
    fs.getDocs.mockResolvedValueOnce({
      docs: [
        { id: 'b', data: () => ({ ...service('b', 2), id: undefined }) },
        { id: 'a', data: () => ({ ...service('a', 1), id: undefined }) },
      ],
    });
    const result = await listServices();
    expect(result.map((s) => s.id)).toEqual(['a', 'b']);
    expect(fs.where).toHaveBeenCalledWith('active', '==', true);
  });

  it('lee los barberos y garantiza el mapa de ofertas', async () => {
    const sinOferta: Partial<Barber> = { ...mateo };
    delete sinOferta.offerings;
    fs.getDocs.mockResolvedValueOnce({ docs: [{ id: 'mateo', data: () => sinOferta }] });
    const [result] = await listBarbers();
    expect(result.id).toBe('mateo');
    expect(result.offerings).toEqual({});
  });
});

describe('catálogo en memoria (mis-citas-paginado-y-cache D3)', () => {
  it('dos pantallas seguidas comparten una sola lectura', async () => {
    const load = vi.fn(() => Promise.resolve('catalogo'));
    expect(await cachedCatalog(load)).toBe('catalogo');
    expect(await cachedCatalog(load)).toBe('catalogo');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('un error no se guarda: Reintentar vuelve a leer', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('red'))
      .mockResolvedValueOnce('ok');
    await expect(cachedCatalog(load)).rejects.toThrow('red');
    expect(await cachedCatalog(load)).toBe('ok');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('tras invalidar se vuelve a leer', async () => {
    const load = vi.fn(() => Promise.resolve('v'));
    await cachedCatalog(load);
    invalidateCatalog();
    await cachedCatalog(load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('vence a los 5 minutos', async () => {
    vi.useFakeTimers();
    try {
      const load = vi.fn(() => Promise.resolve('v'));
      await cachedCatalog(load);
      vi.advanceTimersByTime(4 * 60_000);
      await cachedCatalog(load);
      expect(load).toHaveBeenCalledTimes(1);
      vi.advanceTimersByTime(60_001);
      await cachedCatalog(load);
      expect(load).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
