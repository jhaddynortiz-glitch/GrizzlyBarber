import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  checkCouponForClient,
  COUPON_USING_STATUSES,
  couponUsesBy,
  validateCoupon,
} from './coupons.js';
import { nextHour, normalizeCouponCode, pairProblem, parseRequest, slotTimes } from './rules.js';

const pair = {
  type: 'pair' as const,
  label: '2 personas por 70 Bs',
  serviceIds: ['gold-experience'],
  validFrom: '2026-12-01',
  validUntil: '2026-12-31',
  active: true,
  price: 70,
};
const upgrade = {
  type: 'upgrade' as const,
  label: 'Lavado con masaje gratis',
  serviceIds: ['platinum-experience'],
  validFrom: '2026-12-01',
  validUntil: '2026-12-31',
  active: true,
  perk: 'Lavado con masaje',
};
const ctx = {
  serviceId: 'gold-experience',
  today: '2026-12-05',
  usedByClient: 0,
  usedBefore: false,
};

const discount = {
  type: 'discount' as const,
  label: '10 Bs OFF',
  discountBs: 10,
  serviceIds: ['gold-experience'],
  barberIds: ['marco'],
  validDays: [2, 3],
  validHours: ['09:00', '10:00'],
  maxUses: 10,
  maxUsesPerClient: 1,
  usedCount: 2,
  validFrom: '2026-12-01',
  validUntil: '2026-12-31',
  active: true,
};

describe('validateCoupon (cupones-y-promociones D2)', () => {
  it('aplica un cupón para 2 personas, upgrade y descuento', () => {
    expect(validateCoupon('GRIZZLY2X70', pair, ctx)).toEqual({
      code: 'GRIZZLY2X70',
      type: 'pair',
      label: '2 personas por 70 Bs',
      price: 70,
      serviceIds: ['gold-experience'],
      validFrom: '2026-12-01',
      validUntil: '2026-12-31',
    });
    expect(
      validateCoupon('UPGRADEMASAJE', upgrade, { ...ctx, serviceId: 'platinum-experience' }),
    ).toEqual({
      code: 'UPGRADEMASAJE',
      type: 'upgrade',
      label: 'Lavado con masaje gratis',
      perk: 'Lavado con masaje',
      serviceIds: ['platinum-experience'],
      validFrom: '2026-12-01',
      validUntil: '2026-12-31',
    });
    expect(
      validateCoupon('MARTES10', discount, {
        ...ctx,
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '09:00',
      }),
    ).toMatchObject({
      code: 'MARTES10',
      type: 'discount',
      discountBs: 10,
    });
  });

  it('valida restricciones de barbero, día, hora y límite global', () => {
    expect(
      validateCoupon('MARTES10', discount, {
        ...ctx,
        barberId: 'luis',
        date: '2026-12-02',
        startTime: '09:00',
      }),
    ).toEqual({ error: 'Ese cupón no aplica con este barbero.' });
    expect(
      validateCoupon('MARTES10', discount, {
        ...ctx,
        barberId: 'marco',
        date: '2026-12-04',
        startTime: '09:00',
      }),
    ).toEqual({ error: 'Ese cupón no aplica en ese día.' });
    expect(
      validateCoupon('MARTES10', discount, {
        ...ctx,
        barberId: 'marco',
        date: '2026-12-02',
        startTime: '15:00',
      }),
    ).toEqual({ error: 'Ese cupón no aplica en ese horario.' });
    expect(validateCoupon('MARTES10', { ...discount, usedCount: 10 }, ctx)).toEqual({
      error: 'Este cupón alcanzó su límite de usos.',
    });
  });

  it('explica por qué no aplica', () => {
    expect(validateCoupon('X', null, ctx)).toEqual({ error: 'Ese cupón no existe.' });
    expect(validateCoupon('X', { ...pair, active: false }, ctx)).toEqual({
      error: 'Ese cupón no existe.',
    });
    expect(
      validateCoupon(
        'X',
        { ...pair, validFrom: '2026-11-01', validUntil: '2026-11-29' },
        { ...ctx, today: '2026-11-30', date: '2026-11-30' },
      ),
    ).toEqual({
      error: 'Ese cupón venció.',
    });
    expect(validateCoupon('X', pair, { ...ctx, today: '2026-11-30', date: '2026-11-30' })).toEqual({
      error: 'Ese cupón aún no está vigente para esa fecha.',
    });
    expect(validateCoupon('X', pair, { ...ctx, today: '2027-01-01' })).toEqual({
      error: 'Ese cupón venció.',
    });
    expect(validateCoupon('X', pair, { ...ctx, serviceId: 'kids-session' })).toEqual({
      error: 'Ese cupón no vale para este servicio.',
    });
    expect(validateCoupon('X', pair, { ...ctx, usedBefore: true })).toEqual({
      error: 'Ya usaste este cupón.',
    });
    expect(validateCoupon('X', { ...pair, price: 0 }, ctx)).toEqual({
      error: 'Ese cupón no existe.',
    });
  });
});

