import { AlertTriangle, ArrowRight, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BookingStepLayout } from '@/components/booking/BookingStepLayout';
import { CouponBanner } from '@/components/booking/CouponBanner';
import { DayPicker } from '@/components/booking/DayPicker';
import { TimeSlotGrid } from '@/components/booking/TimeSlotGrid';
import { SectionError, Skeleton } from '@/components/home/SectionError';
import { useAvailability } from '@/hooks/useAvailability';
import { useCatalog } from '@/hooks/useCatalog';
import { filterDaysForCoupon } from '@/lib/coupon';
import {
  blocksForDuration,
  BOOKING_DAYS,
  forConsecutiveBlocks,
  type DayAvailability,
} from '@/services/availabilityService';
import { useBooking } from '@/store/booking';
import { trackFunnel } from '@/services/funnelService';

const isFree = (days: DayAvailability[], date: string | null, time: string | null) => {
  const day = days.find((d) => d.date === date);
  if (!day || !time) return false;
  // El bloque en curso no está en la grilla, pero se puede reservar con "Reservar ahora".
  return day.current === time || day.blocks.some((b) => b.startTime === time && b.state === 'free');
};

/** Reserva · Paso 3 "Selecciona día y hora" (Figma 269:5816). */
export default function ScheduleStepPage() {
  const navigate = useNavigate();
  const catalog = useCatalog();
  const { serviceId, barberId, date, startTime, appointmentId, selectSlot, coupon, setCoupon } =
    useBooking();
  const data = catalog.status === 'ready' ? catalog.data : null;

  const entry = data?.entries.find((e) => e.service.id === serviceId) ?? null;
  const barber = data?.barbers.find((b) => b.id === barberId) ?? null;
  const offers = Boolean(barber && serviceId && barber.offerings[serviceId]?.active);
  const availability = useAvailability(offers ? barber : null, appointmentId);
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const defaulted = useRef(false);

  // Por defecto: hoy y su horario libre más cercano, salvo que ya haya una elección vigente (D4).
  useEffect(() => {
    if (defaulted.current || availability.status !== 'ready') return;
    defaulted.current = true;
    if (date && availability.data.some((d) => d.date === date)) return;
    const today = availability.data[0];
    const nearest = today?.blocks.find((b) => b.state === 'free');
    if (nearest) selectSlot(today.date, nearest.startTime);
    else useBooking.getState().clearSlot();
  }, [availability, date, selectSlot]);

  if (!serviceId || (data && !entry)) return <Navigate to="/reservar/servicio" replace />;
  if (!barberId || (data && !offers)) return <Navigate to="/reservar/barbero" replace />;

  const loaded = availability.status === 'ready' ? availability.data : [];
  const offeringDuration =
    (barber && serviceId && barber.offerings[serviceId]?.durationMinutes) || 60;
  const blocksNeeded = blocksForDuration(offeringDuration) * (coupon?.type === 'pair' ? 2 : 1);
  const byBlocks = blocksNeeded > 1 ? forConsecutiveBlocks(loaded, blocksNeeded) : loaded;
  const days = coupon ? filterDaysForCoupon(byBlocks, coupon) : byBlocks;
  const savedIsFree = isFree(days, date, startTime);
  // La selección guardada se perdió (otro la tomó o ya empezó) mientras sigue dentro de la ventana.
  const lost =
    availability.status === 'ready' &&
    date !== null &&
    startTime !== null &&
    !savedIsFree &&
    days.some((d) => d.date === date);
  // Con el cupón para 2 personas, la hora elegida está libre pero la siguiente no.
  const needsNext = lost && coupon?.type === 'pair' && isFree(loaded, date, startTime);

  // Día visible: el que tocó el cliente, el de su elección guardada o, por defecto, hoy.
  const viewDay =
    days.find((d) => d.date === pickedDay) ?? days.find((d) => d.date === date) ?? days[0] ?? null;

  return (
    <BookingStepLayout
      step={3}
      title="Selecciona día y hora"
      subtitle={entry && barber ? `${entry.service.name} · ${barber.name}` : undefined}
      canContinue={savedIsFree}
      onContinue={() => {
        trackFunnel('slot_chosen');
        void navigate('/reservar/pago');
      }}
    >
      {(catalog.status === 'loading' || (offers && availability.status === 'loading')) && (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[92px]" />
          <Skeleton className="h-[160px]" />
        </div>
      )}
      {catalog.status === 'error' && (
        <SectionError message="No pudimos cargar la reserva." onRetry={catalog.retry} />
      )}
      {availability.status === 'error' && (
        <SectionError message="No pudimos cargar los horarios." onRetry={availability.retry} />
      )}
      {availability.status === 'ready' && viewDay && (
        <>
          {lost && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-lg bg-error/10 px-4 py-3 text-sm text-error"
            >
              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              {needsNext
                ? `Para 2 personas también necesitas libre la hora siguiente a las ${startTime}. Elige otra hora.`
                : 'El horario que elegiste ya no está disponible. Elige otro.'}
            </p>
          )}
          {days[0]?.current && (
            <section
              aria-label="Reservar ahora"
              className="flex items-center justify-between gap-3 rounded-xl border border-primary/40 bg-primary/10 p-4"
            >
              <div className="flex min-w-0 items-start gap-3">
                <Zap aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-on-surface">
                    ¿Quieres atenderte ya?
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    {barber?.name} tiene libre el bloque de las {days[0].current}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  selectSlot(days[0].date, days[0].current!);
                  trackFunnel('slot_chosen');
                  void navigate('/reservar/pago');
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-2 font-display text-sm font-bold text-on-primary hover:bg-tertiary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Reservar ahora
                <ArrowRight aria-hidden className="h-4 w-4" />
              </button>
            </section>
          )}
          <section aria-labelledby="day-title" className="flex flex-col gap-3">
            {coupon && <CouponBanner coupon={coupon} onRemove={() => setCoupon(null)} />}
            <h2
              id="day-title"
              className="font-display text-2xl font-bold tracking-[-0.01em] text-on-surface"
            >
              Elige el Día
            </h2>
            <DayPicker days={days} selected={viewDay.date} onSelect={setPickedDay} />
          </section>
          <section aria-labelledby="time-title" className="flex flex-col gap-3">
            <h2
              id="time-title"
              className="font-display text-2xl font-bold tracking-[-0.01em] text-on-surface"
            >
              Elige la Hora
            </h2>
            <TimeSlotGrid
              day={viewDay}
              selected={date === viewDay.date ? startTime : null}
              onSelect={(time) => selectSlot(viewDay.date, time)}
              highlighted={
                viewDay.date === days[0]?.date
                  ? (viewDay.blocks.find((b) => b.state === 'free')?.startTime ?? null)
                  : null
              }
            />
          </section>
          {days.every((d) => d.freeCount === 0) && (
            <p className="text-sm text-on-surface-variant">
              {barber?.name} no tiene horarios libres
              {coupon?.type === 'pair' ? ' para 2 personas' : ''} en los próximos{' '}
              {days.length || BOOKING_DAYS} días. Puedes elegir otro barbero.
            </p>
          )}
        </>
      )}
    </BookingStepLayout>
  );
}
