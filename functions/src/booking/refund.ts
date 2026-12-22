/**
 * El admin registra que devolvió el adelanto (reservas-y-cancelaciones D2): `refund_pending` →
 * `refunded`, la orden de pago como devuelta y `adminLog`, en una transacción. Cómo se devuelve
 * el dinero queda fuera de la app (docs/producto.md §11.1).
 */
import { FieldValue, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import { logAdminAction } from '../admin/log.js';
import { BookingError } from './store.js';

export type RefundDecision =
  | { kind: 'mark' }
  | { kind: 'noop' }
  | { kind: 'error'; code: 'not-found' | 'precondition'; message: string };

export function refundDecision(data: DocumentData | undefined): RefundDecision {
  if (!data) return { kind: 'error', code: 'not-found', message: 'La cita no existe.' };
  if (data.depositStatus === 'refunded') return { kind: 'noop' };
  if (data.depositStatus !== 'refund_pending') {
    return {
      kind: 'error',
      code: 'precondition',
      message: 'Esta cita no tiene una devolución pendiente.',
    };
  }
  return { kind: 'mark' };
}

export async function markRefundDone(
  db: Firestore,
  adminId: string,
  appointmentId: string,
): Promise<{ refunded: boolean }> {
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${appointmentId}`);
    const data = (await tx.get(ref)).data();
    const decision = refundDecision(data);
    if (decision.kind === 'error') throw new BookingError(decision.code, decision.message);
    if (decision.kind === 'noop') return { refunded: false };

    tx.update(ref, {
      depositStatus: 'refunded',
      refundedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    const orderId = (data?.payment as { orderId?: unknown } | null)?.orderId;
    if (typeof orderId === 'string' && orderId) {
      tx.set(db.doc(`payments/${orderId}`), { status: 'refunded' }, { merge: true });
    }
    await logAdminAction(
      db,
      {
        adminId,
        action: 'mark-refund-done',
        target: `appointments/${appointmentId}`,
        details: { amount: Number(data?.depositAmount ?? 0), clientId: data?.clientId ?? null },
      },
      tx,
    );
    return { refunded: true };
  });
}
