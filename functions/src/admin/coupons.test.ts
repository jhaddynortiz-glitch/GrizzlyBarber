import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import { parseSaveAdminCoupon, saveAdminCoupon, toggleAdminCoupon } from './coupons.js';

describe('parseSaveAdminCoupon', () => {
  const valid = {
    code: ' martes10 ',
    type: 'discount' as const,
    label: '10 Bs de descuento en mañanas',
    discountBs: 10,
    serviceIds: ['gold-experience'],
    barberIds: ['marco'],
    validDays: [2, 3],
    validHours: ['09:00', '10:00'],
    maxUses: 20,
    maxUsesPerClient: 1,
    validFrom: '2026-12-01',
    validUntil: '2026-12-31',
    active: true,
  };

  it('normaliza el código y acepta restricciones válidas', () => {
    const parsed = parseSaveAdminCoupon(valid);
    expect(typeof parsed).toBe('object');
    if (typeof parsed === 'object') {
      expect(parsed.code).toBe('MARTES10');
      expect(parsed.barberIds).toEqual(['marco']);
    }
  });

  it('rechaza rango de fechas invertido o descuento <= 0', () => {
    expect(
      typeof parseSaveAdminCoupon({ ...valid, validFrom: '2026-12-31', validUntil: '2026-12-01' }),
    ).toBe('string');
    expect(typeof parseSaveAdminCoupon({ ...valid, discountBs: 0 })).toBe('string');
  });
});

describe('saveAdminCoupon y toggleAdminCoupon', () => {
  it('crea cupón preservando usedCount y registra en adminLog', async () => {
    const writes: Array<{ path: string; data: unknown }> = [];
    const logs: unknown[] = [];
    const db = {
      doc: (path: string) => ({ path }),
      collection: () => ({ doc: () => ({ id: 'log1' }) }),
      runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          get: () =>
            Promise.resolve({
              exists: true,
              get: (f: string) => (f === 'usedCount' ? 5 : undefined),
            }),
          set: (ref: { path: string }, data: unknown) => writes.push({ path: ref.path, data }),
          update: (ref: { path: string }, data: unknown) => writes.push({ path: ref.path, data }),
          create: (_ref: unknown, data: unknown) => logs.push(data),
        };
        return fn(tx);
      },
    };

    const parsed = parseSaveAdminCoupon({
      code: 'MARTES10',
      type: 'discount',
      label: '10 Bs OFF',
      discountBs: 10,
      serviceIds: [],
      barberIds: [],
      validDays: [2],
      validHours: ['09:00'],
      maxUses: 20,
      maxUsesPerClient: 1,
      validFrom: '2026-12-01',
      validUntil: '2026-12-31',
      active: true,
    });
    if (typeof parsed === 'string') throw new Error(parsed);

    await saveAdminCoupon(db as never, 'admin-1', parsed);
    expect(writes[0].path).toBe('coupons/MARTES10');
    expect((writes[0].data as { usedCount: number }).usedCount).toBe(5);
    expect(logs).toHaveLength(1);

    await toggleAdminCoupon(db as never, 'admin-1', 'MARTES10', false);
    expect(logs).toHaveLength(2);
  });

  it('falla toggleAdminCoupon si el cupón no existe', async () => {
    const db = {
      doc: (path: string) => ({ path }),
      collection: () => ({ doc: () => ({ id: 'log1' }) }),
      runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
        const tx = {
          get: () => Promise.resolve({ exists: false }),
        };
        return fn(tx);
      },
    };
    await expect(toggleAdminCoupon(db as never, 'admin-1', 'NOEXISTE', false)).rejects.toThrow(
      BookingError,
    );
  });
});
