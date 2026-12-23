/**
 * Operaciones en Firestore de la reserva y el pago (adaptadores finos sobre las reglas puras).
 * Diseño: openspec/changes/pago-qr/design.md D3, D5, D6.
 */
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import {
  parseQrVerificationMode,
  type PaymentProvider,
  type QrVerificationMode,
} from '../payments/provider.js';
import { releaseCouponUse, resolveCoupon, type AppliedCoupon } from './coupons.js';
import {
  blocksForDuration,
  bookingCode,
  confirmationOutcome,
  consecutiveBlocksProblem,
  consecutiveHours,
  depositFor,
  holdDeadline,
  isSlotTaken,
  lateRefundsDeposit,
  parseBookingDays,
  parseHoldMinutes,
  slotId,
  slotTimes,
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

/** Slots de todos los bloques de una cita (cupones-y-promociones D4). */
export const slotRefsOf = (db: Firestore, a: DocumentData) =>
  slotTimes(a).map((t) => db.doc(`slots/${slotId(String(a.barberId), String(a.date), t)}`));

/** Lee los slots de una cita en la transacción. */
export const readSlots = (tx: Transaction, db: Firestore, a: DocumentData) =>
  Promise.all(slotRefsOf(db, a).map((ref) => tx.get(ref)));

/** Borra los slots que siguen siendo de la cita (ya leídos en la transacción). */
export function releaseSlots(
  tx: Transaction,
  slots: { ref: { path: string }; get: (field: string) => unknown }[],
  appointmentId: string,
  skipPaths: ReadonlySet<string> = new Set(),
) {
  for (const slot of slots) {
    if (slot.get('appointmentId') === appointmentId && !skipPaths.has(slot.ref.path)) {
      tx.delete(slot.ref as DocumentReference);
    }
  }
}

/** Expira una cita pendiente dentro de una transacción ya leída. */
function writeExpiry(
  tx: Transaction,
  db: Firestore,
  appointment: { id: string; data: DocumentData },
  slots: DocumentSnapshot[],
  skipSlotPaths?: ReadonlySet<string>,
) {
  tx.update(db.doc(`appointments/${appointment.id}`), {
    status: 'expired',
    updatedAt: FieldValue.serverTimestamp(),
  });
  releaseCouponUse(tx, db, db.doc(`appointments/${appointment.id}`), appointment.data);
  const orderId = (appointment.data.payment as { orderId?: string } | null)?.orderId;
  if (orderId) tx.set(db.doc(`payments/${orderId}`), { status: 'expired' }, { merge: true });
  releaseSlots(tx, slots, appointment.id, skipSlotPaths);
}

export interface CreatedBooking {
  appointmentId: string;
  amount: number;
  qrPayload: string;
  deadline: string;
}

/** Proveedor de una reserva nueva según el modo de verificación vigente (flujo-qr D2). */
export type ProviderForMode = (mode: QrVerificationMode) => PaymentProvider;

export async function createBooking(
  db: Firestore,
  providerForMode: ProviderForMode,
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
  const bookingDays = parseBookingDays(shopSnap.get('bookingDays'));
  const holdMinutes = parseHoldMinutes(shopSnap.get('holdMinutes'));
  const problem = validateBooking(request, service, barber, now, bookingDays);
  if (problem || !service || !barber)
    throw new BookingError('invalid', problem ?? 'Reserva inválida.');

  const offering = barber.offerings[request.serviceId]!;
  // Cupón (cupones-y-promociones D4): upgrade anota la mejora; 2 personas ocupa la hora siguiente.
  const coupon: AppliedCoupon | null = request.couponCode
    ? await resolveCoupon(
        db,
        uid,
        request.couponCode,
        {
          serviceId: request.serviceId,
          barberId: request.barberId,
          date: request.date,
          startTime: request.startTime,
        },
        now,
      )
    : null;
  const serviceBlocks = blocksForDuration(offering.durationMinutes);
  const totalBlocks = coupon?.type === 'pair' ? serviceBlocks * 2 : serviceBlocks;
  if (totalBlocks > 1) {
    const blocksError = consecutiveBlocksProblem(
      barber,
      request.date,
      request.startTime,
      totalBlocks,
      coupon?.type === 'pair' ? '2 personas' : 'este servicio',
    );
    if (blocksError) throw new BookingError('invalid', blocksError);
  }
  const extraSlots = consecutiveHours(request.startTime, totalBlocks).slice(1);
  const basePrice = coupon?.type === 'pair' && coupon.price ? coupon.price : offering.price;
  const price =
    coupon?.type === 'discount' && coupon.discountBs
      ? Math.max(0, Math.round((basePrice - coupon.discountBs) * 100) / 100)
      : basePrice;
  // "1ª vez" para la agenda: sin citas completadas antes (agenda-barbero D2).
  const previous = await db
    .collection('appointments')
    .where('clientId', '==', uid)
    .where('status', '==', 'completed')
    .limit(1)
    .get();
  const firstVisit = previous.empty;
  const amount = price === 0 ? 0 : depositFor(price, shopSnap.get('depositAmount'));
  const waived = amount === 0;
  const deadline = holdDeadline(now, holdMinutes);
  const appointmentRef = db.collection('appointments').doc();
  const times = [request.startTime, ...extraSlots];
  const slotRefs = times.map((t) => db.doc(`slots/${slotId(request.barberId, request.date, t)}`));
  const newPaths = new Set(slotRefs.map((r) => r.path));

  await db.runTransaction(async (tx) => {
    const pending = await tx.get(
      db
        .collection('appointments')
        .where('clientId', '==', uid)
        .where('status', '==', 'awaiting_payment'),
    );
    const slotSnaps = await Promise.all(slotRefs.map((ref) => tx.get(ref)));
    const previousSlots = await Promise.all(pending.docs.map((d) => readSlots(tx, db, d.data())));

    const releasing = new Set(pending.docs.map((d) => d.id));
    slotSnaps.forEach((snap, i) => {
      const slot = toSlot(snap.data());
      if (slot && isSlotTaken(slot, now, releasing)) {
        throw new BookingError(
          'slot-taken',
          i === 0
            ? 'Ese horario acaba de ser tomado. Elige otro.'
            : 'La hora siguiente acaba de ser tomada. Elige otro horario para 2 personas.',
        );
      }
    });

    pending.docs.forEach((d, i) =>
      writeExpiry(tx, db, { id: d.id, data: d.data() }, previousSlots[i], newPaths),
    );
    if (coupon) {
      tx.update(db.doc(`coupons/${coupon.code}`), { usedCount: FieldValue.increment(1) });
    }
    tx.create(appointmentRef, {
      code: waived ? bookingCode() : null,
      clientId: uid,
      clientName: String(userSnap.get('displayName') ?? ''),
      clientPhone: String(userSnap.get('phone') ?? ''),
      barberId: request.barberId,
      barberName: barber.name,
      serviceId: request.serviceId,
      serviceName: service.name,
      date: request.date,
      startTime: request.startTime,
      price,
      ...(basePrice !== price ? { basePrice } : {}),
      durationMinutes: offering.durationMinutes,
      ...(coupon ? { coupon, couponUseCounted: true } : {}),
      ...(extraSlots.length > 0 ? { extraSlots } : {}),
      depositAmount: amount,
      depositStatus: waived ? 'waived' : 'pending',
      status: waived ? 'confirmed' : 'awaiting_payment',
      paymentDeadline: waived ? null : Timestamp.fromDate(deadline),
      payment: null,
      source: 'app',
      firstVisit,
      ...(waived ? { confirmedAt: FieldValue.serverTimestamp() } : {}),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    slotRefs.forEach((ref, i) =>
      tx.set(ref, {
        barberId: request.barberId,
        date: request.date,
        startTime: times[i],
        status: waived ? 'booked' : 'held',
        heldUntil: waived ? null : Timestamp.fromDate(deadline),
        appointmentId: appointmentRef.id,
      }),
    );
  });

  if (waived) {
    return {
      appointmentId: appointmentRef.id,
      amount: 0,
      qrPayload: '',
      deadline: deadline.toISOString(),
    };
  }

  try {
    const provider = providerForMode(parseQrVerificationMode(shopSnap.get('qrVerificationMode')));
    const order = await provider.createOrder({
      appointmentId: appointmentRef.id,
      amount,
      expiresAt: deadline,
      description: `Adelanto ${service.name} · ${barber.name} · ${request.date} ${request.startTime}`,
    });
    const payment = {
      orderId: order.orderId,
      provider: provider.name,
      qrPayload: order.qrPayload,
      // Imagen del QR que entrega el banco (integracion-api-banco-economico-qr D2).
      ...(order.qrImage ? { qrImage: order.qrImage } : {}),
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
    const slots = await readSlots(tx, db, data);
    writeExpiry(tx, db, { id: appointmentId, data }, slots);
    return true;
  });
}

/** Expira las citas pendientes cuyo plazo venció. Devuelve los ids de las que expiró. */
export async function expireOverdue(db: Firestore, now = new Date()): Promise<string[]> {
  const overdue = await db
    .collection('appointments')
    .where('status', '==', 'awaiting_payment')
    .where('paymentDeadline', '<', Timestamp.fromDate(now))
    .limit(200)
    .get();
  const results = await Promise.all(overdue.docs.map((d) => expireAppointment(db, d.id)));
  return overdue.docs.filter((_, i) => results[i]).map((d) => d.id);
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
    const slots = appointment ? await readSlots(tx, db, appointment) : [];
    const slotRefs = slots.map((slot) => slot.ref);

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

    if (outcome === 'confirm' && appointment) {
      tx.update(paymentRef, { status: 'paid', paidAt: FieldValue.serverTimestamp() });
      tx.update(appointmentRef, {
        status: 'confirmed',
        depositStatus: 'paid',
        code: bookingCode(),
        confirmedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });
      const times = slotTimes(appointment);
      slotRefs.forEach((ref, i) =>
        tx.set(ref, {
          barberId: String(appointment.barberId),
          date: String(appointment.date),
          startTime: times[i],
          status: 'booked',
          heldUntil: null,
          appointmentId: appointmentRef.id,
        }),
      );
    } else if (outcome === 'late') {
      // Pago tardío (flujo-qr D4): el turno no se confirma y el adelanto queda por devolver.
      if (appointment && (appointment.status as AppointmentStatus) === 'awaiting_payment') {
        writeExpiry(tx, db, { id: appointmentRef.id, data: appointment }, slots);
      }
      tx.set(paymentRef, { status: 'late', paidAt: FieldValue.serverTimestamp() }, { merge: true });
      if (appointment && lateRefundsDeposit(appointment.depositStatus)) {
        tx.update(appointmentRef, {
          depositStatus: 'refund_pending',
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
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
