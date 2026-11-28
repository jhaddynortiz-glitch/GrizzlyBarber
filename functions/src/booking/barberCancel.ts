/**
 * Cancelación por el barbero de una cita pendiente; el adelanto se devuelve en físico.
 * Diseño: openspec/changes/cancelar-cita-pendiente/design.md D1.
 */
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { slotId, type AppointmentStatus } from './rules.js';
import { BookingError } from './store.js';
import { laPazInstant } from './time.js';

export const BARBER_CANCEL_REASONS = [
  'Imprevisto del barbero',
  'Salud',
  'Cierre de la barbería',
  'El cliente pidió cancelar',
] as const;

export interface BarberCancelInput {
  appointmentId: string;
  reason: (typeof BARBER_CANCEL_REASONS)[number];
  /** El barbero confirma que devuelve el adelanto en físico (obligatorio si hubo adelanto). */
  depositReturned: boolean;
}

export function parseBarberCancel(data: unknown): BarberCancelInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { appointmentId, reason, depositReturned } = data as Record<string, unknown>;
  if (typeof appointmentId !== 'string' || !appointmentId) return null;
  if (
    typeof reason !== 'string' ||
    !(BARBER_CANCEL_REASONS as readonly string[]).includes(reason)
  ) {
    return null;
  }
  return {
    appointmentId,
    reason: reason as BarberCancelInput['reason'],
    depositReturned: depositReturned === true,
  };
}

/** Estado del adelanto tras cancelar el barbero: pagado → devuelto en físico; sin adelanto, igual. */
export function depositAfterBarberCancel(
  depositStatus: string,
  depositAmount: number,
): 'refunded' | null {
  return depositStatus === 'paid' && depositAmount > 0 ? 'refunded' : null;
}

export async function cancelByBarber(
  db: Firestore,
  barberId: string,
  input: BarberCancelInput,
  now = new Date(),
): Promise<{ refundedAmount: number }> {
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${input.appointmentId}`);
    const snap = await tx.get(ref);
    const data = snap.data();
    if (!data) throw new BookingError('not-found', 'La cita no existe.');
    if (data.barberId !== barberId) throw new BookingError('forbidden', 'La cita no es tuya.');
    if ((data.status as AppointmentStatus) !== 'confirmed') {
      throw new BookingError('precondition', 'Esta cita ya no está pendiente.');
    }
    const date = String(data.date);
    const startTime = String(data.startTime);
    const amount = Number(data.depositAmount ?? 0);
    const refunded = depositAfterBarberCancel(String(data.depositStatus), amount);
    if (refunded && !input.depositReturned) {
      throw new BookingError(
        'invalid',
        'Confirma que devolverás el adelanto al cliente en físico para cancelar.',
      );
    }

    const slotRef = db.doc(`slots/${slotId(barberId, date, startTime)}`);
    const slot = await tx.get(slotRef);
    const ms = laPazInstant(date, startTime).getTime() - now.getTime();
    const hoursBefore = Math.max(0, Math.round((ms / 3_600_000) * 10) / 10);
    const orderId = (data.payment as { orderId?: unknown } | null)?.orderId;

    tx.update(ref, {
      status: 'cancelled',
      ...(refunded ? { depositStatus: refunded, refundMethod: 'in_person' } : {}),
      cancellation: {
        reason: input.reason,
        hoursBefore,
        cancelledAt: Timestamp.fromDate(now),
        by: 'barber',
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (refunded && typeof orderId === 'string' && orderId) {
      tx.set(
        db.doc(`payments/${orderId}`),
        { status: 'refunded', refundMethod: 'in_person' },
        { merge: true },
      );
    }
    if (slot.get('appointmentId') === input.appointmentId) tx.delete(slotRef);
    return { refundedAmount: refunded ? amount : 0 };
  });
}
