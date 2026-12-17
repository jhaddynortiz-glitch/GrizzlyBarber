/**
 * Lecturas del catálogo (servicios y barberos) para las pantallas.
 * Diseño: openspec/changes/modelo-firestore-y-seed/design.md D3.
 */
import { collection, getDocs, query, where, type QuerySnapshot } from 'firebase/firestore';
import { db } from '@/config/firestore';
import type { Barber, Offering, ServiceItem } from '@/types';

function sortServices(snapshot: QuerySnapshot): ServiceItem[] {
  return snapshot.docs
    .map((d) => ({ ...d.data(), id: d.id }) as ServiceItem)
    .sort((a, b) => a.order - b.order);
}

/** Servicios activos ordenados para la carta. */
export async function listServices(): Promise<ServiceItem[]> {
  const snapshot = await getDocs(query(collection(db, 'services'), where('active', '==', true)));
  return sortServices(snapshot);
}

/** Todos los servicios del catálogo (activos e inactivos), ordenados para el panel admin. */
export async function listAllServices(): Promise<ServiceItem[]> {
  const snapshot = await getDocs(collection(db, 'services'));
  return sortServices(snapshot);
}

/** Barberos activos (con su oferta). */
export async function listBarbers(): Promise<Barber[]> {
  const snapshot = await getDocs(query(collection(db, 'barbers'), where('active', '==', true)));
  return snapshot.docs.map((d) => ({ offerings: {}, ...d.data(), id: d.id }) as Barber);
}

export interface BarberOffer {
  barber: Barber;
  offering: Offering;
}

/** ¿El barbero tiene al menos un día u horario de trabajo configurado? */
export function hasConfiguredSchedule(
  barber: Pick<Barber, 'schedule' | 'workDays' | 'hours' | 'extraDays'>,
): boolean {
  if (barber.schedule && Object.keys(barber.schedule).length > 0) return true;
  if (barber.workDays && barber.workDays.length > 0) return true;
  if (barber.extraDays && Object.keys(barber.extraDays).length > 0) return true;
  return Boolean(barber.hours);
}

/** ¿El barbero puede recibir reservas (activo, con horario configurado y al menos un servicio activo)? */
export function isBarberBookable(barber: Barber): boolean {
  return (
    barber.active &&
    hasConfiguredSchedule(barber) &&
    Object.values(barber.offerings).some((offering) => offering?.active)
  );
}

/** Barberos que ofrecen el servicio (oferta activa), con su precio y duración. */
export function barbersForService(barbers: Barber[], serviceId: string): BarberOffer[] {
  return barbers
    .filter((barber) => barber.active && barber.offerings[serviceId]?.active)
    .map((barber) => ({ barber, offering: barber.offerings[serviceId] }));
}

/** Menor precio entre los barberos que ofrecen el servicio, o `null` si nadie lo ofrece. */
export function priceFrom(barbers: Barber[], serviceId: string): number | null {
  const prices = barbersForService(barbers, serviceId).map(({ offering }) => offering.price);
  return prices.length > 0 ? Math.min(...prices) : null;
}

export interface CatalogEntry {
  service: ServiceItem;
  priceFrom: number;
  barberCount: number;
}

/** Servicios visibles: activos y ofrecidos por al menos un barbero activo, con su precio "desde". */
export function catalogFor(services: ServiceItem[], barbers: Barber[]): CatalogEntry[] {
  return services
    .filter((service) => service.active)
    .map((service) => ({
      service,
      priceFrom: priceFrom(barbers, service.id),
      barberCount: barbersForService(barbers, service.id).length,
    }))
    .filter((entry): entry is CatalogEntry => entry.priceFrom !== null)
    .sort((a, b) => a.service.order - b.service.order);
}
