/**
 * Proveedor de pago intercambiable (spec `pagos`, diseño pago-qr D4).
 * `mock` mientras Libélula no tenga cuenta; `libelula` llegará con `[pagos] integracion-libelula`.
 */
import type { Firestore } from 'firebase-admin/firestore';

export type ProviderOrderStatus = 'pending' | 'paid' | 'expired';

export interface CreateOrderInput {
  appointmentId: string;
  amount: number;
  expiresAt: Date;
  description: string;
}

export interface PaymentProvider {
  readonly name: 'mock' | 'libelula' | 'static_qr';
  createOrder(input: CreateOrderInput): Promise<{ orderId: string; qrPayload: string }>;
  getStatus(orderId: string): Promise<ProviderOrderStatus>;
  refund(orderId: string): Promise<void>;
  /** orderId de una notificación entrante, o `null` si el cuerpo no es válido. */
  parseNotification(body: unknown): string | null;
}

/**
 * Proveedor simulado: el "estado en el proveedor" vive en `payments/{orderId}.mockStatus`
 * para sobrevivir entre instancias. Solo para el proyecto de prueba.
 */
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock' as const;

  constructor(private readonly db: Firestore) {}

  createOrder({ appointmentId, amount }: CreateOrderInput) {
    const orderId = `mock_${appointmentId}`;
    return Promise.resolve({
      orderId,
      qrPayload: `GRIZZLY-MOCK|${orderId}|${amount.toFixed(2)} BOB`,
    });
  }

  async getStatus(orderId: string): Promise<ProviderOrderStatus> {
    const snap = await this.db.doc(`payments/${orderId}`).get();
    const status = snap.get('mockStatus') as unknown;
    return status === 'paid' || status === 'expired' ? status : 'pending';
  }

  /** Marca la orden como pagada "en el proveedor" (acción "Simular pago recibido"). */
  async markPaid(orderId: string): Promise<void> {
    await this.db.doc(`payments/${orderId}`).set({ mockStatus: 'paid' }, { merge: true });
  }

  async refund(orderId: string): Promise<void> {
    await this.db.doc(`payments/${orderId}`).set({ mockRefunded: true }, { merge: true });
  }

  parseNotification(body: unknown): string | null {
    if (typeof body !== 'object' || body === null) return null;
    const { orderId } = body as Record<string, unknown>;
    return typeof orderId === 'string' && orderId.startsWith('mock_') ? orderId : null;
  }
}

/**
 * QR estático del banco (pago-qr-estatico-bnb D2): no hay orden ni aviso del banco. La imagen
 * del QR vive en el frontend y el barbero verifica el pago (`reviewPayment`).
 */
export class StaticQrProvider implements PaymentProvider {
  readonly name = 'static_qr' as const;

  createOrder({ appointmentId }: CreateOrderInput) {
    return Promise.resolve({ orderId: `qr_${appointmentId}`, qrPayload: '' });
  }

  getStatus(): Promise<ProviderOrderStatus> {
    return Promise.resolve('pending');
  }

  refund(): Promise<void> {
    return Promise.resolve();
  }

  parseNotification(): string | null {
    return null;
  }
}

export function providerFor(name: string | undefined, db: Firestore): PaymentProvider {
  if (name === 'static_qr') return new StaticQrProvider();
  if (name === 'mock') return new MockPaymentProvider(db);
  if (name === 'libelula') {
    throw new Error(
      'El proveedor Libélula aún no está implementado ([pagos] integracion-libelula).',
    );
  }
  throw new Error(
    'Falta PAYMENT_PROVIDER en functions/.env.<proyecto> (static_qr | mock | libelula).',
  );
}
