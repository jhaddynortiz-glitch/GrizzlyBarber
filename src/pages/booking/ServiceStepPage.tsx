import { Ticket, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookingStepLayout } from '@/components/booking/BookingStepLayout';
import { CouponBanner } from '@/components/booking/CouponBanner';
import { ServiceOption } from '@/components/booking/ServiceOption';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { Button } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { useCatalog, type CatalogData } from '@/hooks/useCatalog';
import { cn } from '@/lib/cn';
import { couponAppliesToService } from '@/lib/coupon';
import { checkCoupon } from '@/services/bookingService';
import { isBarberBookable } from '@/services/catalogService';
import { trackFunnel } from '@/services/funnelService';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem } from '@/types';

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

/** Aplica `?servicio=`, `?barbero=` y `?cupon=` una sola vez y limpia la query (D3). */
function useEntryFromHome(catalog: CatalogData | null, onCouponError: (message: string) => void) {
  const [params, setParams] = useSearchParams();
  const applied = useRef(false);

  useEffect(() => {
    if (!catalog || applied.current) return;
    applied.current = true;
    const serviceId = params.get('servicio');
    const barberId = params.get('barbero');
    const cupon = params.get('cupon');
    if (!serviceId && !barberId && !cupon) return;

    const { reset, selectService, selectBarber, setCoupon } = useBooking.getState();
    reset();
    if (barberId && catalog.barbers.some((b) => b.id === barberId && isBarberBookable(b))) {
      selectBarber(barberId, { locked: true });
    }
    if (serviceId && catalog.entries.some((e) => e.service.id === serviceId)) {
      selectService(serviceId, false);
    }
    if (cupon) {
      checkCoupon(cupon).then(
        (found) => setCoupon(found),
        (err: unknown) =>
          onCouponError(err instanceof Error ? err.message : 'No pudimos validar ese cupón.'),
      );
    }
    setParams({}, { replace: true });
  }, [catalog, params, setParams, onCouponError]);
}

/** Reserva · Paso 1 "Selecciona el Servicio" (Figma 269:1059, 1:882, 151:6363). */
export default function ServiceStepPage() {
  const navigate = useNavigate();
  const section = useCatalog();
  const catalog = section.status === 'ready' ? section.data : null;
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  useEntryFromHome(catalog, setCouponError);

  const { serviceId, barberId, barberLocked, coupon, selectService, clearBarberFilter, setCoupon } =
    useBooking();
  const barber = catalog?.barbers.find((b) => b.id === barberId) ?? null;
  const filterBarber = barberLocked ? barber : null;
  const options = useMemo(
    () => (catalog ? optionsFor(catalog, filterBarber) : []),
    [catalog, filterBarber],
  );
  // Un servicio guardado que ya no está disponible o no aplica con el cupón cuenta como no elegido.
  const selected = options.some(
    (o) => o.service.id === serviceId && couponAppliesToService(coupon, o.service.id),
  )
    ? serviceId
    : null;

  const offeredBy = (id: string) => Boolean(barber?.offerings[id]?.active);

  const applyCoupon = () => {
    const raw = couponInput.trim().toUpperCase();
    if (!raw) return setCouponError('Escribe el código del cupón.');
    setCheckingCoupon(true);
    setCouponError(null);
    checkCoupon(raw).then(
      (appliedCoupon) => {
        setCheckingCoupon(false);
        setCoupon(appliedCoupon);
        setCouponInput('');
      },
      (failure: unknown) => {
        setCheckingCoupon(false);
        setCouponError(failure instanceof Error ? failure.message : 'No pudimos validar el cupón.');
      },
    );
  };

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
          {coupon && <CouponBanner coupon={coupon} onRemove={() => setCoupon(null)} />}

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
              {options.map(({ service, price }) => {
                const applies = couponAppliesToService(coupon, service.id);
                const discounted =
                  applies && coupon?.type === 'discount' && coupon.discountBs
                    ? Math.max(0, price - coupon.discountBs)
                    : price;
                return (
                  <ServiceOption
                    key={service.id}
                    service={service}
                    price={discounted}
                    originalPrice={discounted < price ? price : undefined}
                    priceIsFrom={!filterBarber}
                    checked={selected === service.id}
                    disabled={!applies}
                    disabledReason={!applies ? 'No aplica con este cupón' : undefined}
                    onSelect={() => {
                      trackFunnel('service_view', service.id);
                      selectService(service.id, offeredBy(service.id));
                    }}
                  />
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-on-surface-variant">
              No hay servicios disponibles por ahora.
            </p>
          )}

          <div className="flex flex-col gap-2">
            <label
              htmlFor="coupon-step1"
              className="font-display text-xs font-semibold text-on-surface"
            >
              ¿Tienes un cupón?
            </label>
            <div className="flex gap-2">
              <div className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-outline-variant/50 bg-surface-lowest px-3">
                <Ticket aria-hidden className="h-4 w-4 shrink-0 text-primary" />
                <input
                  id="coupon-step1"
                  type="text"
                  value={couponInput}
                  disabled={checkingCoupon}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    setCouponError(null);
                  }}
                  placeholder="Ej. GRIZZLY2X70"
                  className="w-full bg-transparent font-display text-sm uppercase text-on-surface placeholder:text-outline focus:outline-none"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={checkingCoupon}
                onClick={applyCoupon}
              >
                {checkingCoupon ? 'Validando…' : 'Aplicar'}
              </Button>
            </div>
            {couponError && (
              <p role="alert" className="text-xs text-error">
                {couponError}
              </p>
            )}
          </div>
        </>
      )}
    </BookingStepLayout>
  );
}
