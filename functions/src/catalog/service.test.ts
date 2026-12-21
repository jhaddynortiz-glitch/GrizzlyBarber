import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { createService, nameKey, parseService, slugOf } from './service.js';

describe('nameKey y slugOf', () => {
  it('normaliza mayúsculas, tildes, espacios y signos', () => {
    expect(nameKey('  Corte Clásico  ')).toBe(nameKey('corte clasico'));
    expect(nameKey('Fade + Barba')).toBe(nameKey('FADEBARBA'));
    expect(slugOf('Corte + Mascarilla')).toBe('corte-mascarilla');
    expect(slugOf('Diseño de Cejas')).toBe('diseno-de-cejas');
  });
});

describe('parseService', () => {
  const valid = {
    name: '  Corte   Clásico ',
    description: '  Corte con tijera y acabado limpio. ',
    price: 55,
    durationMinutes: 45,
  };

  it('acepta datos válidos y limpia espacios sobrantes', () => {
    expect(parseService(valid)).toEqual({
      name: 'Corte Clásico',
      description: 'Corte con tijera y acabado limpio.',
      price: 55,
      durationMinutes: 45,
    });
    expect(parseService({ ...valid, durationMinutes: 60 })?.durationMinutes).toBe(60);
    expect(
      parseService({ ...valid, imageUrl: 'https://firebasestorage.googleapis.com/v0/b/x/o/a.jpg' })
        ?.imageUrl,
    ).toBe('https://firebasestorage.googleapis.com/v0/b/x/o/a.jpg');
  });

  it('rechaza nombre/descripción inválidos, precio <= 0 o duración fuera de 30–60', () => {
    expect(parseService({ ...valid, name: 'Ab' })).toBeNull();
    expect(parseService({ ...valid, description: 'Cort' })).toBeNull();
    expect(parseService({ ...valid, price: 0 })).toBeNull();
    expect(parseService({ ...valid, price: -10 })).toBeNull();
    expect(parseService({ ...valid, durationMinutes: 29 })).toBeNull();
    expect(parseService({ ...valid, durationMinutes: 361 })).toBeNull();
    expect(parseService({ ...valid, durationMinutes: 45.5 })).toBeNull();
    expect(parseService({ ...valid, imageUrl: 'http://insecure.example/a.jpg' })).toBeNull();
    expect(parseService(null)).toBeNull();
  });
});

describe('createService', () => {
  function fakeDb(
    existingServices: { id: string; name: string; order: number }[],
    barberIds: string[] = ['mateo', 'luis'],
  ) {
    const sets: { path: string; data: Record<string, unknown> }[] = [];
    const updates: { path: string; data: Record<string, unknown> }[] = [];
    const tx = {
      get: vi.fn((target: { path: string; kind?: string }) => {
        if (target.path === 'barbers') {
          return Promise.resolve({
            docs: barberIds.map((id) => ({ id })),
          });
        }
        return Promise.resolve({
          docs: existingServices.map((s) => ({
            id: s.id,
            get: (k: string) => (s as Record<string, unknown>)[k],
          })),
        });
      }),
      set: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
        sets.push({ path: ref.path, data });
      }),
      update: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
        updates.push({ path: ref.path, data });
      }),
    };
    const db = {
      doc: (path: string) => ({ path }),
      collection: (path: string) => ({ path, kind: 'collection' }),
      runTransaction: (fn: (t: typeof tx) => Promise<void>) => fn(tx),
    } as unknown as Firestore;
    return { db, sets, updates };
  }

  it('crea el servicio activo para el creador y desactivado para los demás barberos', async () => {
    const { db, sets, updates } = fakeDb([{ id: 'fade', name: 'Fade Signature', order: 3 }]);
    const res = await createService(db, 'mateo', {
      name: 'Corte + Mascarilla',
      description: 'Corte completo con mascarilla facial.',
      price: 85,
      durationMinutes: 60,
    });
    expect(res).toEqual({
      serviceId: 'corte-mascarilla',
      offering: { price: 85, durationMinutes: 60, active: true },
    });
    expect(sets).toEqual([
      {
        path: 'services/corte-mascarilla',
        data: {
          name: 'Corte + Mascarilla',
          description: 'Corte completo con mascarilla facial.',
          category: 'hair',
          basePrice: 85,
          baseDuration: 60,
          featured: false,
          order: 4,
          active: true,
          createdBy: 'mateo',
        },
      },
    ]);
    expect(updates).toEqual([
      {
        path: 'barbers/mateo',
        data: {
          'offerings.corte-mascarilla': { price: 85, durationMinutes: 60, active: true },
        },
      },
      {
        path: 'barbers/luis',
        data: {
          'offerings.corte-mascarilla': { price: 85, durationMinutes: 60, active: false },
        },
      },
    ]);
  });

  it('rechaza nombres duplicados sin distinguir mayúsculas, tildes ni espacios', async () => {
    const { db, sets } = fakeDb([{ id: 'fade', name: 'Corte Clásico', order: 1 }]);
    await expect(
      createService(db, 'mateo', {
        name: '  CORTE   clasico ',
        description: 'Otra descripción cualquiera.',
        price: 50,
        durationMinutes: 45,
      }),
    ).rejects.toThrow(/Ya existe un servicio con ese nombre/);
    expect(sets).toHaveLength(0);
  });

  it('agrega sufijo numérico si el slug ya existe con otro nombre', async () => {
    const { db } = fakeDb([{ id: 'corte', name: 'Corte Premium', order: 2 }]);
    const res = await createService(db, 'mateo', {
      name: 'Corte',
      description: 'Corte básico tradicional.',
      price: 40,
      durationMinutes: 45,
    });
    expect(res.serviceId).toBe('corte-2');
  });
});
