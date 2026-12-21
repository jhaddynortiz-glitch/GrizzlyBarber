/**
 * CRUD de cupones desde el panel admin (`/admin/negocio?tab=cupones`, AD2, AD4, AD10).
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';
import { logAdminAction } from './log.js';

const CODE_RE = /^[A-Z0-9-]{4,20}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_RE = /^(09|1[0-9]|20):00$/;
const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

export const saveAdminCouponSchema = z
  .object({
    code: z
      .string()
      .transform((v) => v.trim().toUpperCase())
      .refine(
        (v) => CODE_RE.test(v),
        'El código debe tener entre 4 y 20 caracteres (A-Z, 0-9 o -).',
      ),
    type: z.enum(['discount', 'upgrade', 'pair']).default('discount'),
    label: z
      .string()
      .transform(cleanText)
      .refine(
        (v) => v.length >= 3 && v.length <= 120,
        'El texto visible debe tener entre 3 y 120 caracteres.',
      ),
    discountBs: z.number().finite().positive().max(2000).optional(),
    perk: z.string().transform(cleanText).optional(),
    price: z.number().finite().positive().max(2000).optional(),
    serviceIds: z.array(z.string().trim().min(1)).default([]),
    barberIds: z.array(z.string().trim().min(1)).default([]),
    validDays: z.array(z.number().int().min(0).max(6)).max(7).default([]),
    validHours: z.array(z.string().regex(HOUR_RE, 'Horario inválido.')).max(12).default([]),
    maxUses: z.number().int().min(1).max(100_000).nullable().default(null),
    maxUsesPerClient: z.number().int().min(1).max(100).default(1),
    validFrom: z.string().regex(DATE_RE, 'Fecha de inicio inválida.'),
    validUntil: z.string().regex(DATE_RE, 'Fecha de fin inválida.'),
    active: z.boolean().default(true),
  })
  .refine((d) => d.validFrom <= d.validUntil, 'La fecha de inicio no puede ser mayor a la de fin.')
  .refine(
    (d) =>
      (d.type === 'discount' && typeof d.discountBs === 'number' && d.discountBs > 0) ||
      (d.type === 'upgrade' && typeof d.perk === 'string' && d.perk.length >= 2) ||
      (d.type === 'pair' && typeof d.price === 'number' && d.price > 0),
    'Completa el valor del beneficio del cupón.',
  );

export type SaveAdminCouponInput = z.infer<typeof saveAdminCouponSchema>;

export function parseSaveAdminCoupon(data: unknown): SaveAdminCouponInput | string {
  const parsed = saveAdminCouponSchema.safeParse(data);
  if (!parsed.success) {
    return parsed.error.issues[0]?.message ?? 'Datos del cupón inválidos.';
  }
  return parsed.data;
}

export async function listAdminCoupons(db: Firestore) {
  const snap = await db.collection('coupons').get();
  return snap.docs
    .map((doc) => {
      const d = doc.data();
      return {
        code: doc.id,
        type: (d.type as 'discount' | 'upgrade' | 'pair') ?? 'discount',
        label: String(d.label ?? ''),
        ...(typeof d.discountBs === 'number' ? { discountBs: d.discountBs } : {}),
        ...(typeof d.perk === 'string' ? { perk: d.perk } : {}),
        ...(typeof d.price === 'number' ? { price: d.price } : {}),
        serviceIds: Array.isArray(d.serviceIds) ? (d.serviceIds as string[]) : [],
        barberIds: Array.isArray(d.barberIds) ? (d.barberIds as string[]) : [],
        validDays: Array.isArray(d.validDays) ? (d.validDays as number[]) : [],
        validHours: Array.isArray(d.validHours) ? (d.validHours as string[]) : [],
        maxUses: typeof d.maxUses === 'number' ? d.maxUses : null,
        maxUsesPerClient: typeof d.maxUsesPerClient === 'number' ? d.maxUsesPerClient : 1,
        usedCount: typeof d.usedCount === 'number' ? d.usedCount : 0,
        validFrom: String(d.validFrom ?? ''),
        validUntil: String(d.validUntil ?? ''),
        active: d.active === true,
      };
    })
    .sort(
      (a, b) => Number(b.active) - Number(a.active) || b.validUntil.localeCompare(a.validUntil),
    );
}

export async function saveAdminCoupon(db: Firestore, adminId: string, input: SaveAdminCouponInput) {
  const ref = db.doc(`coupons/${input.code}`);
  await db.runTransaction(async (tx) => {
    const existing = await tx.get(ref);
    const usedCount =
      existing.exists && typeof existing.get('usedCount') === 'number'
        ? Number(existing.get('usedCount'))
        : 0;
    tx.set(
      ref,
      {
        type: input.type,
        label: input.label,
        discountBs: input.type === 'discount' ? input.discountBs : FieldValue.delete(),
        perk: input.type === 'upgrade' ? input.perk : FieldValue.delete(),
        price: input.type === 'pair' ? input.price : FieldValue.delete(),
        serviceIds: Array.from(new Set(input.serviceIds)),
        barberIds: Array.from(new Set(input.barberIds)),
        validDays: Array.from(new Set(input.validDays)).sort((a, b) => a - b),
        validHours: Array.from(new Set(input.validHours)).sort(),
        maxUses: input.maxUses,
        maxUsesPerClient: input.maxUsesPerClient,
        usedCount,
        validFrom: input.validFrom,
        validUntil: input.validUntil,
        active: input.active,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    await logAdminAction(
      db,
      {
        adminId,
        action: existing.exists ? 'update-coupon' : 'create-coupon',
        target: `coupons/${input.code}`,
        details: { type: input.type, active: input.active },
      },
      tx,
    );
  });
  return { code: input.code };
}

export async function toggleAdminCoupon(
  db: Firestore,
  adminId: string,
  rawCode: unknown,
  active: unknown,
) {
  if (typeof rawCode !== 'string' || typeof active !== 'boolean') {
    throw new BookingError('invalid', 'Parámetros de cupón inválidos.');
  }
  const code = rawCode.trim().toUpperCase();
  if (!CODE_RE.test(code)) throw new BookingError('invalid', 'Código de cupón inválido.');

  const ref = db.doc(`coupons/${code}`);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new BookingError('not-found', 'Ese cupón no existe.');
    tx.update(ref, { active, updatedAt: FieldValue.serverTimestamp() });
    await logAdminAction(
      db,
      {
        adminId,
        action: 'toggle-coupon',
        target: `coupons/${code}`,
        details: { active },
      },
      tx,
    );
  });
  return { code, active };
}
