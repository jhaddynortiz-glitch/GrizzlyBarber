/**
 * Cupones (cupones-y-promociones D1–D3, cupones-descuento-flujo-guiado AD10).
 * Validación pura y operaciones transaccionales en Firestore.
 */
import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { normalizeCouponCode } from './rules.js';
import { BookingError } from './store.js';
import { laPazDateKey, weekdayOf } from './time.js';

export type CouponType = 'discount' | 'upgrade' | 'pair';

export interface CouponData {
  type: CouponType;
  label: string;
  discountBs?: number;
  perk?: string;
  price?: number;
  serviceIds: string[];
  barberIds?: string[];
  validDays?: number[];
  validHours?: string[];
  maxUses?: number | null;
  maxUsesPerClient?: number;
  usedCount?: number;
  validFrom: string;
  validUntil: string;
  active: boolean;
}

/** Lo que se guarda en la cita y se usa en el flujo guiado del cliente. */
export interface AppliedCoupon {
  code: string;
  type: CouponType;
  label: string;
  discountBs?: number;
  perk?: string;
  price?: number;
  serviceIds?: string[];
  barberIds?: string[];
  validDays?: number[];
  validHours?: string[];
  validFrom?: string;
  validUntil?: string;
}

/** Estados en los que una cita "gasta" el cupón (D2). */
export const COUPON_USING_STATUSES = [
  'awaiting_payment',
  'payment_review',
  'confirmed',
  'completed',
];

export interface CouponValidationContext {
  today: string;
  usedByClient: number;
  serviceId?: string;
  barberId?: string;
  /** Fecha de la cita (`YYYY-MM-DD`); si se omite (check en Paso 1), solo valida que no haya vencido hoy. */
  date?: string;
  startTime?: string;
  /** Compatibilidad con tests anteriores. */
  usedBefore?: boolean;
}

/** Mensaje de error, o el cupón aplicado. */
export function validateCoupon(
  code: string,
  coupon: Partial<CouponData> | null,
  context: CouponValidationContext,
): AppliedCoupon | { error: string } {
  if (
    !coupon ||
    coupon.active !== true ||
    (coupon.type !== 'discount' && coupon.type !== 'upgrade' && coupon.type !== 'pair')
  ) {
    return { error: 'Ese cupón no existe.' };
  }

  const checkDate = context.date ?? context.today;
  if (coupon.validFrom && checkDate < coupon.validFrom && context.date) {
    return { error: 'Ese cupón aún no está vigente para esa fecha.' };
  }
  if (coupon.validFrom && !context.date && context.today < coupon.validFrom) {
    // Si aún no inicia hoy, pero podría aplicar en fechas futuras dentro de la ventana,
    // permitimos si validUntil >= today; si solo se pasa `today` en tests legacy, mantiene mensaje.
    if (!coupon.validUntil || coupon.validUntil < context.today) {
      return { error: 'Ese cupón aún no está vigente.' };
    }
  }
  if (coupon.validUntil && checkDate > coupon.validUntil) {
    return { error: 'Ese cupón venció.' };
  }

  const maxUses = typeof coupon.maxUses === 'number' ? coupon.maxUses : null;
  const usedCount = typeof coupon.usedCount === 'number' ? coupon.usedCount : 0;
  if (maxUses !== null && usedCount >= maxUses) {
    return { error: 'Este cupón alcanzó su límite de usos.' };
  }

  const maxPerClient =
    typeof coupon.maxUsesPerClient === 'number' && coupon.maxUsesPerClient >= 1
      ? coupon.maxUsesPerClient
      : 1;
  const clientUses = context.usedBefore ? Math.max(1, context.usedByClient) : context.usedByClient;
  if (clientUses >= maxPerClient) {
    return { error: 'Ya usaste este cupón.' };
  }

  const serviceIds = coupon.serviceIds ?? [];
  if (context.serviceId && serviceIds.length > 0 && !serviceIds.includes(context.serviceId)) {
    return { error: 'Ese cupón no vale para este servicio.' };
  }

  const barberIds = coupon.barberIds ?? [];
  if (context.barberId && barberIds.length > 0 && !barberIds.includes(context.barberId)) {
    return { error: 'Ese cupón no aplica con este barbero.' };
  }

  const validDays = coupon.validDays ?? [];
  if (context.date && validDays.length > 0 && !validDays.includes(weekdayOf(context.date))) {
    return { error: 'Ese cupón no aplica en ese día.' };
  }

  const validHours = coupon.validHours ?? [];
  if (context.startTime && validHours.length > 0 && !validHours.includes(context.startTime)) {
    return { error: 'Ese cupón no aplica en ese horario.' };
  }

  const restrictions = {
    ...(serviceIds.length > 0 ? { serviceIds } : {}),
    ...(barberIds.length > 0 ? { barberIds } : {}),
    ...(validDays.length > 0 ? { validDays } : {}),
    ...(validHours.length > 0 ? { validHours } : {}),
    ...(coupon.validFrom ? { validFrom: coupon.validFrom } : {}),
    ...(coupon.validUntil ? { validUntil: coupon.validUntil } : {}),
  };

  if (coupon.type === 'discount') {
    const discountBs = Number(coupon.discountBs);
    if (!Number.isFinite(discountBs) || discountBs <= 0) return { error: 'Ese cupón no existe.' };
    return {
      code,
      type: 'discount',
      label: coupon.label ?? `${discountBs} Bs de descuento`,
      discountBs,
      ...restrictions,
    };
  }

  if (coupon.type === 'upgrade') {
    if (!coupon.perk) return { error: 'Ese cupón no existe.' };
    return {
      code,
      type: 'upgrade',
      label: coupon.label ?? coupon.perk,
      perk: coupon.perk,
      ...restrictions,
    };
  }

  const price = Number(coupon.price);
  if (!Number.isFinite(price) || price <= 0) return { error: 'Ese cupón no existe.' };
  return {
    code,
    type: 'pair',
    label: coupon.label ?? `2 personas por ${price} Bs`,
    price,
    ...restrictions,
  };
}

