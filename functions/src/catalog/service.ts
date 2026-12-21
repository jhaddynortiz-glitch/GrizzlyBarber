/**
 * Creación de un servicio nuevo en el catálogo base por parte de un barbero (producto §6.2 S4).
 * Diseño: openspec/changes/agregar-servicio-habilitado/design.md D1.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { BookingError } from '../booking/store.js';
import { MAX_PRICE } from './offering.js';

export const MIN_SERVICE_DURATION = 30;
export const MAX_SERVICE_DURATION = 360;

export interface CreateServiceInput {
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  imageUrl?: string;
}

const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

/** Clave normalizada para detectar nombres duplicados (sin mayúsculas, tildes ni espacios/signos). */
export function nameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Identificador legible kebab-case a partir del nombre del servicio. */
export function slugOf(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'servicio';
}

export function parseService(data: unknown): CreateServiceInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { name, description, price, durationMinutes, imageUrl } = data as Record<string, unknown>;
  if (typeof name !== 'string' || typeof description !== 'string') return null;
  const cleanName = cleanText(name);
  const cleanDesc = cleanText(description);
  if (cleanName.length < 3 || cleanName.length > 40 || !nameKey(cleanName)) return null;
  if (cleanDesc.length < 5 || cleanDesc.length > 120) return null;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > MAX_PRICE) {
    return null;
  }
  if (
    typeof durationMinutes !== 'number' ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < MIN_SERVICE_DURATION ||
    durationMinutes > MAX_SERVICE_DURATION
  ) {
    return null;
  }
  let cleanImageUrl: string | undefined;
  if (imageUrl !== undefined && imageUrl !== null && imageUrl !== '') {
    if (typeof imageUrl !== 'string') return null;
    const trimmed = imageUrl.trim();
    if (trimmed.length > 2048 || !trimmed.startsWith('https://')) return null;
    cleanImageUrl = trimmed;
  }
  return {
    name: cleanName,
    description: cleanDesc,
    price: Math.round(price * 100) / 100,
    durationMinutes,
    ...(cleanImageUrl ? { imageUrl: cleanImageUrl } : {}),
  };
}

/**
 * Crea el servicio en `services/{id}` y lo deja activo en `barbers/{barberId}.offerings`
 * dentro de la misma transacción.
 */
export async function createService(
  db: Firestore,
  barberId: string,
  input: CreateServiceInput,
): Promise<{
  serviceId: string;
  offering: { price: number; durationMinutes: number; active: boolean };
}> {
  const barbersCol = db.collection('barbers');
  const servicesCol = db.collection('services');
  const wantedKey = nameKey(input.name);
  let createdId = '';
  const offering = {
    price: input.price,
    durationMinutes: input.durationMinutes,
    active: true,
  };
  const inactiveOffering = {
    price: input.price,
    durationMinutes: input.durationMinutes,
    active: false,
  };

  await db.runTransaction(async (tx) => {
    const [barbersSnap, servicesSnap] = await Promise.all([
      tx.get(barbersCol),
      tx.get(servicesCol),
    ]);
    const creator = barbersSnap.docs.find((d) => d.id === barberId);
    if (!creator) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');

    const existingIds = new Set<string>();
    let maxOrder = 0;
    for (const doc of servicesSnap.docs) {
      existingIds.add(doc.id);
      const rawName: unknown = doc.get('name');
      if (typeof rawName === 'string' && nameKey(rawName) === wantedKey) {
        throw new BookingError('invalid', 'Ya existe un servicio con ese nombre.');
      }
      const rawOrder: unknown = doc.get('order');
      if (typeof rawOrder === 'number' && Number.isFinite(rawOrder) && rawOrder > maxOrder) {
        maxOrder = rawOrder;
      }
    }

    const baseSlug = slugOf(input.name);
    let candidate = baseSlug;
    let suffix = 2;
    while (existingIds.has(candidate)) {
      candidate = `${baseSlug}-${suffix++}`;
    }
    createdId = candidate;

    tx.set(db.doc(`services/${createdId}`), {
      name: input.name,
      description: input.description,
      category: 'hair',
      basePrice: input.price,
      baseDuration: input.durationMinutes,
      ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
      featured: false,
      order: maxOrder + 1,
      active: true,
      createdBy: barberId,
    });
    for (const doc of barbersSnap.docs) {
      tx.update(db.doc(`barbers/${doc.id}`), {
        [`offerings.${createdId}`]: doc.id === barberId ? offering : inactiveOffering,
      });
    }
  });

  return { serviceId: createdId, offering };
}
