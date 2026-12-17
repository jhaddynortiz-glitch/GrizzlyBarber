import { X } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookingStepLayout } from '@/components/booking/BookingStepLayout';
import { ServiceOption } from '@/components/booking/ServiceOption';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { focusRing } from '@/components/ui/focus';
import { useCatalog, type CatalogData } from '@/hooks/useCatalog';
import { cn } from '@/lib/cn';
import { isBarberBookable } from '@/services/catalogService';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem } from '@/types';
import { trackFunnel } from '@/services/funnelService';

interface Option {
  service: ServiceItem;
  price: number;
}

/** Servicios visibles: todos con precio "desde", o solo los del barbero fijado con su precio. */
function optionsFor(catalog: CatalogData, barber: Barber | null): Option[] {
  if (!barber)
    return catalog.entries.map(({ service, priceFrom }) => ({ service, price: priceFrom }));
  return catalog.entries
    .filter(({ service }) => barber.offerings[service.id]?.active)
    .map(({ service }) => ({ service, price: barber.offerings[service.id].price }));
}

/** Aplica `?servicio=` / `?barbero=` del Inicio una sola vez y limpia la query (D3). */
function useEntryFromHome(catalog: CatalogData | null) {
  const [params, setParams] = useSearchParams();
  const applied = useRef(false);

  useEffect(() => {
    if (!catalog || applied.current) return;
    applied.current = true;
    const serviceId = params.get('servicio');
    const barberId = params.get('barbero');
    if (!serviceId && !barberId) return;

    const { reset, selectService, selectBarber } = useBooking.getState();
    reset();
    if (barberId && catalog.barbers.some((b) => b.id === barberId && isBarberBookable(b))) {
      selectBarber(barberId, { locked: true });
    }
    if (serviceId && catalog.entries.some((e) => e.service.id === serviceId)) {
      selectService(serviceId, false);
    }
    setParams({}, { replace: true });
  }, [catalog, params, setParams]);
}

/** Reserva · Paso 1 "Selecciona el Servicio" (Figma 269:1059). */
export default function ServiceStepPage() {
  const navigate = useNavigate();
  const section = useCatalog();
  const catalog = section.status === 'ready' ? section.data : null;
  useEntryFromHome(catalog);

  const { serviceId, barberId, barberLocked, selectService, clearBarberFilter } = useBooking();
  const barber = catalog?.barbers.find((b) => b.id === barberId) ?? null;
  const filterBarber = barberLocked ? barber : null;
  const options = useMemo(
    () => (catalog ? optionsFor(catalog, filterBarber) : []),
    [catalog, filterBarber],
  );
  // Un servicio guardado que ya no está disponible cuenta como no elegido.
  const selected = options.some((o) => o.service.id === serviceId) ? serviceId : null;

  const offeredBy = (id: string) => Boolean(barber?.offerings[id]?.active);

  return (
    <BookingStepLayout
      step={1}
      title="Selecciona el Servicio"
      canContinue={selected !== null}
      onContinue={() => {
        trackFunnel('service_chosen');
        void navigate('/reservar/barbero');
      }}
    >
      {section.status === 'loading' && (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[138px]" />
          <Skeleton className="h-[138px]" />
          <Skeleton className="h-[138px]" />
        </div>
      )}
      {section.status === 'error' && (
        <SectionError message="No pudimos cargar los servicios." onRetry={section.retry} />
      )}
      {catalog && (
        <>
          {filterBarber && (
            <div className="-mt-2 flex items-center justify-between gap-3 rounded-lg bg-surface-high px-4 py-2.5">
              <p className="text-sm text-on-surface">
                Servicios de <span className="font-semibold">{filterBarber.name}</span>
              </p>
              <button
                type="button"
                onClick={() => clearBarberFilter(selected !== null && offeredBy(selected))}
                className={cn(
                  'flex items-center gap-1 rounded font-display text-xs font-bold uppercase tracking-[0.05em] text-primary',
                  focusRing,
                )}
              >
                <X aria-hidden className="h-3.5 w-3.5" />
                Ver todos
              </button>
            </div>
          )}
          {options.length > 0 ? (
            <ul role="radiogroup" aria-label="Servicios" className="flex flex-col gap-4">
              {options.map(({ service, price }) => (
                <ServiceOption
                  key={service.id}
                  service={service}
                  price={price}
                  priceIsFrom={!filterBarber}
                  checked={selected === service.id}
                  onSelect={() => {
                    trackFunnel('service_view', service.id);
                    selectService(service.id, offeredBy(service.id));
                  }}
                />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-on-surface-variant">
              No hay servicios disponibles por ahora.
            </p>
          )}
        </>
      )}
    </BookingStepLayout>
  );
}
