import { CalendarClock, RotateCcw, Scissors, Tag, User } from 'lucide-react';
import { BarberInitials } from '@/components/admin/barbers/BarberStatusBadge';
import { PaymentReviewPanel } from '@/components/agenda/PaymentReviewPanel';
import { formatBookingDate, formatBs } from '@/components/booking/format';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';
import type { AdminBookingRow } from '@/services/adminBookingsService';
import { cancellationText, depositText, STATUS_LABEL, STATUS_TONE } from './format';

/**
 * Tarjeta de una cita en Reservas del panel. Versión provisional (decisión 2026-12-15):
 * tarjeta de Usuarios (40-7060) con los datos de la tarjeta de cita de la Agenda (37-7392).
 */
export function BookingCard({
  booking,
  onChanged,
  onRefund,
}: {
  booking: AdminBookingRow;
  /** Tras aprobar o rechazar el QR. */
  onChanged: () => void;
  onRefund: () => void;
}) {
  const refundPending = booking.depositStatus === 'refund_pending';

  return (
    <li
      aria-label={`Cita ${booking.code ?? 'sin código'} de ${booking.clientName}`}
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-surface-low p-4',
        booking.status === 'payment_review' || refundPending
          ? 'border-primary/60'
          : 'border-outline-variant',
      )}
    >
      <div className="flex items-start gap-3">
        <BarberInitials name={booking.clientName} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-bold text-on-surface">
            {booking.clientName}
          </p>
          <p className="truncate text-xs text-on-surface-variant">
            {[booking.code, booking.source === 'walk_in' ? 'Walk-in' : null]
              .filter(Boolean)
              .join(' · ') || 'Sin código'}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 font-display text-[11px] font-bold uppercase',
            STATUS_TONE[booking.status] ?? 'bg-surface-high text-on-surface',
          )}
        >
          {STATUS_LABEL[booking.status] ?? booking.status}
        </span>
      </div>

      <dl className="flex flex-col gap-1.5 text-sm">
        <div className="flex items-center gap-2 text-on-surface">
          <CalendarClock aria-hidden className="h-4 w-4 text-primary" />
          <dt className="sr-only">Día y hora</dt>
          <dd>{formatBookingDate(booking.date, booking.startTime)}</dd>
        </div>
        <div className="flex items-center gap-2 text-on-surface">
          <Scissors aria-hidden className="h-4 w-4 text-primary" />
          <dt className="sr-only">Servicio</dt>
          <dd className="flex-1">{booking.serviceName}</dd>
          <dd className="font-display font-bold">{formatBs(booking.price)}</dd>
        </div>
        <div className="flex items-center gap-2 text-on-surface-variant">
          <User aria-hidden className="h-4 w-4 text-primary" />
          <dt className="sr-only">Barbero</dt>
          <dd>Barbero: {booking.barberName}</dd>
        </div>
        {booking.coupon && (
          <div className="flex items-center gap-2 text-on-surface-variant">
            <Tag aria-hidden className="h-4 w-4 text-primary" />
            <dt className="sr-only">Cupón</dt>
            <dd>
              Cupón {booking.coupon.code}
              {booking.coupon.label ? ` · ${booking.coupon.label}` : ''}
            </dd>
          </div>
        )}
      </dl>

      <p
        className={cn(
          'rounded-lg bg-surface px-3 py-2 text-sm',
          refundPending ? 'text-primary' : 'text-on-surface-variant',
        )}
      >
        {depositText(booking)}
      </p>

      {booking.cancellation && (
        <p className="text-sm text-on-surface-variant">{cancellationText(booking.cancellation)}</p>
      )}

      {booking.status === 'payment_review' && (
        <PaymentReviewPanel appointment={booking} asAdmin onReviewed={onChanged} />
      )}

      {refundPending && (
        <Button variant="tonal" fullWidth onClick={onRefund}>
          <RotateCcw aria-hidden className="h-4 w-4" />
          Marcar devolución como hecha
        </Button>
      )}
    </li>
  );
}
