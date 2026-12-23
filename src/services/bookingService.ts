/**
 * Reserva y pago desde el frontend: llama a las Cloud Functions y escucha la propia cita.
 * Diseño: openspec/changes/pago-qr/design.md D8. El monto nunca sale del cliente.
 */
import { FirebaseError } from 'firebase/app';
import { doc, onSnapshot, Timestamp, type DocumentData } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { db } from '@/config/firestore';
import { functions } from '@/config/functions';
import type {
  AppliedCoupon,
  Appointment,
  AppointmentPayment,
  AppointmentRating,
  AppointmentStatus,
  Cancellation,
  DepositStatus,
  PaymentReport,
} from '@/types';

export interface BookingSelection {
  serviceId: string;
  barberId: string;
  date: string;
  startTime: string;
  /** Cupón aplicado en el paso 3 (cupones-y-promociones D4). */
  couponCode?: string;
}

export interface CreatedBooking {
  appointmentId: string;
  amount: number;
  qrPayload: string;
  deadline: string;
}

export type BookingErrorKind = 'slot-taken' | 'invalid' | 'unavailable';

export class BookingRequestError extends Error {
  constructor(
    readonly kind: BookingErrorKind,
    message: string,
  ) {
    super(message);
  }
}

/** Traduce el error de la llamable a un caso que la pantalla sabe manejar. */
export function toBookingError(error: unknown): BookingRequestError {
  if (error instanceof FirebaseError) {
    if (error.code === 'functions/already-exists') {
      return new BookingRequestError('slot-taken', 'Ese horario acaba de ser tomado. Elige otro.');
    }
    if (
      error.code === 'functions/invalid-argument' ||
      error.code === 'functions/permission-denied' ||
      error.code === 'functions/failed-precondition'
    ) {
      return new BookingRequestError('invalid', error.message);
    }
  }
  return new BookingRequestError(
    'unavailable',
    'No pudimos reservar tu horario. Intenta de nuevo.',
  );
}

export async function createBooking(selection: BookingSelection): Promise<CreatedBooking> {
  try {
    const call = httpsCallable<BookingSelection, CreatedBooking>(functions, 'createBooking');
    return (await call(selection)).data;
  } catch (error) {
    throw toBookingError(error);
  }
}

/** Valida un cupón en el paso 1 (con o sin servicio), sin reservar nada. */
export async function checkCoupon(code: string, serviceId?: string): Promise<AppliedCoupon> {
  try {
    const call = httpsCallable<{ code: string; serviceId?: string }, AppliedCoupon>(
      functions,
      'checkCoupon',
    );
    return (await call(serviceId ? { code, serviceId } : { code })).data;
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      [
        'functions/invalid-argument',
        'functions/unauthenticated',
        'functions/permission-denied',
      ].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos revisar el cupón. Intenta de nuevo.');
  }
}

const toDate = (value: unknown): Date | null =>
  value instanceof Timestamp ? value.toDate() : null;
const str = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown) => (typeof value === 'number' ? value : 0);

/** Cupón guardado en la cita (cupones-y-promociones D1, cupones-descuento-flujo-guiado). */
export function toCoupon(value: unknown): AppliedCoupon | null {
  if (typeof value !== 'object' || value === null) return null;
  const c = value as Record<string, unknown>;
  if (
    (c.type !== 'discount' && c.type !== 'upgrade' && c.type !== 'pair') ||
    typeof c.code !== 'string'
  ) {
    return null;
  }
  return {
    code: c.code,
    type: c.type,
    label: str(c.label),
    ...(typeof c.discountBs === 'number' ? { discountBs: c.discountBs } : {}),
    ...(typeof c.perk === 'string' && c.perk ? { perk: c.perk } : {}),
    ...(typeof c.price === 'number' ? { price: c.price } : {}),
    ...(Array.isArray(c.serviceIds) ? { serviceIds: c.serviceIds as string[] } : {}),
    ...(Array.isArray(c.barberIds) ? { barberIds: c.barberIds as string[] } : {}),
    ...(Array.isArray(c.validDays) ? { validDays: c.validDays as number[] } : {}),
    ...(Array.isArray(c.validHours) ? { validHours: c.validHours as string[] } : {}),
    ...(typeof c.validFrom === 'string' ? { validFrom: c.validFrom } : {}),
    ...(typeof c.validUntil === 'string' ? { validUntil: c.validUntil } : {}),
  };
}

