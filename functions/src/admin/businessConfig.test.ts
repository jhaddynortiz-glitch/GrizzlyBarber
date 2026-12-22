import { describe, expect, it } from 'vitest';
import {
  parseUpdateBusinessConfig,
  updateBusinessConfig,
  type UpdateBusinessConfigInput,
} from './businessConfig.js';
import { BookingError } from '../booking/store.js';

const validInput: UpdateBusinessConfigInput = {
  shop: {
    name: 'Grizzly Barber',
    address: 'Av. Brasil 1240, Miraflores',
    city: 'La Paz',
    barberSharePercent: 70,
    depositAmount: 10,
    holdMinutes: 15,
    bookingDays: 14,
    paymentAccount: {
      bank: 'BNB',
      holder: 'Luis Gabriel Pardo',
      accountNumber: '1504370069',
      concept: 'Adelanto turno',
      validUntil: 'Nov 2027',
      qrImageUrl: 'https://example.com/qr.png',
    },
    qrVerificationMode: 'manual',
    location: { lat: -16.5, lng: -68.12 },
    openingHours: { '1': { start: 9, end: 21 }, '0': null },
  },
  loyalty: {
    cutsRequired: 6,
    rewardValidityDays: 60,
  },
};

function fakeDb(minServicePrice: number | null = 30) {
  const writes: Array<{ path: string; data: unknown }> = [];
  const logs: unknown[] = [];
  const docs =
    minServicePrice === null
      ? []
      : [{ get: (field: string) => (field === 'basePrice' ? minServicePrice : undefined) }];
  const db = {
    collection: (name: string) => {
      if (name === 'services') {
        return { where: () => ({ get: () => Promise.resolve({ docs }) }) };
      }
      if (name === 'adminLog') {
        return { doc: () => ({ id: 'log1' }) };
      }
      throw new Error(`Unexpected collection ${name}`);
    },
    doc: (path: string) => ({ path }),
    runTransaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const tx = {
        set: (ref: { path: string }, data: unknown) => writes.push({ path: ref.path, data }),
        create: (_ref: unknown, data: unknown) => logs.push(data),
      };
      return fn(tx);
    },
  };
  return { db: db as never, writes, logs };
}

describe('parseUpdateBusinessConfig', () => {
  it('acepta configuración válida', () => {
    const parsed = parseUpdateBusinessConfig(validInput);
    expect(typeof parsed).toBe('object');
  });

  it('rechaza bookingDays fuera de 5, 7, 10, 14, 30', () => {
    const parsed = parseUpdateBusinessConfig({
      ...validInput,
      shop: { ...validInput.shop, bookingDays: 12 },
    });
    expect(typeof parsed).toBe('string');
  });

  it('rechaza holdMinutes fuera de 5..60', () => {
    const parsed = parseUpdateBusinessConfig({
      ...validInput,
      shop: { ...validInput.shop, holdMinutes: 3 },
    });
    expect(typeof parsed).toBe('string');
  });

  it('rechaza reparto fuera de 1..100', () => {
    const parsed = parseUpdateBusinessConfig({
      ...validInput,
      shop: { ...validInput.shop, barberSharePercent: 120 },
    });
    expect(typeof parsed).toBe('string');
  });
});

describe('qrVerificationMode', () => {
  it('sin el campo queda en Manual', () => {
    const shop: Partial<UpdateBusinessConfigInput['shop']> = { ...validInput.shop };
    delete shop.qrVerificationMode;
    const parsed = parseUpdateBusinessConfig({ ...validInput, shop });
    expect(typeof parsed === 'string' ? parsed : parsed.shop.qrVerificationMode).toBe('manual');
  });

  it('rechaza un modo desconocido', () => {
    const parsed = parseUpdateBusinessConfig({
      ...validInput,
      shop: { ...validInput.shop, qrVerificationMode: 'banco' },
    });
    expect(typeof parsed).toBe('string');
  });
});

describe('updateBusinessConfig', () => {
  const auto = { ...validInput, shop: { ...validInput.shop, qrVerificationMode: 'auto' as const } };

  it('guarda el modo Automático si hay proveedor y lo registra', async () => {
    const { db, writes, logs } = fakeDb(30);
    await updateBusinessConfig(db, 'admin-1', auto, true);
    expect(writes[0]?.data).toMatchObject({ qrVerificationMode: 'auto' });
    expect((logs[0] as { details: object }).details).toMatchObject({ qrVerificationMode: 'auto' });
  });

  it('rechaza el modo Automático sin proveedor y no escribe nada', async () => {
    const { db, writes, logs } = fakeDb(30);
    await expect(updateBusinessConfig(db, 'admin-1', auto, false)).rejects.toThrow(
      'El cobro automático todavía no está disponible.',
    );
    expect(writes).toHaveLength(0);
    expect(logs).toHaveLength(0);
  });

  it('guarda shop, loyalty y registra en adminLog', async () => {
    const { db, writes, logs } = fakeDb(30);
    await updateBusinessConfig(db, 'admin-1', validInput);
    expect(writes.map((w) => w.path)).toEqual(['business_config/shop', 'business_config/loyalty']);
    expect(logs).toHaveLength(1);
    expect((logs[0] as { action: string }).action).toBe('update-business-config');
  });

  it('rechaza adelanto mayor al servicio activo más económico', async () => {
    const { db, writes } = fakeDb(25);
    await expect(
      updateBusinessConfig(db, 'admin-1', {
        ...validInput,
        shop: { ...validInput.shop, depositAmount: 30 },
      }),
    ).rejects.toThrow(BookingError);
    expect(writes).toHaveLength(0);
  });
});
