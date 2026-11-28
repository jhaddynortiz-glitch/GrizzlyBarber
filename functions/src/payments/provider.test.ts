import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { MockPaymentProvider, providerFor } from './provider.js';

const db = {} as Firestore;

describe('PaymentProvider', () => {
  it('el simulado crea una orden con QR y monto', async () => {
    const order = await new MockPaymentProvider(db).createOrder({
      appointmentId: 'abc',
      amount: 12.5,
      expiresAt: new Date(),
      description: 'Adelanto',
    });
    expect(order).toEqual({ orderId: 'mock_abc', qrPayload: 'GRIZZLY-MOCK|mock_abc|12.50 BOB' });
  });

  it('solo acepta notificaciones con un orderId del simulador', () => {
    const provider = new MockPaymentProvider(db);
    expect(provider.parseNotification({ orderId: 'mock_abc' })).toBe('mock_abc');
    expect(provider.parseNotification({ orderId: 'otro' })).toBeNull();
    expect(provider.parseNotification('x')).toBeNull();
  });

  it('elige el proveedor por configuración y falla si falta', () => {
    expect(providerFor('mock', db).name).toBe('mock');
    expect(() => providerFor(undefined, db)).toThrow(/PAYMENT_PROVIDER/);
    expect(() => providerFor('libelula', db)).toThrow(/Libélula/);
  });
});
