/**
 * Cupones (cupones-y-promociones D1–D3): validación pura y lectura en Firestore.
 * Los cupones los carga el responsable con el seed; la app no los lee directamente.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { normalizeCouponCode } from './rules.js';
import { BookingError } from './store.js';
import { laPazDateKey } from './time.js';

export type CouponType = 'upgrade' | 'pair';

export interface CouponData {
  type: CouponType;
  label: string;
  serviceIds: string[];
  validFrom: string;
  validUntil: string;
  active: boolean;
  /** Upgrade: la mejora gratis ("Lavado con masaje"). */
  perk?: string;
  /** Pair: precio total para 2 personas. */
  price?: number;
}

/** Lo que se guarda en la cita y se muestra al cliente. */
export interface AppliedCoupon {
  code: string;
  type: CouponType;
  label: string;
  perk?: string;
  price?: number;
}

/** Estados en los que una cita "gasta" el cupón (D2). */
export const COUPON_USING_STATUSES = [
  'awaiting_payment',
  'payment_review',
  'confirmed',
  'completed',
];

/** Mensaje de error, o el cupón aplicado (D2). */
export function validateCoupon(
  code: string,
  coupon: Partial<CouponData> | null,
  context: { serviceId: string; today: string; usedBefore: boolean },
): AppliedCoupon | { error: string } {
  if (!coupon || coupon.active !== true || (coupon.type !== 'upgrade' && coupon.type !== 'pair')) {
    return { error: 'Ese cupón no existe.' };
  }
  if (coupon.validFrom && context.today < coupon.validFrom) {
    return { error: 'Ese cupón aún no está vigente.' };
  }
  if (coupon.validUntil && context.today > coupon.validUntil) {
    return { error: 'Ese cupón venció.' };
  }
  if (!(coupon.serviceIds ?? []).includes(context.serviceId)) {
    return { error: 'Ese cupón no vale para este servicio.' };
  }
  if (context.usedBefore) return { error: 'Ya usaste este cupón.' };
  if (coupon.type === 'upgrade') {
    if (!coupon.perk) return { error: 'Ese cupón no existe.' };
    return { code, type: 'upgrade', label: coupon.label ?? coupon.perk, perk: coupon.perk };
  }
  const price = Number(coupon.price);
  if (!Number.isFinite(price) || price <= 0) return { error: 'Ese cupón no existe.' };
  return { code, type: 'pair', label: coupon.label ?? `2 personas por ${price} Bs`, price };
}

/** El cliente ya tiene otra cita activa o completada con ese cupón. */
export async function couponUsedBy(db: Firestore, uid: string, code: string): Promise<boolean> {
  const snap = await db
    .collection('appointments')
    .where('clientId', '==', uid)
    .where('coupon.code', '==', code)
    .get();
  return snap.docs.some((d) => COUPON_USING_STATUSES.includes(String(d.get('status'))));
}

/** Lee y valida un cupón para un cliente; lanza `BookingError` si no aplica. */
export async function resolveCoupon(
  db: Firestore,
  uid: string,
  rawCode: string,
  serviceId: string,
  now = new Date(),
): Promise<AppliedCoupon> {
  const code = normalizeCouponCode(rawCode);
  if (!code) throw new BookingError('invalid', 'Ese cupón no existe.');
  const [snap, usedBefore] = await Promise.all([
    db.doc(`coupons/${code}`).get(),
    couponUsedBy(db, uid, code),
  ]);
  const result = validateCoupon(code, (snap.data() as Partial<CouponData>) ?? null, {
    serviceId,
    today: laPazDateKey(now),
    usedBefore,
  });
  if ('error' in result) throw new BookingError('invalid', result.error);
  return result;
}
