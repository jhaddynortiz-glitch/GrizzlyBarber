/** Textos de Reservas del panel (reservas-y-cancelaciones D3). */
import { formatBs } from '@/components/booking/format';
import type { AdminBookingRow } from '@/services/adminBookingsService';

export const STATUS_LABEL: Record<string, string> = {
  payment_review: 'Por verificar',
  confirmed: 'Confirmada',
  completed: 'Finalizada',
  cancelled: 'Cancelada',
  no_show: 'No llegó',
  expired: 'Pago tardío',
};

/** Clases del chip de estado (solo tokens). */
export const STATUS_TONE: Record<string, string> = {
  payment_review: 'bg-primary/15 text-primary',
  confirmed: 'bg-surface-high text-on-surface',
  completed: 'bg-success/15 text-success',
  cancelled: 'bg-error/15 text-error',
  no_show: 'bg-error/15 text-error',
  expired: 'bg-error/15 text-error',
};

export function depositText(
  row: Pick<AdminBookingRow, 'depositStatus' | 'depositAmount' | 'status'>,
): string {
  const amount = formatBs(row.depositAmount);
  switch (row.depositStatus) {
    case 'paid':
      return `Adelanto pagado · ${amount}`;
    case 'pending':
      return row.status === 'payment_review' ? `Adelanto por verificar · ${amount}` : 'Sin cobro';
    case 'refund_pending':
      return `Devolución pendiente · ${amount}`;
    case 'refunded':
      return `Adelanto devuelto · ${amount}`;
    case 'forfeited':
      return `Adelanto perdido · ${amount}`;
    case 'waived':
      return 'Sin adelanto';
    case 'rejected':
      return 'Pago no verificado';
    default:
      return 'Sin cobro';
  }
}

/** "Cancelada por el cliente · 5 h antes · Salud". */
export function cancellationText(c: NonNullable<AdminBookingRow['cancellation']>): string {
  const who = c.by === 'barber' ? 'Cancelada por el barbero' : 'Cancelada por el cliente';
  const when = c.hoursBefore !== null && c.by === 'client' ? `${c.hoursBefore} h antes` : null;
  return [who, when, c.reason].filter(Boolean).join(' · ');
}
