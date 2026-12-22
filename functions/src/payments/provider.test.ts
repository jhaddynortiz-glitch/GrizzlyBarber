import type { Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import {
  MockPaymentProvider,
  autoProviderName,
  bookingProviderName,
  parseQrVerificationMode,
  providerFor,
} from './provider.js';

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

  it('elige el proveedor por nombre y falla si no lo conoce', () => {
    expect(providerFor('mock', db, 'prueba-435d6').name).toBe('mock');
    expect(providerFor('static_qr', db).name).toBe('static_qr');
    expect(() => providerFor(undefined, db)).toThrow(/desconocido/);
    expect(() => providerFor('libelula', db)).toThrow(/Libélula/);
  });

  it('nunca usa el simulado en producción', () => {
    expect(() => providerFor('mock', db, 'grizzly-barber-prod')).toThrow(/producción/);
  });

  it('lee el modo de verificación con Manual por defecto', () => {
    expect(parseQrVerificationMode('auto')).toBe('auto');
    expect(parseQrVerificationMode('manual')).toBe('manual');
    expect(parseQrVerificationMode(undefined)).toBe('manual');
    expect(parseQrVerificationMode('otro')).toBe('manual');
  });

  it('lee el proveedor automático del entorno', () => {
    expect(autoProviderName('mock')).toBe('mock');
    expect(autoProviderName(' ')).toBeNull();
    expect(autoProviderName(undefined)).toBeNull();
  });

  it('elige el proveedor de una reserva nueva según el modo', () => {
    expect(bookingProviderName('manual', 'mock')).toBe('static_qr');
    expect(bookingProviderName('auto', 'mock')).toBe('mock');
    expect(bookingProviderName('auto', null)).toBe('static_qr');
  });
});
