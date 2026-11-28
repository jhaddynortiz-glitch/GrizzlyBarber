import { CalendarDays, User } from 'lucide-react';
import { formatBookingDate, formatBs as bs } from './format';

/** "Resumen de cita" del paso 4 (Figma 269:8773). */
export function BookingSummary({
  serviceName,
  barberName,
  date,
  startTime,
  price,
  deposit,
}: {
  serviceName: string;
  barberName: string;
  date: string;
  startTime: string;
  price: number;
  deposit: number;
}) {
  return (
    <section
      aria-labelledby="summary-title"
      className="flex flex-col gap-4 rounded-2xl bg-surface-low p-4"
    >
      <div>
        <p className="font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">
          Resumen de cita
        </p>
        <h2 id="summary-title" className="font-display text-2xl font-semibold text-on-surface">
          {serviceName}
        </h2>
      </div>
      <dl className="grid grid-cols-2 gap-3">
        <div className="flex gap-2">
          <User aria-hidden className="mt-0.5 h-4 w-4 text-primary" />
          <div>
            <dt className="font-display text-xs text-on-surface-variant">Barbero</dt>
            <dd className="text-sm font-medium text-on-surface">{barberName}</dd>
          </div>
        </div>
        <div className="flex gap-2">
          <CalendarDays aria-hidden className="mt-0.5 h-4 w-4 text-primary" />
          <div>
            <dt className="font-display text-xs text-on-surface-variant">Fecha y Hora</dt>
            <dd className="text-sm font-medium text-on-surface">
              {formatBookingDate(date, startTime)}
            </dd>
          </div>
        </div>
      </dl>
      <div className="flex items-end justify-between gap-3 rounded-lg bg-surface-high px-3.5 py-3">
        <div>
          <p className="font-display text-xs tracking-[0.04em] text-on-surface-variant">
            Costo Total Servicio
          </p>
          <p className="font-display text-lg font-bold text-on-surface">{bs(price)}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-full bg-primary-muted px-2 py-0.5 font-display text-[10px] font-semibold text-on-primary-muted">
            Reserva (20%)
          </span>
          <p className="font-display text-lg font-bold text-primary">{bs(deposit)}</p>
        </div>
      </div>
    </section>
  );
}
