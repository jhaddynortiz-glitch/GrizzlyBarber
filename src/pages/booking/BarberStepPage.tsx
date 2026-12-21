import { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BarberOption } from '@/components/booking/BarberOption';
import { BarberReviewsSheet } from '@/components/booking/BarberReviewsSheet';
import { BookingStepLayout } from '@/components/booking/BookingStepLayout';
import { CouponBanner } from '@/components/booking/CouponBanner';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { useCatalog } from '@/hooks/useCatalog';
import { couponAppliesToBarber } from '@/lib/coupon';
import { barbersForService, isBarberBookable, type BarberOffer } from '@/services/catalogService';
import { trackFunnel } from '@/services/funnelService';
import { useBooking } from '@/store/booking';
import type { Barber } from '@/types';

/** Mejor rating primero; sin valoraciones al final; luego por nombre (D4). */
function byRating(a: BarberOffer, b: BarberOffer): number {
  const ra = a.barber.ratingCount > 0 ? a.barber.rating : -1;
  const rb = b.barber.ratingCount > 0 ? b.barber.rating : -1;
  return rb - ra || a.barber.name.localeCompare(b.barber.name, 'es');
}

/** Reserva · Paso 2 "Selecciona a tu Barbero" (Figma 269:7085, 151:6363). */
export default function BarberStepPage() {
  const navigate = useNavigate();
  const section = useCatalog();
  const { serviceId, barberId, coupon, selectBarber, setCoupon } = useBooking();
  const [reviewsOf, setReviewsOf] = useState<Barber | null>(null);
  const catalog = section.status === 'ready' ? section.data : null;

  const entry = catalog?.entries.find((e) => e.service.id === serviceId) ?? null;
  const offers = useMemo(
    () =>
      catalog && serviceId
        ? barbersForService(catalog.barbers, serviceId)
            .filter((o) => isBarberBookable(o.barber))
            .sort(byRating)
        : [],
    [catalog, serviceId],
  );
  // Un barbero guardado que no ofrece el servicio o no aplica con el cupón cuenta como no elegido.
  const selected = offers.some(
    (o) => o.barber.id === barberId && couponAppliesToBarber(coupon, o.barber.id),
  )
    ? barberId
    : null;

  if (!serviceId || (catalog && !entry)) return <Navigate to="/reservar/servicio" replace />;

  const validBarberNames = coupon?.barberIds?.length
    ? offers
        .filter((o) => couponAppliesToBarber(coupon, o.barber.id))
        .map((o) => o.barber.name.split(' ')[0])
        .join(', ')
    : undefined;

  return (
    <BookingStepLayout
      step={2}
      title="Selecciona a tu Barbero"
      subtitle={entry ? `Para: ${entry.service.name}` : undefined}
      canContinue={selected !== null}
      onContinue={() => {
        trackFunnel('barber_chosen');
        void navigate('/reservar/horario');
      }}
    >
      {coupon && (
        <CouponBanner
          coupon={coupon}
          detail={validBarberNames ? `Válido con ${validBarberNames}` : coupon.label}
          onRemove={() => setCoupon(null)}
        />
      )}
      {section.status === 'loading' && (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[138px]" />
          <Skeleton className="h-[138px]" />
        </div>
      )}
      {section.status === 'error' && (
        <SectionError message="No pudimos cargar los barberos." onRetry={section.retry} />
      )}
      {catalog &&
        (offers.length > 0 ? (
          <ul role="radiogroup" aria-label="Barberos" className="flex flex-col gap-4">
            {offers.map(({ barber, offering }) => {
              const applies = couponAppliesToBarber(coupon, barber.id);
              return (
                <BarberOption
                  key={barber.id}
                  barber={barber}
                  offering={offering}
                  checked={selected === barber.id}
                  disabled={!applies}
                  disabledReason={!applies ? 'No aplica con este cupón' : undefined}
                  onSelect={() => selectBarber(barber.id)}
                  onShowReviews={() => setReviewsOf(barber)}
                />
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-on-surface-variant">
            Ningún barbero ofrece este servicio por ahora.
          </p>
        ))}
      {reviewsOf && <BarberReviewsSheet barber={reviewsOf} onClose={() => setReviewsOf(null)} />}
    </BookingStepLayout>
  );
}
