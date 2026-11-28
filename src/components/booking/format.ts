/** Formatos de la reserva. */
import { dateAt } from '@/services/availabilityService';

const shortDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** "Jue 24 Oct · 16:30" */
export function formatBookingDate(date: string, startTime: string): string {
  const parts = shortDate
    .formatToParts(dateAt(date))
    .filter((p) => p.type !== 'literal')
    .map((p) => p.value.replace('.', ''))
    .map((v) => v.charAt(0).toUpperCase() + v.slice(1));
  return `${parts.join(' ')} · ${startTime}`;
}

/** "Bs 10" · "Bs 12.50" */
export const formatBs = (amount: number) =>
  `Bs ${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

/** Saldo a pagar en el salón: precio − adelanto (nunca negativo). */
export const balanceOf = (a: { price: number; depositAmount: number }) =>
  Math.max(0, a.price - a.depositAmount);
