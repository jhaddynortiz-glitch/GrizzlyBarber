/**
 * El cliente sale del paso 4 y libera el horario retenido.
 * Diseño: openspec/changes/liberar-horario-al-salir-del-pago/design.md D1.
 */
import { FieldValue, type DocumentData, type Firestore } from 'firebase-admin/firestore';
import type { AppointmentStatus } from './rules.js';
import { releaseCouponUse } from './coupons.js';
import { BookingError, readSlots, releaseSlots } from './store.js';
import { laPazInstant } from './time.js';

export const RELEASE_REASON = 'Salió del pago';

export type ReleaseDecision =
  | { kind: 'release' }
  | { kind: 'noop' }
  | { kind: 'error'; code: 'not-found' | 'forbidden' | 'precondition'; message: string };

/** Qué hacer con la cita según su estado y quién la pide (pura, para tests). */
export function releaseDecision(data: DocumentData | undefined, uid: string): ReleaseDecision {
  if (!data) return { kind: 'error', code: 'not-found', message: 'La cita no existe.' };
  if (data.clientId !== uid) {
    return { kind: 'error', code: 'forbidden', message: 'La cita no es tuya.' };
  }
  const status = data.status as AppointmentStatus;
  const cancellation = data.cancellation as { released?: unknown } | null | undefined;
  if (status === 'cancelled' && cancellation?.released === true) return { kind: 'noop' };
  if (status === 'awaiting_payment' && !data.paymentReport) return { kind: 'release' };
  return {
    kind: 'error',
    code: 'precondition',
    message: 'Esta reserva ya no tiene un horario retenido.',
  };
}

/** Horas que faltaban para la cita (1 decimal, mínimo 0). */
export function hoursUntil(date: string, startTime: string, now: Date): number {
  const ms = laPazInstant(date, startTime).getTime() - now.getTime();
  return Math.max(0, Math.round((ms / 3_600_000) * 10) / 10);
}

export async function releaseHold(
  db: Firestore,
  uid: string,
  appointmentId: string,
  now = new Date(),
): Promise<{ released: boolean }> {
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${appointmentId}`);
    const data = (await tx.get(ref)).data();
    const decision = releaseDecision(data, uid);
    if (decision.kind === 'error') throw new BookingError(decision.code, decision.message);
    if (decision.kind === 'noop' || !data) return { released: false };

    const slots = await readSlots(tx, db, data);
    tx.update(ref, {
      status: 'cancelled',
      cancellation: {
        reason: RELEASE_REASON,
        hoursBefore: hoursUntil(String(data.date), String(data.startTime), now),
        cancelledAt: FieldValue.serverTimestamp(),
        by: 'client',
        released: true,
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    const orderId = (data.payment as { orderId?: unknown } | null)?.orderId;
    if (typeof orderId === 'string' && orderId) {
      tx.set(db.doc(`payments/${orderId}`), { status: 'expired' }, { merge: true });
    }
    releaseSlots(tx, slots, appointmentId);
    releaseCouponUse(tx, db, ref, data);
    return { released: true };
  });
}
