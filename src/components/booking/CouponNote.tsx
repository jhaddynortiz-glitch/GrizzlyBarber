import { Ticket } from 'lucide-react';
import { blockEnd, couponNote } from '@/lib/coupon';
import { cn } from '@/lib/cn';
import type { Appointment } from '@/types';

/**
 * "2 personas · 10:00 – 12:00" o "+ Lavado con masaje (cupón)" en las tarjetas de la cita
 * (cupones-y-promociones D6). No muestra nada sin cupón.
 */
export function CouponNote({
  appointment,
  className,
}: {
  appointment: Pick<Appointment, 'coupon' | 'startTime' | 'extraSlots'>;
  className?: string;
}) {
  const note = couponNote(appointment.coupon);
  if (!note) return null;
  const extra = appointment.extraSlots ?? [];
  return (
    <p
      className={cn(
        'flex items-center gap-1.5 font-display text-xs font-semibold text-primary',
        className,
      )}
    >
      <Ticket aria-hidden className="h-3.5 w-3.5 shrink-0" />
      {note}
      {extra.length > 0 &&
        ` · ${appointment.startTime} – ${blockEnd(appointment.startTime, extra)}`}
    </p>
  );
}
