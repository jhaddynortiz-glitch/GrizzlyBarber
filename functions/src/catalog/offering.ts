/**
 * Oferta del barbero: precio y duración propios por servicio (producto §6.2 S2).
 * Diseño: openspec/changes/perfil-barbero-pantalla/design.md D3.
 */
import type { Firestore } from 'firebase-admin/firestore';
import { BookingError } from '../booking/store.js';

export const MAX_PRICE = 2000;

export interface OfferingInput {
  serviceId: string;
  price: number;
  durationMinutes: number;
  active: boolean;
}

export function parseOffering(data: unknown): OfferingInput | null {
  if (typeof data !== 'object' || data === null) return null;
  const { serviceId, price, durationMinutes, active } = data as Record<string, unknown>;
  if (typeof serviceId !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(serviceId)) return null;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > MAX_PRICE) {
    return null;
  }
  if (
    typeof durationMinutes !== 'number' ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < 30 ||
    durationMinutes > 360
  ) {
    return null;
  }
  if (typeof active !== 'boolean') return null;
  return { serviceId, price: Math.round(price * 100) / 100, durationMinutes, active };
}

export async function setOffering(db: Firestore, barberId: string, input: OfferingInput) {
  const [service, barber] = await Promise.all([
    db.doc(`services/${input.serviceId}`).get(),
    db.doc(`barbers/${barberId}`).get(),
  ]);
  if (!service.exists || service.get('active') === false) {
    throw new BookingError('invalid', 'Ese servicio no está en el catálogo.');
  }
  if (!barber.exists) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
  const offering = {
    price: input.price,
    durationMinutes: input.durationMinutes,
    active: input.active,
  };
  await barber.ref.update({ [`offerings.${input.serviceId}`]: offering });
  return offering;
}
