/** Catálogo (servicios visibles + barberos activos) para el Inicio y la reserva. */
import {
  cachedCatalog,
  catalogFor,
  listBarbers,
  listServices,
  type CatalogEntry,
} from '@/services/catalogService';
import type { Barber, ServiceItem } from '@/types';
import { useSection, type Section } from './useSection';

export interface CatalogData {
  entries: CatalogEntry[];
  barbers: Barber[];
  /** Catálogo completo activo (incluye servicios que hoy nadie ofrece). */
  services: ServiceItem[];
}

/** Catálogo de la sesión: se lee una vez cada 5 minutos (mis-citas-paginado-y-cache D3). */
function loadCatalog(): Promise<CatalogData> {
  return cachedCatalog(async () => {
    const [services, barbers] = await Promise.all([listServices(), listBarbers()]);
    return { entries: catalogFor(services, barbers), barbers, services };
  });
}

export function useCatalog(version = 0): Section<CatalogData> {
  return useSection<CatalogData>(`catalog:${version}`, loadCatalog) as Section<CatalogData>;
}
