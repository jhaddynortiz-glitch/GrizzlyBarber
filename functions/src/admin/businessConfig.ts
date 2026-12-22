/**
 * Configuración del negocio desde el panel admin (`business_config/shop` y `business_config/loyalty`).
 * Reglas: AD2, AD4, AD8, U1, U3, S3.
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';
import { autoProviderName } from '../payments/provider.js';
import { logAdminAction } from './log.js';

export const ALLOWED_BOOKING_DAYS = [5, 7, 10, 14, 30] as const;

const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

const workHoursSchema = z
  .object({
    start: z.number().int().min(0).max(23),
    end: z.number().int().min(1).max(24),
  })
  .refine((h) => h.start < h.end, 'La hora de apertura debe ser menor a la de cierre.');

const openingHoursSchema = z
  .record(z.string(), workHoursSchema.nullable())
  .nullable()
  .refine(
    (hours) => !hours || Object.keys(hours).every((k) => /^[0-6]$/.test(k)),
    'Los días del horario deben estar entre 0 y 6.',
  );

const paymentAccountSchema = z.object({
  bank: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 60, 'Banco inválido.'),
  holder: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 80, 'Titular inválido.'),
  accountNumber: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 3 && v.length <= 40, 'Número de cuenta inválido.'),
  concept: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length <= 80, 'El concepto no puede superar 80 caracteres.'),
  validUntil: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length <= 40, 'La vigencia no puede superar 40 caracteres.'),
  qrImageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (v) => v === '' || v.startsWith('https://') || v.startsWith('/'),
      'La URL del QR debe ser HTTPS o una ruta válida.',
    ),
});

export const updateBusinessConfigSchema = z.object({
  shop: z.object({
    name: z
      .string()
      .transform(cleanText)
      .refine((v) => v.length >= 2 && v.length <= 60, 'Nombre inválido.'),
    address: z
      .string()
      .transform(cleanText)
      .refine((v) => v.length >= 3 && v.length <= 120, 'Dirección inválida.'),
    city: z
      .string()
      .transform(cleanText)
      .refine((v) => v.length >= 2 && v.length <= 60, 'Ciudad inválida.'),
    barberSharePercent: z
      .number()
      .int('El reparto del barbero debe ser un número entero.')
      .min(1, 'El reparto del barbero debe ser al menos 1 %.')
      .max(100, 'El reparto del barbero no puede superar 100 %.'),
    depositAmount: z
      .number()
      .finite()
      .gt(0, 'El adelanto debe ser mayor a Bs 0.')
      .max(10_000, 'El adelanto es demasiado alto.')
      .transform((v) => Math.round(v * 100) / 100),
    holdMinutes: z
      .number()
      .int('El tiempo para pagar debe ser un número entero.')
      .min(5, 'El tiempo mínimo para pagar es 5 minutos.')
      .max(60, 'El tiempo máximo para pagar es 60 minutos.'),
    bookingDays: z
      .number()
      .int()
      .refine(
        (v): v is (typeof ALLOWED_BOOKING_DAYS)[number] =>
          (ALLOWED_BOOKING_DAYS as readonly number[]).includes(v),
        'La ventana de reservas debe ser 5, 7, 10, 14 o 30 días.',
      ),
    paymentAccount: paymentAccountSchema,
    /** Flujo de verificación QR (P2c): sin el campo = Manual. */
    qrVerificationMode: z.enum(['manual', 'auto']).default('manual'),
    location: z
      .object({
        lat: z.number().finite().min(-90).max(90),
        lng: z.number().finite().min(-180).max(180),
      })
      .nullable(),
    openingHours: openingHoursSchema,
  }),
  loyalty: z.object({
    cutsRequired: z
      .number()
      .int('Los cortes requeridos deben ser un número entero.')
      .min(1, 'Se requiere al menos 1 corte.')
      .max(20, 'El máximo permitido es 20 cortes.'),
    rewardValidityDays: z
      .number()
      .int('La vigencia del premio debe ser un número entero.')
      .min(1, 'La vigencia mínima es 1 día.')
      .max(365, 'La vigencia máxima es 365 días.'),
  }),
});

export type UpdateBusinessConfigInput = z.infer<typeof updateBusinessConfigSchema>;

export function parseUpdateBusinessConfig(data: unknown): UpdateBusinessConfigInput | string {
  const parsed = updateBusinessConfigSchema.safeParse(data);
  if (!parsed.success) {
    return parsed.error.issues[0]?.message ?? 'Datos de configuración inválidos.';
  }
  return parsed.data;
}

/**
 * Actualiza `business_config/shop` y `business_config/loyalty` de forma atómica
 * y registra el cambio en `adminLog` (AD2, AD4, AD8).
 */
export async function updateBusinessConfig(
  db: Firestore,
  adminId: string,
  input: UpdateBusinessConfigInput,
  autoAvailable = autoProviderName() !== null,
): Promise<UpdateBusinessConfigInput> {
  // El modo Automático necesita un proveedor en el servidor (flujo-qr-manual-y-automatico D3).
  if (input.shop.qrVerificationMode === 'auto' && !autoAvailable) {
    throw new BookingError('precondition', 'El cobro automático todavía no está disponible.');
  }
  const activeServices = await db.collection('services').where('active', '==', true).get();
  const activePrices = activeServices.docs
    .map((doc) => Number(doc.get('basePrice')))
    .filter((p) => Number.isFinite(p) && p > 0);
  if (activePrices.length > 0) {
    const minPrice = Math.min(...activePrices);
    if (input.shop.depositAmount > minPrice) {
      throw new BookingError(
        'invalid',
        `El adelanto (Bs ${input.shop.depositAmount}) no puede superar el precio del servicio activo más económico (Bs ${minPrice}).`,
      );
    }
  }

  await db.runTransaction(async (tx) => {
    tx.set(
      db.doc('business_config/shop'),
      { ...input.shop, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    tx.set(
      db.doc('business_config/loyalty'),
      { ...input.loyalty, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
    await logAdminAction(
      db,
      {
        adminId,
        action: 'update-business-config',
        target: 'business_config/shop',
        details: {
          depositAmount: input.shop.depositAmount,
          holdMinutes: input.shop.holdMinutes,
          bookingDays: input.shop.bookingDays,
          barberSharePercent: input.shop.barberSharePercent,
          qrVerificationMode: input.shop.qrVerificationMode,
          cutsRequired: input.loyalty.cutsRequired,
          rewardValidityDays: input.loyalty.rewardValidityDays,
        },
      },
      tx,
    );
  });

  return input;
}