function toPaymentReport(value: unknown): PaymentReport | null {
  if (typeof value !== 'object' || value === null) return null;
  const r = value as Record<string, unknown>;
  return {
    reference: str(r.reference),
    receiptPath: typeof r.receiptPath === 'string' && r.receiptPath ? r.receiptPath : null,
    reportedAt: toDate(r.reportedAt),
  };
}

function toPayment(value: unknown): AppointmentPayment | null {
  if (typeof value !== 'object' || value === null) return null;
  const p = value as Record<string, unknown>;
  const deadline = toDate(p.deadline);
  if (!deadline) return null;
  return {
    orderId: str(p.orderId),
    provider: str(p.provider),
    qrPayload: str(p.qrPayload),
    qrImage:
      typeof p.qrImage === 'string' && p.qrImage.startsWith('data:image/png;base64,')
        ? p.qrImage
        : null,
    amount: num(p.amount),
    deadline,
  };
}

function toCancellation(value: unknown): Cancellation | null {
  if (typeof value !== 'object' || value === null) return null;
  const c = value as Record<string, unknown>;
  return {
    reason: str(c.reason),
    hoursBefore: num(c.hoursBefore),
    cancelledAt: toDate(c.cancelledAt),
    by: c.by === 'barber' ? 'barber' : 'client',
    released: c.released === true,
  };
}

function toRating(value: unknown): AppointmentRating | null {
  if (typeof value !== 'object' || value === null) return null;
  const r = value as Record<string, unknown>;
  const stars = num(r.stars);
  if (stars < 1) return null;
  const highlights = Array.isArray(r.highlights)
    ? r.highlights.filter((h): h is string => typeof h === 'string')
    : [];
  return { stars, highlights, comment: str(r.comment) };
}

