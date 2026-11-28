import { Ban, CircleCheck, CircleMinus } from 'lucide-react';
import { formatBookingDate } from '@/components/booking/format';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { Appointment } from '@/types';
import { cancellationNote, depositLabel, statusLabel } from './cancelledLabels';

const TONE = {
  refund: { icon: CircleCheck, className: 'text-success' },
  lost: { icon: Ban, className: 'text-error' },
  none: { icon: CircleMinus, className: 'text-on-surface-variant' },
} as const;

/** Cita cancelada, expirada o inasistencia (Figma 269:10470; mis-citas-canceladas D4). */
export function CancelledAppointmentCard({ appointment }: { appointment: Appointment }) {
  const deposit = depositLabel(appointment);
  const { icon: Icon, className } = TONE[deposit.tone];
  return (
    <article
      aria-label={`${appointment.serviceName}, ${statusLabel(appointment)}`}
      className="flex flex-col gap-3 rounded-2xl bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-base font-semibold text-on-surface">
            {appointment.serviceName}
          </p>
          <p className="text-xs text-on-surface-variant">Barbero: {appointment.barberName}</p>
        </div>
        <Badge variant="cancelled">{statusLabel(appointment)}</Badge>
      </div>
      <p className="font-display text-sm text-on-surface">
        {formatBookingDate(appointment.date, appointment.startTime)}
        {appointment.code && <span className="text-on-surface-variant"> · {appointment.code}</span>}
      </p>
      {appointment.cancellation && (
        <p className="text-xs text-on-surface-variant">
          <span className="font-semibold text-on-surface">{appointment.cancellation.reason}</span>
          {' · '}
          {cancellationNote(appointment.cancellation, 'client')}
        </p>
      )}
      <p
        className={cn(
          'flex items-center gap-2 rounded-lg bg-surface-low px-3 py-2 text-sm font-medium',
          className,
        )}
      >
        <Icon aria-hidden className="h-4 w-4 shrink-0" />
        {deposit.text}
      </p>
    </article>
  );
}
