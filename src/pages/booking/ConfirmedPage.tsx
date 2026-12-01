import { CircleAlert, Hourglass } from 'lucide-react';
import { BookingSummary } from '@/components/booking/BookingSummary';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookingPass } from '@/components/booking/BookingPass';
import { Skeleton } from '@/components/home/SectionError';
import { buttonVariants } from '@/components/ui';
import { useCatalog } from '@/hooks/useCatalog';
import { watchAppointment } from '@/services/bookingService';
import { getShop } from '@/services/shopService';
import { useBooking } from '@/store/booking';
import type { Appointment, ShopInfo } from '@/types';

/** Pase de turno tras el pago (`[cliente] turno-confirmado`). */
export default function ConfirmedPage() {
  const appointmentId = useSearchParams()[0].get('cita');
  const completeBooking = useBooking((s) => s.completeBooking);
  const catalog = useCatalog();
  const [watched, setWatched] = useState<{ id: string; data: Appointment | null } | null>(null);
  const [shop, setShop] = useState<ShopInfo | null | undefined>(undefined);

  // La reserva en curso terminó: la próxima empieza desde el paso 1.
  useEffect(() => completeBooking(), [completeBooking]);

  useEffect(() => {
    if (!appointmentId) return;
    return watchAppointment(appointmentId, (data) => setWatched({ id: appointmentId, data }));
  }, [appointmentId]);

  useEffect(() => {
    let active = true;
    getShop().then(
      (info) => active && setShop(info),
      () => active && setShop(null),
    );
    return () => {
      active = false;
    };
  }, []);

  const loading = appointmentId !== null && watched?.id !== appointmentId;
  const appointment = watched?.id === appointmentId ? watched.data : null;

  if (loading || (appointment?.status === 'confirmed' && shop === undefined)) {
    return (
      <div aria-busy="true" className="flex flex-col gap-4">
        <Skeleton className="h-[120px]" />
        <Skeleton className="h-[420px]" />
      </div>
    );
  }

  // "Ya pagué": espera la verificación del barbero; pasa al pase solo cuando confirma.
  if (appointment?.status === 'payment_review') {
    return (
      <div className="flex flex-col gap-5">
        <section
          role="status"
          className="flex flex-col items-center gap-3 rounded-2xl bg-surface-low px-5 py-8 text-center"
        >
          <Hourglass aria-hidden className="h-8 w-8 text-primary" />
          <h1 className="font-display text-xl font-semibold text-on-surface">
            Pago en verificación
          </h1>
          <p className="text-sm text-on-surface-variant">
            {appointment.barberName} revisará tu depósito y tu cita quedará confirmada. Tu horario
            ya está apartado; esta pantalla se actualiza sola.
          </p>
        </section>
        <BookingSummary
          serviceName={appointment.serviceName}
          barberName={appointment.barberName}
          date={appointment.date}
          startTime={appointment.startTime}
          price={appointment.price}
          deposit={appointment.depositAmount}
          coupon={appointment.coupon}
          extraSlots={appointment.extraSlots}
        />
        <Link to="/citas" className={buttonVariants({ variant: 'secondary', fullWidth: true })}>
          Ir a Mis Citas
        </Link>
      </div>
    );
  }

  if (!appointment || appointment.status !== 'confirmed') {
    return (
      <section className="flex flex-col items-center gap-3 rounded-2xl bg-surface-low px-5 py-8 text-center">
        <CircleAlert aria-hidden className="h-8 w-8 text-on-surface-variant" />
        <h1 className="font-display text-xl font-semibold text-on-surface">
          No encontramos un turno confirmado
        </h1>
        <p className="text-sm text-on-surface-variant">Revisa tus reservas en Mis Citas.</p>
        <Link to="/citas" className={buttonVariants()}>
          Mis Citas
        </Link>
      </section>
    );
  }

  const barber =
    catalog.status === 'ready'
      ? catalog.data.barbers.find((b) => b.id === appointment.barberId)
      : undefined;

  return (
    <BookingPass
      appointment={appointment}
      chairNumber={barber?.chairNumber ?? null}
      shop={shop ?? null}
    />
  );
}
