/**
 * Operaciones en Firestore de la reserva y el pago (adaptadores finos sobre las reglas puras).
 * Diseño: openspec/changes/pago-qr/design.md D3, D5, D6.
 */
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import type { PaymentProvider } from '../payments/provider.js';
import {
  bookingCode,
  confirmationOutcome,
  depositFor,
  holdDeadline,
  isSlotTaken,
  slotId,
  validateBooking,
  type AppointmentStatus,
  type BarberData,
  type BookingRequest,
  type PaymentStatus,
  type ServiceData,
  type SlotData,
} from './rules.js';

export class BookingError extends Error {
  constructor(
    readonly code:
      'invalid' | 'slot-taken' | 'unavailable' | 'not-found' | 'forbidden' | 'precondition',
    message: string,
  ) {
    super(message);
  }
}

const toDate = (value: unknown): Date | null =>
  value instanceof Timestamp ? value.toDate() : null;

function toSlot(data: DocumentData | undefined): SlotData | null {
  if (!data) return null;
  return {
    status: data.status as SlotData['status'],
    heldUntil: toDate(data.heldUntil),
    appointmentId: String(data.appointmentId ?? ''),
  };
}

const slotRefOf = (db: Firestore, a: DocumentData) =>
  db.doc(`slots/${slotId(String(a.barberId), String(a.date), String(a.startTime))}`);

/** Expira una cita pendiente dentro de una transacción ya leída. */
function writeExpiry(
  tx: Transaction,
  db: Firestore,
  appointment: { id: string; data: DocumentData },
  slot: DocumentData | undefined,
  skipSlotPath?: string,
) {
  tx.update(db.doc(`appointments/${appointment.id}`), {
    status: 'expired',
    updatedAt: FieldValue.serverTimestamp(),
  });
  const orderId = (appointment.data.payment as { orderId?: string } | null)?.orderId;
  if (orderId) tx.set(db.doc(`payments/${orderId}`), { status: 'expired' }, { merge: true });
  const ref = slotRefOf(db, appointment.data);
  if (slot?.appointmentId === appointment.id && ref.path !== skipSlotPath) tx.delete(ref);
}

export interface CreatedBooking {
  appointmentId: string;
  amount: number;
  qrPayload: string;
  deadline: string;
}