export function toAppointment(id: string, data: DocumentData): Appointment {
  return {
    id,
    code: typeof data.code === 'string' ? data.code : null,
    clientId: str(data.clientId),
    clientName: str(data.clientName),
    clientPhone: str(data.clientPhone),
    barberId: str(data.barberId),
    barberName: str(data.barberName),
    serviceId: str(data.serviceId),
    serviceName: str(data.serviceName),
    date: str(data.date),
    startTime: str(data.startTime),
    price: num(data.price),
    ...(typeof data.basePrice === 'number' ? { basePrice: data.basePrice } : {}),
    durationMinutes: num(data.durationMinutes),
    depositAmount: num(data.depositAmount),
    depositStatus: data.depositStatus as DepositStatus,
    status: data.status as AppointmentStatus,
    paymentDeadline: toDate(data.paymentDeadline),
    payment: toPayment(data.payment),
    paymentReport: toPaymentReport(data.paymentReport),
    cancellation: toCancellation(data.cancellation),
    source: data.source === 'walk_in' ? 'walk_in' : 'booking',
    firstVisit: data.firstVisit === true,
    slotReleased: data.slotReleased === true,
    coupon: toCoupon(data.coupon),
    extraSlots: Array.isArray(data.extraSlots)
      ? (data.extraSlots as unknown[]).filter((t): t is string => typeof t === 'string')
      : [],
    rating: toRating(data.rating),
    completedAt: toDate(data.completedAt),
    balancePaymentMethod:
      typeof data.balancePaymentMethod === 'string' ? data.balancePaymentMethod : null,
    clientNote:
      typeof data.clientNote === 'string' && data.clientNote.trim() ? data.clientNote : null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

/** Escucha la propia cita. `null` si no existe o no se puede leer. */
export function watchAppointment(
  appointmentId: string,
  onChange: (appointment: Appointment | null) => void,
): () => void {
  return onSnapshot(
    doc(db, 'appointments', appointmentId),
    (snap) => onChange(snap.exists() ? toAppointment(snap.id, snap.data()) : null),
    () => onChange(null),
  );
}

/** Ruta del comprobante de una cita (la validan Storage y `reportPayment`). */
export const receiptPathFor = (uid: string, appointmentId: string) =>
  `receipts/${uid}/${appointmentId}`;

export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;

/**
 * "Ya pagué" (pago-qr-estatico-bnb D3): sube el comprobante opcional y deja la cita
 * "Por verificar".
 */
export async function reportPayment(input: {
  uid: string;
  appointmentId: string;
  reference: string;
  receipt: File | null;
}): Promise<void> {
  let receiptPath: string | null = null;
  if (input.receipt) {
    if (!input.receipt.type.startsWith('image/')) {
      throw new Error('El comprobante debe ser una imagen (foto o captura).');
    }
    if (input.receipt.size > MAX_RECEIPT_BYTES) {
      throw new Error('El comprobante pesa más de 5 MB. Envía una captura más liviana.');
    }
    receiptPath = receiptPathFor(input.uid, input.appointmentId);
    try {
      const [{ ref, uploadBytes }, { storage }] = await Promise.all([
        import('firebase/storage'),
        import('@/config/storage'),
      ]);
      await uploadBytes(ref(storage, receiptPath), input.receipt, {
        contentType: input.receipt.type,
      });
    } catch {
      throw new Error('No pudimos subir el comprobante. Intenta de nuevo o envíalo sin foto.');
    }
  }
  try {
    await httpsCallable(
      functions,
      'reportPayment',
    )({
      appointmentId: input.appointmentId,
      reference: input.reference.trim(),
      receiptPath,
    });
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      [
        'functions/failed-precondition',
        'functions/invalid-argument',
        'functions/not-found',
      ].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos registrar tu pago. Intenta de nuevo.');
  }
}

/** URL para ver un comprobante (Storage valida que sea del cliente o del barbero de la cita). */
export async function receiptUrl(path: string): Promise<string> {
  const [{ ref, getDownloadURL }, { storage }] = await Promise.all([
    import('firebase/storage'),
    import('@/config/storage'),
  ]);
  return getDownloadURL(ref(storage, path));
}

/** Solo proyecto de prueba (proveedor simulado). */
export async function simulatePayment(appointmentId: string): Promise<void> {
  await httpsCallable(functions, 'simulatePayment')({ appointmentId });
}

export async function simulateExpiry(appointmentId: string): Promise<void> {
  await httpsCallable(functions, 'simulateExpiry')({ appointmentId });
}

/**
 * Libera el horario retenido al salir del paso 4 (liberar-horario-al-salir-del-pago D4).
 * Si la cita ya no lo retiene (`failed-precondition`), no hay nada que liberar: no es un error.
 */
export async function releaseHold(appointmentId: string): Promise<void> {
  try {
    await httpsCallable(functions, 'releaseHold')({ appointmentId });
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'functions/failed-precondition') return;
    throw error;
  }
}

export interface CancelResult {
  depositStatus: 'refund_pending' | 'forfeited';
  hoursBefore: number;
}

/** Cancela una cita propia (cancelar-cita D2). Errores con el mensaje del servidor. */
export async function cancelAppointment(
  appointmentId: string,
  reason: string,
): Promise<CancelResult> {
  try {
    const call = httpsCallable<{ appointmentId: string; reason: string }, CancelResult>(
      functions,
      'cancelAppointment',
    );
    return (await call({ appointmentId, reason })).data;
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      [
        'functions/failed-precondition',
        'functions/invalid-argument',
        'functions/permission-denied',
        'functions/not-found',
      ].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos cancelar la cita. Intenta de nuevo.');
  }
}

/** Valora una cita completada (mis-citas-completadas D2). */
export async function rateAppointment(
  appointmentId: string,
  rating: AppointmentRating,
): Promise<void> {
  try {
    await httpsCallable(functions, 'rateAppointment')({ appointmentId, ...rating });
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      [
        'functions/failed-precondition',
        'functions/invalid-argument',
        'functions/permission-denied',
      ].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos guardar tu valoración. Intenta de nuevo.');
  }
}
