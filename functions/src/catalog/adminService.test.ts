import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  parseSaveCatalogService,
  parseToggleCatalogService,
  saveCatalogService,
  toggleCatalogService,
} from './adminService.js';

describe('parseSaveCatalogService', () => {
  const valid = {
    name: '  Gold   Experience ',
    category: 'combo',
    description: '  Corte clásico o moderno con perfilado. ',
    basePrice: 50,
    baseDuration: 60,
    includes: [' Asesoramiento personalizado ', 'Black Mask', 'black mask'],
    featured: true,
    imageUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/gold.jpg',
  };

  it('valida con Zod, limpia espacios y deduplica includes', () => {
    expect(parseSaveCatalogService(valid)).toEqual({
      name: 'Gold Experience',
      category: 'combo',
      description: 'Corte clásico o moderno con perfilado.',
      basePrice: 50,
      baseDuration: 60,
      includes: ['Asesoramiento personalizado', 'Black Mask'],
      featured: true,
      imageUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/gold.jpg',
    });
    expect(parseSaveCatalogService({ ...valid, baseDuration: 30 }).baseDuration).toBe(30);
  });

  it('rechaza entradas inválidas con BookingError invalid', () => {
    expect(() => parseSaveCatalogService({ ...valid, name: 'Ab' })).toThrow(BookingError);
    expect(() => parseSaveCatalogService({ ...valid, category: 'otro' })).toThrow(BookingError);
    expect(() => parseSaveCatalogService({ ...valid, basePrice: 0 })).toThrow(BookingError);
    expect(() => parseSaveCatalogService({ ...valid, baseDuration: 29 })).toThrow(BookingError);
    expect(() => parseSaveCatalogService({ ...valid, baseDuration: 61 })).toThrow(BookingError);
    expect(() => parseSaveCatalogService({ ...valid, includes: ['Ok'] })).toThrow(BookingError);
    expect(() =>
      parseSaveCatalogService({ ...valid, imageUrl: 'http://insegura.test/a.jpg' }),
    ).toThrow(BookingError);
  });
});

describe('parseToggleCatalogService', () => {
  it('valida serviceId y active', () => {
    expect(parseToggleCatalogService({ serviceId: 'gold-experience', active: false })).toEqual({
      serviceId: 'gold-experience',
      active: false,
    });
    expect(() => parseToggleCatalogService({ serviceId: 'GOLD!', active: true })).toThrow(
      BookingError,
    );
    expect(() => parseToggleCatalogService({ serviceId: 'gold', active: 'si' })).toThrow(
      BookingError,
    );
  });
});

function fakeAdminDb(
  existingServices: { id: string; name: string; order: number; active?: boolean }[],
) {
  const sets: { path: string; data: Record<string, unknown> }[] = [];
  const updates: { path: string; data: Record<string, unknown> }[] = [];
  const creates: { path: string; data: Record<string, unknown> }[] = [];
  let logSeq = 0;

  const tx = {
    get: vi.fn((target: { path: string; kind?: string }) => {
      if (target.kind === 'collection' && target.path === 'services') {
        return Promise.resolve({
          docs: existingServices.map((s) => ({
            id: s.id,
            exists: true,
            get: (k: string) => (s as Record<string, unknown>)[k],
          })),
        });
      }
      const id = target.path.replace('services/', '');
      const found = existingServices.find((s) => s.id === id);
      return Promise.resolve({
        id,
        exists: Boolean(found),
        get: (k: string) => (found as Record<string, unknown> | undefined)?.[k],
      });
    }),
    set: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
      sets.push({ path: ref.path, data });
    }),
    update: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
      updates.push({ path: ref.path, data });
    }),
    create: vi.fn((ref: { path: string }, data: Record<string, unknown>) => {
      creates.push({ path: ref.path, data });
    }),
  };

  const db = {
    doc: (path: string) => ({ path }),
    collection: (path: string) => ({
      path,
      kind: 'collection',
      doc: () => ({ path: `${path}/log-${++logSeq}` }),
    }),
    runTransaction: (fn: (t: typeof tx) => Promise<void>) => fn(tx),
  } as unknown as Firestore;

  return { db, sets, updates, creates };
}

