/**
 * Pago con QR estático: el cliente informa ("Ya pagué") y el barbero verifica.
 * Diseño: openspec/changes/pago-qr-estatico-bnb/design.md D1–D2.
 */
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { bookingCode, slotId, type AppointmentStatus } from './rules.js';
import { BookingError } from './store.js';

export interface PaymentReportInput {
  appointmentId: string;
  /** N.º de operación o nombre de quien pagó (opcional, ≤ 80). */
  reference: string;
  /** Ruta del comprobante en Storage (`receipts/{uid}/{appointmentId}`) o `null`. */
  receiptPath: string | null;
}

export function parsePaymentReport(data: unknown, uid: string): PaymentReportInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { appointmentId, reference, receiptPath } = data as Record<string, unknown>;
  if (typeof appointmentId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(appointmentId)) {
    return null;
  }
  const ref = typeof reference === 'string' ? reference.trim() : '';
  if (ref.length > 80) return null;
  let path: string | null = null;
  if (receiptPath !== undefined && receiptPath !== null) {
    if (receiptPath !== receiptPathFor(uid, appointmentId)) return null;
    path = receiptPath;
  }
  return { appointmentId, reference: ref, receiptPath: path };
}

/** Única ruta válida del comprobante de una cita. */
export const receiptPathFor = (uid: string, appointmentId: string) =>
  `receipts/${uid}/${appointmentId}`;

/** El cliente informa el pago: la cita pasa a "Por verificar" y el bloque queda ocupado. */
export async function reportPayment(
  db: Firestore,
  uid: string,
  input: PaymentReportInput,
  now = new Date(),
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${input.appointmentId}`);
    const data = (await tx.get(ref)).data();
    if (!data) throw new BookingError('not-found', 'La cita no existe.');
    if (data.clientId !== uid) throw new BookingError('forbidden', 'La cita no es tuya.');
    const status = data.status as AppointmentStatus;
    if (status === 'payment_review' || status === 'confirmed') return; // idempotente
    if (status !== 'awaiting_payment') {
      throw new BookingError('precondition', 'Esta reserva ya venció. Elige otro horario.');
    }
    const deadline = (data.paymentDeadline as Timestamp | null)?.toDate();
    if (deadline && deadline.getTime() < now.getTime()) {
      throw new BookingError('precondition', 'Se acabó el tiempo para pagar. Elige otro horario.');
    }
    const slotRef = db.doc(
      `slots/${slotId(String(data.barberId), String(data.date), String(data.startTime))}`,
    );
    const slot = await tx.get(slotRef);
    const orderId = (data.payment as { orderId?: unknown } | null)?.orderId;

    tx.update(ref, {
      status: 'payment_review',
      paymentReport: {
        reference: input.reference,
        receiptPath: input.receiptPath,
        reportedAt: Timestamp.fromDate(now),
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (slot.get('appointmentId') === input.appointmentId) {
      tx.update(slotRef, { status: 'booked', heldUntil: null });
    }
    if (typeof orderId === 'string' && orderId) {
      tx.set(db.doc(`payments/${orderId}`), { status: 'review' }, { merge: true });
    }
  });
}

/** El barbero confirma o rechaza un pago "Por verificar". */
export async function reviewPayment(
  db: Firestore,
  barberId: string,
  appointmentId: string,
  approve: boolean,
  now = new Date(),
): Promise<void> {
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${appointmentId}`);
    const data = (await tx.get(ref)).data();
    if (!data) throw new BookingError('not-found', 'La cita no existe.');
    if (data.barberId !== barberId) throw new BookingError('forbidden', 'La cita no es tuya.');
    if ((data.status as AppointmentStatus) !== 'payment_review') {
      throw new BookingError('precondition', 'Este pago ya fue revisado.');
    }
    const slotRef = db.doc(`slots/${slotId(barberId, String(data.date), String(data.startTime))}`);
    const slot = await tx.get(slotRef);
    const orderId = (data.payment as { orderId?: unknown } | null)?.orderId;
    const paymentRef =
      typeof orderId === 'string' && orderId ? db.doc(`payments/${orderId}`) : null;

    if (approve) {
      tx.update(ref, {
        status: 'confirmed',
        depositStatus: 'paid',
        code: bookingCode(),
        confirmedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      if (paymentRef) {
        tx.set(paymentRef, { status: 'paid', paidAt: Timestamp.fromDate(now) }, { merge: true });
      }
      return;
    }
    tx.update(ref, {
      status: 'cancelled',
      depositStatus: 'rejected',
      cancellation: {
        reason: 'Pago no verificado',
        hoursBefore: 0,
        cancelledAt: Timestamp.fromDate(now),
        by: 'barber',
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (slot.get('appointmentId') === appointmentId) tx.delete(slotRef);
    if (paymentRef) tx.set(paymentRef, { status: 'rejected' }, { merge: true });
  });
}
