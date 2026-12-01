import { Clock, ExternalLink, Hourglass, Star, Stamp, User } from 'lucide-react';
import { balanceOf, formatBs } from '@/components/booking/format';
import { Button } from '@/components/ui';
import { appointmentEnd, appointmentStart, countdownLabel } from '@/services/appointmentService';
import { dateAt } from '@/services/availabilityService';
import { mapsUrl } from '@/services/shopService';
import type { Appointment, Barber, ServiceItem, ShopInfo } from '@/types';
import { CouponNote } from '@/components/booking/CouponNote';

const month = new Intl.DateTimeFormat('es-BO', { month: 'short' });
const longDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Cita próxima (estilo de la tarjeta de detalle 577:14637; Mis Citas 269:10286). */
export function UpcomingAppointmentCard({
  appointment,
  barber,
  service,
  shop,
  now,
  onCancel,
}: {
  appointment: Appointment;
  barber: Barber | undefined;
  service: ServiceItem | undefined;
  shop: ShopInfo | null;
  now: Date;
  onCancel: () => void;
}) {
  const date = dateAt(appointment.date);
  const countdown = countdownLabel(appointmentStart(appointment), appointmentEnd(appointment), now);
  const review = appointment.status === 'payment_review';

  return (
    <article
      aria-label={`${appointment.serviceName}, ${longDate.format(date)} a las ${appointment.startTime}`}
      className="flex flex-col gap-4 rounded-2xl bg-surface p-4 shadow-lg shadow-black/30"
    >
      <div className="flex items-center gap-4 rounded-xl bg-surface-low p-3.5">
        <div className="flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-surface-high font-display">
          <span className="text-[11px] font-semibold uppercase text-on-surface-variant">
            {month.format(date).replace('.', '')}
          </span>
          <span className="text-2xl font-bold leading-7 text-primary">{date.getDate()}</span>
        </div>
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-on-surface">
            {cap(longDate.format(date))}
          </p>
          <p className="font-display text-sm">
            <span className="font-semibold text-primary">{appointment.startTime} hrs</span>
            <span className="text-on-surface-variant"> · {appointment.durationMinutes} min</span>
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-on-surface-variant">
            <Hourglass aria-hidden className="h-3.5 w-3.5" />
            {countdown}
          </p>
          {review && (
            <p className="mt-1 w-fit rounded-full bg-primary-muted px-2 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.06em] text-on-primary-muted">
              Pago por verificar
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl bg-surface-low p-3.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
          {barber?.imageUrl ? (
            <img
              src={barber.imageUrl}
              alt=""
              width={48}
              height={48}
              loading="lazy"
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <User aria-hidden className="h-6 w-6 text-on-surface-variant" />
          )}
        </div>
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-on-surface">
            {appointment.barberName}
          </p>
          {barber && (
            <p className="font-display text-[10px] font-bold uppercase tracking-[0.06em] text-primary">
              {barber.rank} · Sillón {barber.chairNumber}
            </p>
          )}
          {barber && barber.ratingCount > 0 && (
            <p className="flex items-center gap-1 text-xs text-on-surface-variant">
              <Star aria-hidden className="h-3 w-3 fill-primary text-primary" />
              {barber.rating.toFixed(1)} ({barber.cutsCount} cortes)
            </p>
          )}
        </div>
      </div>

      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold text-on-surface">
            {appointment.serviceName}
          </p>
          <CouponNote appointment={appointment} className="mt-0.5" />
          {service?.description && (
            <p className="text-xs text-on-surface-variant">{service.description}</p>
          )}
          {appointment.code && (
            <p className="mt-1 font-display text-xs font-bold tracking-[0.06em] text-primary">
              {appointment.code}
            </p>
          )}
        </div>
        {shop && (
          <div className="max-w-[45%] text-right text-xs text-on-surface">
            <p>{shop.address}</p>
            <a
              href={mapsUrl(shop)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 font-display text-[11px] font-bold uppercase tracking-[0.05em] text-primary hover:underline"
            >
              Ver mapa
              <ExternalLink aria-hidden className="h-3 w-3" />
              <span className="sr-only"> (se abre en otra pestaña)</span>
            </a>
          </div>
        )}
      </div>

      <dl className="flex flex-col gap-2 rounded-xl bg-surface-low p-4 text-sm">
        <div className="flex justify-between text-on-surface-variant">
          <dt>Total del servicio</dt>
          <dd className="font-display text-base font-semibold text-on-surface">
            {formatBs(appointment.price)}
          </dd>
        </div>
        <div className="flex justify-between text-tertiary">
          <dt>Adelanto (Transferencia QR)</dt>
          <dd className="font-display font-semibold">− {formatBs(appointment.depositAmount)}</dd>
        </div>
        <div className="mt-1 flex items-end justify-between border-t border-outline-variant/40 pt-3">
          <dt>
            <span className="block font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface">
              Saldo en caja
            </span>
            <span className="text-xs text-on-surface-variant">Efectivo o tarjeta al finalizar</span>
          </dt>
          <dd className="font-display text-xl font-bold text-primary">
            {formatBs(balanceOf(appointment))}
          </dd>
        </div>
      </dl>

      <p className="flex items-center justify-center gap-2 text-xs text-on-surface-variant">
        <Stamp aria-hidden className="h-4 w-4 text-primary" />
        Esta cita suma 1 corte a tu Tarjeta Grizzly.
      </p>

      {/* Desde la hora de inicio el cliente ya no cancela; la cierra el barbero (D2). */}
      {review ? (
        <p className="flex items-center justify-center gap-2 rounded-lg bg-surface-low px-3 py-2.5 text-center text-xs text-on-surface-variant">
          <Clock aria-hidden className="h-4 w-4 shrink-0 text-primary" />
          Tu barbero está verificando tu pago. Te confirmamos aquí mismo.
        </p>
      ) : now.getTime() < appointmentStart(appointment).getTime() ? (
        <Button variant="secondary" fullWidth onClick={onCancel}>
          Cancelar cita
        </Button>
      ) : (
        <p className="flex items-center justify-center gap-2 rounded-lg bg-surface-low px-3 py-2.5 text-center text-xs text-on-surface-variant">
          <Clock aria-hidden className="h-4 w-4 shrink-0 text-primary" />
          Ya llegó la hora de tu cita; tu barbero la cerrará al terminar.
        </p>
      )}
    </article>
  );
}
