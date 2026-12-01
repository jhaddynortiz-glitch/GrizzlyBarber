import { formatBookingDate, formatBs } from '@/components/booking/format';
import { Badge, Button, Tag } from '@/components/ui';
import type { Appointment } from '@/types';
import { Stars } from './Stars';
import { CouponNote } from '@/components/booking/CouponNote';

/** Cita completada con su valoración o "Valorar corte" (Figma 269:10382). */
export function CompletedAppointmentCard({
  appointment,
  onRate,
}: {
  appointment: Appointment;
  onRate: () => void;
}) {
  const { rating } = appointment;
  return (
    <article
      aria-label={`${appointment.serviceName}, completada`}
      className="flex flex-col gap-3 rounded-2xl bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-on-surface">
            {appointment.serviceName}
          </p>
          <p className="text-xs text-on-surface-variant">Barbero: {appointment.barberName}</p>
          <CouponNote appointment={appointment} className="mt-0.5" />
        </div>
        <Badge variant="completed">Completada</Badge>
      </div>
      <p className="flex justify-between font-display text-sm text-on-surface">
        <span>{formatBookingDate(appointment.date, appointment.startTime)}</span>
        <span className="font-semibold text-primary">{formatBs(appointment.price)}</span>
      </p>
      {rating ? (
        <div className="flex flex-col gap-2 rounded-lg bg-surface-low p-3">
          <Stars value={rating.stars} />
          {rating.highlights.length > 0 && (
            <ul aria-label="Lo más destacado" className="flex flex-wrap gap-1.5">
              {rating.highlights.map((h) => (
                <li key={h}>
                  <Tag>{h}</Tag>
                </li>
              ))}
            </ul>
          )}
          {rating.comment && (
            <p className="text-sm italic text-on-surface-variant">“{rating.comment}”</p>
          )}
        </div>
      ) : (
        <Button fullWidth onClick={onRate}>
          Valorar corte
        </Button>
      )}
    </article>
  );
}
