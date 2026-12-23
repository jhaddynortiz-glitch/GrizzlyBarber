/**
 * Anula en el proveedor la orden de las citas que vencieron o se liberaron
 * (integracion-api-banco-economico-qr D4). Fuera de la transacción y sin bloquear: un fallo
 * solo queda en el log; si el pago entra igual, el aviso o la conciliación lo marcan tardío.
 */
import type { Firestore } from 'firebase-admin/firestore';
import type { PaymentProvider } from './provider.js';

export async function cancelProviderOrders(
  db: Firestore,
  appointmentIds: readonly string[],
  providerByName: (name: string) => PaymentProvider,
  log: (message: string, data: object) => void,
): Promise<number> {
  let cancelled = 0;
  await Promise.all(
    appointmentIds.map(async (appointmentId) => {
      const snap = await db.doc(`appointments/${appointmentId}`).get();
      const payment = snap.get('payment') as { orderId?: unknown; provider?: unknown } | null;
      const orderId = typeof payment?.orderId === 'string' ? payment.orderId : '';
      const name = typeof payment?.provider === 'string' ? payment.provider : '';
      // Solo los proveedores que emiten una orden propia (hoy el banco) tienen algo que anular.
      if (!orderId || name !== 'baneco') return;
      try {
        const provider = providerByName(name);
        if (!provider.cancelOrder) return;
        await provider.cancelOrder(orderId);
        cancelled += 1;
      } catch (error) {
        log('No se pudo anular la orden en el proveedor', {
          appointmentId,
          orderId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }),
  );
  return cancelled;
}