describe('reserva con cupón (D4)', () => {
  const request = {
    serviceId: 'gold-experience',
    barberId: 'marco',
    date: '2026-12-02',
    startTime: '10:00',
  };

  it('parseRequest normaliza el código y rechaza formas inválidas', () => {
    expect(parseRequest({ ...request, couponCode: ' grizzly2x70 ' })).toEqual({
      ...request,
      couponCode: 'GRIZZLY2X70',
    });
    expect(parseRequest({ ...request, couponCode: '' })).toEqual(request);
    expect(parseRequest({ ...request, couponCode: 'a b' })).toBeNull();
    expect(parseRequest({ ...request, couponCode: 5 })).toBeNull();
    expect(normalizeCouponCode('ab')).toBeNull();
  });

  it('bloques de la cita y hora siguiente', () => {
    expect(nextHour('09:00')).toBe('10:00');
    expect(slotTimes({ startTime: '10:00' })).toEqual(['10:00']);
    expect(slotTimes({ startTime: '10:00', extraSlots: ['11:00'] })).toEqual(['10:00', '11:00']);
  });

  it('2 personas: la hora siguiente debe ser de su horario y no estar bloqueada', () => {
    // Miércoles 2: 10–20.
    const barber = {
      name: 'Marco',
      active: true,
      schedule: { '3': { start: 10, end: 20 } },
      offerings: {},
      blockRules: [{ reason: 'Almuerzo', weekdays: [3], times: ['13:00'] }],
    };
    expect(pairProblem(barber, '2026-12-02', '10:00')).toBeNull();
    expect(pairProblem(barber, '2026-12-02', '19:00')).toMatch(/hora siguiente/);
    expect(pairProblem(barber, '2026-12-02', '12:00')).toMatch(/hora siguiente/);
  });
});

/** Firestore mínimo: el cupón `discount` y una cita confirmada de `u1` que ya lo usó. */
function couponDb() {
  const appointmentQueries: unknown[] = [];
  // Citas de u1 con GRIZZLY10: una confirmada (cuenta) y una cancelada (no cuenta).
  const uses = [{ status: 'confirmed' }, { status: 'cancelled' }];
  const filters: [string, string, unknown][] = [];
  const where = (field: string, op: string, value: unknown) => {
    appointmentQueries.push([field, value]);
    filters.push([field, op, value]);
    return query;
  };
  const query = {
    where,
    count: () => ({
      get: () => {
        const status = filters.find(([f]) => f === 'status');
        const n = status
          ? uses.filter((u) => (status[2] as string[]).includes(u.status)).length
          : uses.length;
        return Promise.resolve({ data: () => ({ count: n }) });
      },
    }),
  };
  const db = {
    doc: () => ({ get: () => Promise.resolve({ data: () => discount }) }),
    collection: () => query,
  } as unknown as Firestore;
  return { db, appointmentQueries, filters };
}

describe('checkCouponForClient (login-antes-de-pagar D5)', () => {
  const tuesday = new Date('2026-12-08T15:00:00Z');

  it('un visitante valida el cupón sin contar usos por cliente', async () => {
    const { db, appointmentQueries } = couponDb();
    await expect(
      checkCouponForClient(db, null, 'grizzly10', 'gold-experience', tuesday),
    ).resolves.toMatchObject({ code: 'GRIZZLY10', type: 'discount' });
    expect(appointmentQueries).toEqual([]);
  });

  it('un cliente que ya lo usó recibe el límite por cliente', async () => {
    const { db } = couponDb();
    await expect(
      checkCouponForClient(db, 'u1', 'GRIZZLY10', 'gold-experience', tuesday),
    ).rejects.toThrow('Ya usaste este cupón.');
  });

  it('cuenta los usos en el servidor filtrando el estado (mis-citas-paginado-y-cache D6)', async () => {
    const { db, filters } = couponDb();
    expect(await couponUsesBy(db, 'u1', 'GRIZZLY10')).toBe(1);
    expect(filters).toEqual([
      ['clientId', '==', 'u1'],
      ['coupon.code', '==', 'GRIZZLY10'],
      ['status', 'in', COUPON_USING_STATUSES],
    ]);
  });
});
