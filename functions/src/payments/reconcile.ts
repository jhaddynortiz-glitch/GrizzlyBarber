/**
 * Contingencia del aviso del banco (integracion-api-banco-economico-qr D5): consulta el estado
 * de los cobros del banco de las últimas 24 h que siguen pendientes o vencidos y aplica el mismo
 * resultado que el aviso (`confirmPayment`, idempotente).
 */
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import type { PaymentProvider } from './provider.js';

export type ConfirmOutcome = 'confirm' | 'late' | 'noop' | 'ignored';

export async function reconcileBankPayments(
  db: Firestore,
  provider: PaymentProvider,
  confirm: (orderId: string) => Promise<ConfirmOutcome>,
  log: (message: string, data: object) => void,
  now = new Date(),
): Promise<Record<ConfirmOutcome | 'error', number>> {
  const since = Timestamp.fromDate(new Date(now.getTime() - 24 * 3_600_000));
  const snap = await db
    .collection('payments')
    .where('provider', '==', provider.name)
    .where('status', 'in', ['pending', 'expired'])
    .where('createdAt', '>=', since)
    .limit(200)
    .get();
  const counts = { confirm: 0, late: 0, noop: 0, ignored: 0, error: 0 };
  // De a uno: pocas órdenes por corrida y sin ráfagas contra el banco.
  for (const doc of snap.docs) {
    try {
      counts[await confirm(doc.id)] += 1;
    } catch (error) {
      counts.error += 1;
      log('Conciliación: no se pudo consultar la orden', {
        orderId: doc.id,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  return counts;
}
