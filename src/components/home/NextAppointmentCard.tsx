import { CalendarCheck, CalendarDays, Clock, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui';
import type { Appointment } from '@/types';
import { formatAppointmentDate, formatTimeRange } from './format';
import type { Section } from './useHomeData';

function Detail({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon aria-hidden className="h-4 w-4 text-on-surface-variant" />
      <div>
        <p className="font-display text-[10px] font-bold leading-[14px] tracking-[0.08em] text-on-surface-variant">
          {label}
        </p>
        <p className="font-display text-xs font-semibold leading-4 tracking-[0.06em] text-on-surface">
          {value}
        </p>
      </div>
    </div>
  );
}

function AppointmentBody({ appointment }: { appointment: Appointment }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl bg-surface p-4 shadow-lg shadow-black/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-medium leading-[26px] text-on-surface">
            {appointment.serviceName}
          </p>
          <p className="text-xs text-on-surface-variant">Barbero: {appointment.barberName}</p>
        </div>
        <p className="shrink-0 font-display text-2xl font-bold text-primary">
          {appointment.price} Bs
        </p>
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-lg p-2">
        <Detail icon={CalendarDays} label="Fecha" value={formatAppointmentDate(appointment)} />
        <Detail icon={Clock} label="Horario" value={formatTimeRange(appointment)} />
      </div>
      <Link to="/citas" className={buttonVariants({ fullWidth: true })}>
        Ver detalles
        <ListChecks aria-hidden className="h-4 w-4" />
      </Link>
    </div>
  );
}

/**
 * "Tu Próximo Turno Confirmado" (Figma 426:14704 · citas-cliente). Toda la sección aparece solo
 * cuando el cliente tiene un turno confirmado; sin turno, cargando o con error no se muestra
 * (inicio-proximo-turno).
 */
export function NextAppointmentCard({ section }: { section: Section<Appointment | null> }) {
  if (section.status !== 'ready' || !section.data) return null;
  return (
    <section aria-labelledby="next-title" className="flex flex-col gap-3">
      <h2
        id="next-title"
        className="flex items-center gap-2 font-display text-base font-semibold text-on-surface"
      >
        <CalendarCheck aria-hidden className="h-4 w-4 text-primary" />
        Tu Próximo Turno Confirmado
      </h2>
      <AppointmentBody appointment={section.data} />
    </section>
  );
}
