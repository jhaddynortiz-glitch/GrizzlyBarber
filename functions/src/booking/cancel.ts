/**
 * Cancelación por el cliente (producto §6.4). Diseño: openspec/changes/cancelar-cita/design.md D1, D2.
 */
import { FieldValue, Timestamp, type Firestore } from 'firebase-admin/firestore';
import { slotId, type AppointmentStatus } from './rules.js';
import { BookingError } from './store.js';
import { laPazInstant } from './time.js';

export const CANCEL_REASONS = [
  'Llegaré tarde',
  'Imprevisto personal',
  'Imprevisto laboral',
  'Quiero otro servicio',
] as const;

/** Con más de estas horas de anticipación se devuelve el adelanto. */
export const REFUND_HOURS = 2;

export type CancellationOutcome =
  { kind: 'refund' | 'forfeit'; hoursBefore: number } | { kind: 'started' };

export function cancellationOutcome(start: Date, now: Date): CancellationOutcome {
  const ms = start.getTime() - now.getTime();
  if (ms <= 0) return { kind: 'started' };
  const hoursBefore = Math.round((ms / 3_600_000) * 10) / 10;
  return { kind: ms > REFUND_HOURS * 3_600_000 ? 'refund' : 'forfeit', hoursBefore };
}

export function isCancelReason(value: unknown): value is (typeof CANCEL_REASONS)[number] {
  return typeof value === 'string' && (CANCEL_REASONS as readonly string[]).includes(value);
}

export interface CancelResult {
  depositStatus: 'refund_pending' | 'forfeited';
  hoursBefore: number;
}

export async function cancelAppointment(
  db: Firestore,
  uid: string,
  appointmentId: string,
  reason: unknown,
  now = new Date(),
): Promise<CancelResult> {
  if (!isCancelReason(reason)) {
    throw new BookingError('invalid', 'Elige un motivo de la lista para cancelar.');
  }
  return db.runTransaction(async (tx) => {
    const ref = db.doc(`appointments/${appointmentId}`);
    const snap = await tx.get(ref);
    const data = snap.data();
    if (!data) throw new BookingError('not-found', 'La cita no existe.');
    if (data.clientId !== uid) throw new BookingError('forbidden', 'La cita no es tuya.');
    if ((data.status as AppointmentStatus) !== 'confirmed') {
      throw new BookingError('precondition', 'Esta cita ya no se puede cancelar.');
    }
    const date = String(data.date);
    const startTime = String(data.startTime);
    const outcome = cancellationOutcome(laPazInstant(date, startTime), now);
    if (outcome.kind === 'started') {
      throw new BookingError('precondition', 'La cita ya empezó; no se puede cancelar.');
    }

    const slotRef = db.doc(`slots/${slotId(String(data.barberId), date, startTime)}`);
    const slot = await tx.get(slotRef);
    const depositStatus = outcome.kind === 'refund' ? 'refund_pending' : 'forfeited';
    const orderId = (data.payment as { orderId?: unknown } | null)?.orderId;

    tx.update(ref, {
      status: 'cancelled',
      depositStatus,
      cancellation: {
        reason,
        hoursBefore: outcome.hoursBefore,
        cancelledAt: Timestamp.fromDate(now),
      },
      updatedAt: FieldValue.serverTimestamp(),
    });
    if (typeof orderId === 'string' && orderId) {
      tx.set(db.doc(`payments/${orderId}`), { status: depositStatus }, { merge: true });
    }
    if (slot.get('appointmentId') === appointmentId) tx.delete(slotRef);

    return { depositStatus, hoursBefore: outcome.hoursBefore };
  });
}
