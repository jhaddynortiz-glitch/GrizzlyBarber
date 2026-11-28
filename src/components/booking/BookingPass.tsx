import {
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Scissors,
  Stamp,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatTimeRange } from '@/components/home/format';
import { buttonVariants } from '@/components/ui';
import { dateAt } from '@/services/availabilityService';
import { mapsUrl } from '@/services/shopService';
import type { Appointment, ShopInfo } from '@/types';
import { balanceOf, formatBs } from './format';

const longDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

function Row({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Clock;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-high">
        <Icon aria-hidden className="h-4 w-4 text-primary" />
      </span>
      <div className="min-w-0">
        <dt className="font-display text-xs tracking-[0.04em] text-on-surface-variant">{label}</dt>
        <dd className="text-sm font-medium text-on-surface">{children}</dd>
      </div>
    </div>
  );
}

/** Pase de turno (Figma 269:9447; estilo de la tarjeta de detalle 577:14637). */
export function BookingPass({
  appointment,
  chairNumber,
  shop,
}: {
  appointment: Appointment;
  chairNumber: number | null;
  shop: ShopInfo | null;
}) {
  const formatted = longDate.format(dateAt(appointment.date));
  const date = formatted.charAt(0).toUpperCase() + formatted.slice(1);
  const balance = balanceOf(appointment);

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col items-center gap-2 text-center">
        <CheckCircle2 aria-hidden className="h-12 w-12 text-success" />
        <h1 className="font-display text-2xl font-bold text-on-surface">¡Turno confirmado!</h1>
        <p className="text-sm text-on-surface-variant">Recibimos tu adelanto. Te esperamos.</p>
      </header>

      <section
        aria-label="Pase de turno"
        className="flex flex-col gap-5 rounded-2xl bg-surface-low p-5 shadow-lg shadow-black/30"
      >
        <div className="flex flex-col items-center gap-1 rounded-xl border border-dashed border-primary/40 bg-surface-lowest px-4 py-4 text-center">
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant">
            Código de reserva
          </p>
          <p className="font-display text-3xl font-bold tracking-[0.06em] text-primary">
            {appointment.code}
          </p>
          <p className="text-xs text-on-surface-variant">Muestra este código al llegar</p>
        </div>

        <div>
          <p className="font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">
            Servicio
          </p>
          <h2 className="font-display text-xl font-semibold text-on-surface">
            {appointment.serviceName}
          </h2>
        </div>

        <dl className="flex flex-col gap-4">
          <Row icon={Scissors} label="Barbero">
            {appointment.barberName}
            {chairNumber !== null && (
              <span className="text-on-surface-variant"> · Sillón {chairNumber}</span>
            )}
          </Row>
          <Row icon={CalendarDays} label="Fecha">
            {date}
          </Row>
          <Row icon={Clock} label="Horario">
            {formatTimeRange(appointment)}
            <span className="text-on-surface-variant"> · {appointment.durationMinutes} min</span>
          </Row>
          {shop && (
            <Row icon={MapPin} label="Ubicación">
              {shop.address}
              {shop.city && <span className="text-on-surface-variant">, {shop.city}</span>}
              <a
                href={mapsUrl(shop)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 flex w-fit items-center gap-1 font-display text-xs font-bold uppercase tracking-[0.05em] text-primary hover:underline"
              >
                Ver mapa
                <ExternalLink aria-hidden className="h-3 w-3" />
                <span className="sr-only"> (se abre en otra pestaña)</span>
              </a>
            </Row>
          )}
        </dl>

        <dl className="flex flex-col gap-2 rounded-xl bg-surface-high p-4 text-sm">
          <div className="flex justify-between text-on-surface-variant">
            <dt>Total del servicio</dt>
            <dd className="font-display font-semibold text-on-surface">
              {formatBs(appointment.price)}
            </dd>
          </div>
          <div className="flex justify-between text-on-surface-variant">
            <dt>Adelanto pagado</dt>
            <dd className="font-display font-semibold text-primary">
              − {formatBs(appointment.depositAmount)}
            </dd>
          </div>
          <div className="mt-1 flex items-end justify-between border-t border-outline-variant/40 pt-3">
            <dt>
              <span className="block font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface">
                Saldo en el salón
              </span>
              <span className="text-xs text-on-surface-variant">Se paga al finalizar el corte</span>
            </dt>
            <dd className="font-display text-2xl font-bold text-primary">{formatBs(balance)}</dd>
          </div>
        </dl>

        <p className="flex items-center gap-2 text-xs text-on-surface-variant">
          <Stamp aria-hidden className="h-4 w-4 text-primary" />
          Esta cita suma 1 corte a tu Tarjeta Grizzly.
        </p>
      </section>

      <div className="flex flex-col gap-3">
        <Link to="/citas" className={buttonVariants({ fullWidth: true })}>
          Mis Citas
        </Link>
        <Link to="/" className={buttonVariants({ variant: 'secondary', fullWidth: true })}>
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
