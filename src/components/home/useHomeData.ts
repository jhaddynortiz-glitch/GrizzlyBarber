/**
 * Datos del Inicio con estado por sección (inicio-cliente D2).
 * Cada sección carga en paralelo y se reintenta por separado.
 */
import { useCatalog } from '@/hooks/useCatalog';
import { useSection } from '@/hooks/useSection';
import { nextAppointment } from '@/services/appointmentService';
import { getProfile } from '@/services/userProfileService';
import type { Appointment } from '@/types';

export type { Section } from '@/hooks/useSection';
export type { CatalogData } from '@/hooks/useCatalog';

/** `uid` null = visitante: no se piden el próximo turno ni los sellos. */
export function useHomeData(uid: string | null) {
  const catalog = useCatalog();
  const appointment = useSection<Appointment | null>(uid && `appointment:${uid}`, () =>
    nextAppointment(uid ?? ''),
  );
  const stamps = useSection<number>(uid && `stamps:${uid}`, async () => {
    const profile = await getProfile(uid ?? '');
    return profile?.loyalty?.stamps ?? 0;
  });
  return { catalog, appointment, stamps };
}