describe('saveCatalogService', () => {
  const input = {
    name: 'Corte + Mascarilla',
    category: 'combo' as const,
    description: 'Corte completo con mascarilla facial.',
    basePrice: 85,
    baseDuration: 60,
    includes: ['Corte clásico', 'Black Mask'],
    featured: true,
    imageUrl: 'https://storage.googleapis.com/demo/corte.jpg',
  };

  it('crea servicio nuevo con slug único, order siguiente y registro en adminLog', async () => {
    const { db, sets, creates } = fakeAdminDb([
      { id: 'gold', name: 'Gold Experience', order: 4, active: true },
    ]);
    const res = await saveCatalogService(db, 'admin-1', input);

    expect(res).toEqual({ serviceId: 'corte-mascarilla', created: true });
    expect(sets).toEqual([
      {
        path: 'services/corte-mascarilla',
        data: {
          name: 'Corte + Mascarilla',
          category: 'combo',
          description: 'Corte completo con mascarilla facial.',
          basePrice: 85,
          baseDuration: 60,
          includes: ['Corte clásico', 'Black Mask'],
          featured: true,
          imageUrl: 'https://storage.googleapis.com/demo/corte.jpg',
          order: 5,
          active: true,
        },
      },
    ]);
    expect(creates).toHaveLength(1);
    expect(creates[0].path).toMatch(/^adminLog\//);
    expect(creates[0].data).toMatchObject({
      adminId: 'admin-1',
      action: 'create-service',
      target: 'services/corte-mascarilla',
    });
  });

  it('edita un servicio existente preservando su order/active y registra en adminLog', async () => {
    const { db, updates, creates } = fakeAdminDb([
      { id: 'gold', name: 'Gold Experience', order: 1, active: false },
    ]);
    const res = await saveCatalogService(db, 'admin-1', {
      ...input,
      serviceId: 'gold',
      name: 'Gold Edition',
      imageUrl: '',
    });

    expect(res).toEqual({ serviceId: 'gold', created: false });
    expect(updates).toHaveLength(1);
    expect(updates[0].path).toBe('services/gold');
    expect(updates[0].data).toMatchObject({
      name: 'Gold Edition',
      category: 'combo',
      basePrice: 85,
      baseDuration: 60,
      featured: true,
    });
    expect(updates[0].data.imageUrl).toBeDefined();
    expect(creates[0].data).toMatchObject({
      adminId: 'admin-1',
      action: 'update-service',
      target: 'services/gold',
    });
  });

  it('rechaza nombres duplicados con otro servicio', async () => {
    const { db, sets, creates } = fakeAdminDb([
      { id: 'gold', name: 'Gold Experience', order: 1, active: true },
    ]);
    await expect(
      saveCatalogService(db, 'admin-1', { ...input, name: '  gold   experience ' }),
    ).rejects.toThrow('Ya existe un servicio con ese nombre.');
    expect(sets).toHaveLength(0);
    expect(creates).toHaveLength(0);
  });
});

describe('toggleCatalogService', () => {
  it('cambia active en services/{id} y registra en adminLog dentro de la transacción', async () => {
    const { db, updates, creates } = fakeAdminDb([
      { id: 'gold', name: 'Gold Experience', order: 1, active: true },
    ]);
    const res = await toggleCatalogService(db, 'admin-2', { serviceId: 'gold', active: false });

    expect(res).toEqual({ serviceId: 'gold', active: false });
    expect(updates).toEqual([{ path: 'services/gold', data: { active: false } }]);
    expect(creates).toHaveLength(1);
    expect(creates[0].data).toMatchObject({
      adminId: 'admin-2',
      action: 'toggle-service',
      target: 'services/gold',
      details: { active: false, name: 'Gold Experience' },
    });
  });

  it('falla si el servicio no existe', async () => {
    const { db } = fakeAdminDb([]);
    await expect(
      toggleCatalogService(db, 'admin-2', { serviceId: 'inexistente', active: false }),
    ).rejects.toThrow('Ese servicio no existe en el catálogo.');
  });
});