export async function createBooking(
  db: Firestore,
  provider: PaymentProvider,
  uid: string,
  request: BookingRequest,
  now = new Date(),
): Promise<CreatedBooking> {
  const [serviceSnap, barberSnap, userSnap, shopSnap] = await Promise.all([
    db.doc(`services/${request.serviceId}`).get(),
    db.doc(`barbers/${request.barberId}`).get(),
    db.doc(`users/${uid}`).get(),
    db.doc('business_config/shop').get(),
  ]);
  const service = (serviceSnap.data() as ServiceData | undefined) ?? null;
  const barber = (barberSnap.data() as BarberData | undefined) ?? null;
  if (!userSnap.exists || !userSnap.get('phone')) {
    throw new BookingError('precondition', 'Completa tu perfil (nombre y celular) para reservar.');
  }
  const problem = validateBooking(request, service, barber, now);
  if (problem || !service || !barber)
    throw new BookingError('invalid', problem ?? 'Reserva inválida.');

  const offering = barber.offerings[request.serviceId]!;
  // "1ª vez" para la agenda: sin citas completadas antes (agenda-barbero D2).
  const previous = await db
    .collection('appointments')
    .where('clientId', '==', uid)
    .where('status', '==', 'completed')
    .limit(1)
    .get();
  const firstVisit = previous.empty;
  const amount = depositFor(offering.price, shopSnap.get('depositAmount'));
  const deadline = holdDeadline(now);
  const appointmentRef = db.collection('appointments').doc();
  const slotRef = db.doc(`slots/${slotId(request.barberId, request.date, request.startTime)}`);

  await db.runTransaction(async (tx) => {
    const pending = await tx.get(
      db
        .collection('appointments')
        .where('clientId', '==', uid)
        .where('status', '==', 'awaiting_payment'),
    );
    const slotSnap = await tx.get(slotRef);
    const previousSlots = await Promise.all(
      pending.docs.map((d) => tx.get(slotRefOf(db, d.data()))),
    );

    const releasing = new Set(pending.docs.map((d) => d.id));
    const slot = toSlot(slotSnap.data());
    if (slot && isSlotTaken(slot, now, releasing)) {
      throw new BookingError('slot-taken', 'Ese horario acaba de ser tomado. Elige otro.');
    }

    pending.docs.forEach((d, i) =>
      writeExpiry(tx, db, { id: d.id, data: d.data() }, previousSlots[i].data(), slotRef.path),
    );
    tx.create(appointmentRef, {
      code: null,
      clientId: uid,
      clientName: String(userSnap.get('displayName') ?? ''),
      clientPhone: String(userSnap.get('phone') ?? ''),
      barberId: request.barberId,
      barberName: barber.name,
      serviceId: request.serviceId,
      serviceName: service.name,
      date: request.date,
      startTime: request.startTime,
      price: offering.price,
      durationMinutes: offering.durationMinutes,
      depositAmount: amount,
      depositStatus: 'pending',
      status: 'awaiting_payment',
      paymentDeadline: Timestamp.fromDate(deadline),
      payment: null,
      source: 'app',
      firstVisit,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    tx.set(slotRef, {
      barberId: request.barberId,
      date: request.date,
      startTime: request.startTime,
      status: 'held',
      heldUntil: Timestamp.fromDate(deadline),
      appointmentId: appointmentRef.id,
    });
  });

  try {
    const order = await provider.createOrder({
      appointmentId: appointmentRef.id,
      amount,
      expiresAt: deadline,
      description: `Adelanto ${service.name} · ${barber.name} · ${request.date} ${request.startTime}`,
    });
    const payment = {
      orderId: order.orderId,
      qrPayload: order.qrPayload,
      amount,
      deadline: Timestamp.fromDate(deadline),
    };
    await Promise.all([
      db.doc(`payments/${order.orderId}`).set(
        {
          appointmentId: appointmentRef.id,
          clientId: uid,
          amount,
          provider: provider.name,
          status: 'pending' satisfies PaymentStatus,
          createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      ),
      appointmentRef.update({ payment, updatedAt: FieldValue.serverTimestamp() }),
    ]);
    return {
      appointmentId: appointmentRef.id,
      amount,
      qrPayload: order.qrPayload,
      deadline: deadline.toISOString(),
    };
  } catch (error) {
    console.error('Fallo del proveedor de pago', error);
    await expireAppointment(db, appointmentRef.id);
    throw new BookingError('unavailable', 'No pudimos generar el cobro. Intenta de nuevo.');
  }
}

/** Expira una cita si sigue pendiente (idempotente). */
export async function expireAppointment(db: Firestore, appointmentId: string): Promise<boolean> {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(db.doc(`appointments/${appointmentId}`));
    const data = snap.data();
    if (!data || (data.status as AppointmentStatus) !== 'awaiting_payment') return false;
    const slot = await tx.get(slotRefOf(db, data));
    writeExpiry(tx, db, { id: appointmentId, data }, slot.data());
    return true;
  });
}

/** Expira las citas pendientes cuyo plazo venció. Devuelve cuántas expiró. */
export async function expireOverdue(db: Firestore, now = new Date()): Promise<number> {
  const overdue = await db
    .collection('appointments')
    .where('status', '==', 'awaiting_payment')
    .where('paymentDeadline', '<', Timestamp.fromDate(now))
    .limit(200)
    .get();
  const results = await Promise.all(overdue.docs.map((d) => expireAppointment(db, d.id)));
  return results.filter(Boolean).length;
}

/**
 * Confirma un pago SOLO si el proveedor lo reporta pagado (D5). Idempotente.
 * Devuelve el resultado aplicado.
 */
export async function confirmPayment(
  db: Firestore,
  provider: PaymentProvider,
  orderId: string,
  now = new Date(),
): Promise<'confirm' | 'late' | 'noop' | 'ignored'> {
  if ((await provider.getStatus(orderId)) !== 'paid') return 'ignored';

  return db.runTransaction(async (tx) => {
    const paymentRef = db.doc(`payments/${orderId}`);
    const paymentSnap = await tx.get(paymentRef);
    const payment = paymentSnap.data();
    if (!payment) return 'ignored';
    const appointmentRef = db.doc(`appointments/${String(payment.appointmentId)}`);
    const appointmentSnap = await tx.get(appointmentRef);
    const appointment = appointmentSnap.data();
    const slotRef = appointment ? slotRefOf(db, appointment) : null;
    if (slotRef) await tx.get(slotRef);

    const outcome = confirmationOutcome(
      { status: (payment.status as PaymentStatus | undefined) ?? 'pending' },
      appointment
        ? {
            status: appointment.status as AppointmentStatus,
            paymentDeadline: toDate(appointment.paymentDeadline) ?? new Date(0),
          }
        : null,
      now,
    );

    if (outcome === 'confirm' && appointment && slotRef) {
      tx.update(paymentRef, { status: 'paid', paidAt: FieldValue.serverTimestamp() });
      tx.update(appointmentRef, {
        status: 'confirmed',
        depositStatus: 'paid',
        code: bookingCode(),
        confirmedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(slotRef, {
        barberId: String(appointment.barberId),
        date: String(appointment.date),
        startTime: String(appointment.startTime),
        status: 'booked',
        heldUntil: null,
        appointmentId: appointmentRef.id,
      });
    } else if (outcome === 'late') {
      tx.update(paymentRef, { status: 'late', paidAt: FieldValue.serverTimestamp() });
    }
    return outcome;
  });
}

/** La cita existe y es del usuario; devuelve su orderId. */
export async function ownedOrderId(
  db: Firestore,
  uid: string,
  appointmentId: string,
): Promise<string> {
  const snap = await db.doc(`appointments/${appointmentId}`).get();
  if (!snap.exists) throw new BookingError('not-found', 'La cita no existe.');
  if (snap.get('clientId') !== uid) throw new BookingError('forbidden', 'La cita no es tuya.');
  const orderId = (snap.get('payment') as { orderId?: string } | null)?.orderId;
  if (!orderId) throw new BookingError('not-found', 'La cita no tiene un cobro.');
  return orderId;
}