/**
 * Cantidad de citas activas o completadas del cliente con ese cupón. Cuenta en el servidor con
 * `count()`, filtrando el estado en la consulta (mis-citas-paginado-y-cache D6).
 */
export async function couponUsesBy(db: Firestore, uid: string, code: string): Promise<number> {
  const snap = await db
    .collection('appointments')
    .where('clientId', '==', uid)
    .where('coupon.code', '==', code)
    .where('status', 'in', COUPON_USING_STATUSES)
    .count()
    .get();
  return snap.data().count;
}

/**
 * Verifica un cupón en Paso 1 (puede omitir `serviceId` para flujo guiado). Sin `uid` (visitante)
 * no cuenta los usos del cliente: `resolveCoupon` los cuenta al crear la cita (login-antes-de-pagar D5).
 */
export async function checkCouponForClient(
  db: Firestore,
  uid: string | null,
  rawCode: string,
  serviceId?: string,
  now = new Date(),
): Promise<AppliedCoupon> {
  const code = normalizeCouponCode(rawCode);
  if (!code) throw new BookingError('invalid', 'Ese cupón no existe.');
  const [snap, usedByClient] = await Promise.all([
    db.doc(`coupons/${code}`).get(),
    uid ? couponUsesBy(db, uid, code) : Promise.resolve(0),
  ]);
  const result = validateCoupon(code, (snap.data() as Partial<CouponData>) ?? null, {
    today: laPazDateKey(now),
    usedByClient,
    ...(serviceId ? { serviceId } : {}),
  });
  if ('error' in result) throw new BookingError('invalid', result.error);
  return result;
}

/** Lee y valida un cupón completo contra servicio, barbero, fecha y hora (para `createBooking`). */
export async function resolveCoupon(
  db: Firestore,
  uid: string,
  rawCode: string,
  context: { serviceId: string; barberId: string; date: string; startTime: string },
  now = new Date(),
): Promise<AppliedCoupon> {
  const code = normalizeCouponCode(rawCode);
  if (!code) throw new BookingError('invalid', 'Ese cupón no existe.');
  const [snap, usedByClient] = await Promise.all([
    db.doc(`coupons/${code}`).get(),
    couponUsesBy(db, uid, code),
  ]);
  const result = validateCoupon(code, (snap.data() as Partial<CouponData>) ?? null, {
    today: laPazDateKey(now),
    usedByClient,
    ...context,
  });
  if ('error' in result) throw new BookingError('invalid', result.error);
  return result;
}

/** Devuelve 1 uso al cupón de forma idempotente si `couponUseCounted === true`. */
export function releaseCouponUse(
  tx: Transaction,
  db: Firestore,
  appointmentRef: FirebaseFirestore.DocumentReference,
  appointmentData: DocumentData,
): void {
  if (appointmentData.couponUseCounted !== true) return;
  const code = (appointmentData.coupon as { code?: unknown } | null | undefined)?.code;
  if (typeof code === 'string' && code) {
    tx.update(db.doc(`coupons/${code}`), { usedCount: FieldValue.increment(-1) });
  }
  tx.update(appointmentRef, { couponUseCounted: false });
}
