/**
 * Gestión del catálogo base de servicios desde el panel de administración (AD2, AD4, S3).
 * Diseño: openspec/changes/catalogo-base/design.md D1.
 */
import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type UpdateData,
} from 'firebase-admin/firestore';
import { z } from 'zod';
import { logAdminAction } from '../admin/log.js';
import { BookingError } from '../booking/store.js';
import { MAX_PRICE } from './offering.js';
import { MAX_SERVICE_DURATION, MIN_SERVICE_DURATION, nameKey, slugOf } from './service.js';

export const SERVICE_CATEGORIES = ['combo', 'hair', 'beard', 'spa'] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

const SERVICE_ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

const isValidImageUrl = (value: string) =>
  value === '' || value.startsWith('https://') || value.startsWith('/images/services/');

export const saveCatalogServiceSchema = z.object({
  serviceId: z
    .string()
    .trim()
    .regex(SERVICE_ID_RE, 'Identificador de servicio inválido.')
    .optional(),
  name: z
    .string()
    .transform(cleanText)
    .refine(
      (v) => v.length >= 3 && v.length <= 40 && Boolean(nameKey(v)),
      'El nombre debe tener entre 3 y 40 caracteres.',
    ),
  category: z.enum(SERVICE_CATEGORIES),
  description: z
    .string()
    .transform(cleanText)
    .refine(
      (v) => v.length >= 5 && v.length <= 120,
      'La descripción debe tener entre 5 y 120 caracteres.',
    ),
  basePrice: z
    .number()
    .finite()
    .gt(0, 'El precio base debe ser mayor a 0.')
    .max(MAX_PRICE, `El precio base no puede superar Bs ${MAX_PRICE}.`)
    .transform((v) => Math.round(v * 100) / 100),
  baseDuration: z
    .number()
    .int()
    .min(MIN_SERVICE_DURATION, `La duración mínima es ${MIN_SERVICE_DURATION} min.`)
    .max(MAX_SERVICE_DURATION, `La duración máxima es ${MAX_SERVICE_DURATION} min.`),
  includes: z
    .array(z.string().transform(cleanText))
    .max(12, 'Puedes añadir hasta 12 ítems incluidos.')
    .optional()
    .transform((items) => {
      if (!items) return [] as string[];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of items) {
        if (!item) continue;
        const key = item.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    })
    .refine(
      (items) => items.every((item) => item.length >= 3 && item.length <= 80),
      'Cada ítem incluido debe tener entre 3 y 80 caracteres.',
    ),
  featured: z.boolean(),
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine(isValidImageUrl, 'La URL de la foto debe usar HTTPS o ser una ruta de catálogo válida.')
    .optional(),
});

export type SaveCatalogServiceInput = z.infer<typeof saveCatalogServiceSchema>;

export const toggleCatalogServiceSchema = z.object({
  serviceId: z.string().trim().regex(SERVICE_ID_RE, 'Identificador de servicio inválido.'),
  active: z.boolean(),
});

export type ToggleCatalogServiceInput = z.infer<typeof toggleCatalogServiceSchema>;

export function parseSaveCatalogService(data: unknown): SaveCatalogServiceInput {
  const parsed = saveCatalogServiceSchema.safeParse(data);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Revisa los datos del servicio.';
    throw new BookingError('invalid', message);
  }
  return parsed.data;
}

export function parseToggleCatalogService(data: unknown): ToggleCatalogServiceInput {
  const parsed = toggleCatalogServiceSchema.safeParse(data);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Revisa los datos del servicio.';
    throw new BookingError('invalid', message);
  }
  return parsed.data;
}

/**
 * Crea o actualiza un servicio del catálogo base en `services/{id}` y registra en `adminLog`
 * dentro de la misma transacción. No modifica citas ya creadas ni precios propios de barberos.
 */
export async function saveCatalogService(
  db: Firestore,
  adminId: string,
  input: SaveCatalogServiceInput,
): Promise<{ serviceId: string; created: boolean }> {
  const servicesCol = db.collection('services');
  const wantedKey = nameKey(input.name);
  let targetId = '';
  let created = false;

  await db.runTransaction(async (tx) => {
    const servicesSnap = await tx.get(servicesCol);
    const existing = input.serviceId
      ? servicesSnap.docs.find((doc) => doc.id === input.serviceId)
      : undefined;

    if (input.serviceId && !existing) {
      throw new BookingError('not-found', 'Ese servicio no existe en el catálogo.');
    }

    const existingIds = new Set<string>();
    let maxOrder = 0;

    for (const doc of servicesSnap.docs) {
      existingIds.add(doc.id);
      if (doc.id !== input.serviceId) {
        const rawName: unknown = doc.get('name');
        if (typeof rawName === 'string' && nameKey(rawName) === wantedKey) {
          throw new BookingError('invalid', 'Ya existe un servicio con ese nombre.');
        }
      }
      const rawOrder: unknown = doc.get('order');
      if (typeof rawOrder === 'number' && Number.isFinite(rawOrder) && rawOrder > maxOrder) {
        maxOrder = rawOrder;
      }
    }

    const baseFields = {
      name: input.name,
      category: input.category,
      description: input.description,
      basePrice: input.basePrice,
      baseDuration: input.baseDuration,
      includes: input.includes,
      featured: input.featured,
    };

    if (existing) {
      targetId = existing.id;
      created = false;
      const updatePayload: UpdateData<DocumentData> = { ...baseFields };
      if (input.imageUrl === '') updatePayload.imageUrl = FieldValue.delete();
      else if (typeof input.imageUrl === 'string') updatePayload.imageUrl = input.imageUrl;

      tx.update(db.doc(`services/${targetId}`), updatePayload);
    } else {
      const baseSlug = slugOf(input.name);
      let candidate = baseSlug;
      let suffix = 2;
      while (existingIds.has(candidate)) {
        candidate = `${baseSlug}-${suffix++}`;
      }
      targetId = candidate;
      created = true;

      const createPayload: Record<string, unknown> = {
        ...baseFields,
        order: maxOrder + 1,
        active: true,
      };
      if (typeof input.imageUrl === 'string' && input.imageUrl.length > 0) {
        createPayload.imageUrl = input.imageUrl;
      }
      tx.set(db.doc(`services/${targetId}`), createPayload);
    }

    await logAdminAction(
      db,
      {
        adminId,
        action: created ? 'create-service' : 'update-service',
        target: `services/${targetId}`,
        details: {
          name: input.name,
          category: input.category,
          basePrice: input.basePrice,
          baseDuration: input.baseDuration,
          featured: input.featured,
          includesCount: input.includes.length,
        },
      },
      tx,
    );
  });

  return { serviceId: targetId, created };
}

/**
 * Activa o desactiva un servicio base en `services/{id}` (S3: no afecta citas existentes)
 * y registra el cambio en `adminLog` dentro de la misma transacción.
 */
export async function toggleCatalogService(
  db: Firestore,
  adminId: string,
  input: ToggleCatalogServiceInput,
): Promise<{ serviceId: string; active: boolean }> {
  await db.runTransaction(async (tx) => {
    const ref = db.doc(`services/${input.serviceId}`);
    const snap = await tx.get(ref);
    if (!snap.exists) {
      throw new BookingError('not-found', 'Ese servicio no existe en el catálogo.');
    }
    tx.update(ref, { active: input.active });
    await logAdminAction(
      db,
      {
        adminId,
        action: 'toggle-service',
        target: `services/${input.serviceId}`,
        details: { active: input.active, name: snap.get('name') ?? input.serviceId },
      },
      tx,
    );
  });

  return { serviceId: input.serviceId, active: input.active };
}
