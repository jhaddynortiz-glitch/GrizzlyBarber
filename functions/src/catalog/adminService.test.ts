import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  deleteCatalogService,
  parseDeleteCatalogService,
  parseSaveCatalogService,
  parseToggleCatalogService,
  saveCatalogService,
  serviceStoragePath,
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
    expect(() => parseSaveCatalogService({ ...valid, baseDuration: 361 })).toThrow(BookingError);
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

describe('parseDeleteCatalogService y serviceStoragePath', () => {
  it('valida serviceId válido y rechaza caracteres inválidos', () => {
    expect(parseDeleteCatalogService({ serviceId: 'gold-experience' })).toEqual({
      serviceId: 'gold-experience',
    });
    expect(() => parseDeleteCatalogService({ serviceId: 'GOLD!' })).toThrow(BookingError);
    expect(() => parseDeleteCatalogService({})).toThrow(BookingError);
  });

  it('extrae el path en Storage solo si apunta a services/', () => {
    expect(
      serviceStoragePath(
        'https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/services%2Fgold%2Fcover.jpg?alt=media',
      ),
    ).toBe('services/gold/cover.jpg');
    expect(
      serviceStoragePath(
        'https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/receipts%2Fu1%2Fa1.jpg?alt=media',
      ),
    ).toBeNull();
    expect(serviceStoragePath('/images/services/gold.jpg')).toBeNull();
  });
});

function fakeDeleteDb({
  services = [],
  hasAppointment = false,
  barbers = [],
  coupons = [],
}: {
  services?: { id: string; name: string; imageUrl?: string }[];
  hasAppointment?: boolean;
  barbers?: { id: string; offerings: Record<string, unknown> }[];
  coupons?: { id: string; serviceIds: string[] }[];
}) {
  const deletes: string[] = [];
  const updates: { path: string; data: Record<string, unknown> }[] = [];
  const creates: { path: string; data: Record<string, unknown> }[] = [];
  let logSeq = 0;

  const tx = {
    get: vi.fn((target: { path: string; kind?: string }) => {
      if (target.kind === 'appt-query') {
        return Promise.resolve({ empty: !hasAppointment });
      }
      if (target.kind === 'barbers-col') {
        return Promise.resolve({
          docs: barbers.map((b) => ({
            id: b.id,
            ref: { path: `barbers/${b.id}` },
            get: (k: string) => (b as Record<string, unknown>)[k],
          })),
        });
      }
      if (target.kind === 'coupons-query') {
        return Promise.resolve({
          docs: coupons.map((c) => ({
            id: c.id,
            ref: { path: `coupons/${c.id}` },
          })),
        });
      }
      const id = target.path.replace('services/', '');
      const found = services.find((s) => s.id === id);
      return Promise.resolve({
        id,
        exists: Boolean(found),
        get: (k: string) => (found as Record<string, unknown> | undefined)?.[k],
      });
    }),
    delete: vi.fn((ref: { path: string }) => {
      deletes.push(ref.path);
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
    collection: (path: string) => {
      if (path === 'appointments') {
        return {
          where: () => ({
            limit: () => ({ path, kind: 'appt-query' }),
          }),
        };
      }
      if (path === 'barbers') return { path, kind: 'barbers-col' };
      if (path === 'coupons') {
        return {
          where: () => ({ path, kind: 'coupons-query' }),
        };
      }
      return {
        path,
        kind: 'collection',
        doc: () => ({ path: `${path}/log-${++logSeq}` }),
      };
    },
    runTransaction: (fn: (t: typeof tx) => Promise<void>) => fn(tx),
  } as unknown as Firestore;

  return { db, deletes, updates, creates };
}

describe('deleteCatalogService', () => {
  it('rechaza eliminar si existe al menos una cita y no muta la base de datos', async () => {
    const cleanupImage = vi.fn(() => Promise.resolve());
    const { db, deletes, updates, creates } = fakeDeleteDb({
      services: [
        {
          id: 'gold',
          name: 'Gold Experience',
          imageUrl: 'https://storage.googleapis.com/demo/services/gold/a.jpg',
        },
      ],
      hasAppointment: true,
      barbers: [{ id: 'mateo', offerings: { gold: { price: 50, active: true } } }],
    });

    await expect(
      deleteCatalogService(db, 'admin-1', { serviceId: 'gold' }, cleanupImage),
    ).rejects.toThrow('ya tiene citas registradas');
    expect(deletes).toHaveLength(0);
    expect(updates).toHaveLength(0);
    expect(creates).toHaveLength(0);
    expect(cleanupImage).not.toHaveBeenCalled();
  });

  it('elimina servicio sin citas, limpia barberos y cupones, limpia foto y registra en adminLog', async () => {
    const cleanupImage = vi.fn(() => Promise.resolve());
    const imageUrl =
      'https://firebasestorage.googleapis.com/v0/b/demo/o/services%2Fdraft-1%2Ffoto.jpg?alt=media';
    const { db, deletes, updates, creates } = fakeDeleteDb({
      services: [{ id: 'kids', name: 'Kids Session', imageUrl }],
      hasAppointment: false,
      barbers: [
        { id: 'mateo', offerings: { kids: { price: 40, active: false }, gold: { price: 50 } } },
        { id: 'lucas', offerings: { gold: { price: 55 } } },
      ],
      coupons: [{ id: 'PROMO10', serviceIds: ['gold', 'kids'] }],
    });

    const res = await deleteCatalogService(db, 'admin-1', { serviceId: 'kids' }, cleanupImage);

    expect(res).toEqual({ serviceId: 'kids' });
    expect(deletes).toEqual(['services/kids']);
    expect(updates).toEqual([
      { path: 'barbers/mateo', data: { 'offerings.kids': FieldValue.delete() } },
      { path: 'coupons/PROMO10', data: { serviceIds: FieldValue.arrayRemove('kids') } },
    ]);
    expect(creates).toHaveLength(1);
    expect(creates[0].data).toMatchObject({
      adminId: 'admin-1',
      action: 'delete-service',
      target: 'services/kids',
      details: { name: 'Kids Session', hadImage: true },
    });
    expect(cleanupImage).toHaveBeenCalledWith('kids', imageUrl);
  });

  it('falla con not-found si el servicio no existe', async () => {
    const { db } = fakeDeleteDb({ services: [] });
    await expect(
      deleteCatalogService(
        db,
        'admin-1',
        { serviceId: 'no-existe' },
        vi.fn(() => Promise.resolve()),
      ),
    ).rejects.toThrow('Ese servicio no existe en el catálogo.');
  });
});
