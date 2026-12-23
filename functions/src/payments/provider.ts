/**
 * Proveedor de pago intercambiable (spec `pagos`, diseño pago-qr D4).
 * Se elige por cita según el modo de verificación (flujo-qr-manual-y-automatico D2):
 * Manual = QR estático del BNB; Automático = `AUTO_PAYMENT_PROVIDER` (solo `mock` por ahora).
 */
import type { Firestore } from 'firebase-admin/firestore';
import { BanecoClient, BanecoPaymentProvider, banecoConfigFromEnv } from './baneco.js';

export type ProviderOrderStatus = 'pending' | 'paid' | 'expired';

export interface CreateOrderInput {
  appointmentId: string;
  amount: number;
  expiresAt: Date;
  description: string;
}

export interface PaymentProvider {
  readonly name: 'mock' | 'libelula' | 'static_qr' | 'baneco';
  /** `qrImage`: imagen del QR (data URL) cuando la genera el proveedor. */
  createOrder(
    input: CreateOrderInput,
  ): Promise<{ orderId: string; qrPayload: string; qrImage?: string }>;
  getStatus(orderId: string): Promise<ProviderOrderStatus>;
  refund(orderId: string): Promise<void>;
  /** Anula la orden en el proveedor al vencer o liberar la cita (banco, D4). */
  cancelOrder?(orderId: string): Promise<void>;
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

export type ProviderName = PaymentProvider['name'];
export type QrVerificationMode = 'manual' | 'auto';

/** Proyecto de producción: el simulador nunca se activa ahí (spec `pagos`, Proveedor simulado). */
const PROD_PROJECT = 'grizzly-barber-prod';

export function providerFor(
  name: string | undefined,
  db: Firestore,
  projectId = process.env.GCLOUD_PROJECT,
): PaymentProvider {
  if (name === 'static_qr') return new StaticQrProvider();
  if (name === 'mock') {
    if (projectId === PROD_PROJECT) {
      throw new Error('El proveedor simulado no se puede usar en producción.');
    }
    return new MockPaymentProvider(db);
  }
  if (name === 'baneco') {
    return new BanecoPaymentProvider(db, new BanecoClient(banecoConfigFromEnv()));
  }
  if (name === 'libelula') {
    throw new Error('El proveedor Libélula no está implementado (no se usa, 2026-12-14).');
  }
  throw new Error(`Proveedor de pago desconocido: ${name ?? '(vacío)'}.`);
}

/** Modo guardado en `business_config/shop.qrVerificationMode`; cualquier otro valor = Manual. */
export function parseQrVerificationMode(value: unknown): QrVerificationMode {
  return value === 'auto' ? 'auto' : 'manual';
}

/** Proveedor automático del proyecto (`AUTO_PAYMENT_PROVIDER`), o `null` si no hay. */
export function autoProviderName(env: string | undefined = process.env.AUTO_PAYMENT_PROVIDER) {
  const name = env?.trim();
  return name ? name : null;
}

/** Nombre del proveedor de una reserva nueva (D2, D3): Automático sin proveedor vuelve a Manual. */
export function bookingProviderName(mode: QrVerificationMode, autoName: string | null): string {
  return mode === 'auto' && autoName ? autoName : 'static_qr';
}
