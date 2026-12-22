/** Textos de la pestaña Canceladas (mis-citas-canceladas D3). */
import { formatBs } from '@/components/booking/format';
import type { Appointment } from '@/types';

export function statusLabel(a: Pick<Appointment, 'status' | 'cancellation'>): string {
  if (a.status === 'expired') return 'Tiempo agotado';
  if (a.status === 'no_show') return 'No asistió';
  // Salió del paso 4 sin pagar (liberar-horario-al-salir-del-pago D5).
  if (a.cancellation?.released) return 'Liberada por ti';
  if (a.cancellation?.by === 'barber') return 'Cancelada por la barbería';
  return 'Cancelada';
}

export type DepositTone = 'refund' | 'lost' | 'none';

export function depositLabel(
  a: Pick<Appointment, 'status' | 'depositStatus' | 'depositAmount' | 'cancellation'>,
): {
  text: string;
  tone: DepositTone;
} {
  const amount = formatBs(a.depositAmount);
  // Un pago tardío deja la cita vencida con el adelanto por devolver (flujo-qr D4).
  if (a.depositStatus === 'refund_pending') {
    return { text: `Devolución en proceso · ${amount}`, tone: 'refund' };
  }
  if (a.depositStatus === 'refunded') {
    return {
      text:
        a.cancellation?.by === 'barber'
          ? `Adelanto devuelto por la barbería · ${amount}`
          : `Adelanto devuelto · ${amount}`,
      tone: 'refund',
    };
  }
  if (a.status === 'expired' || a.depositStatus === 'pending') {
    return { text: 'Sin cobro', tone: 'none' };
  }
  if (a.depositStatus === 'waived') return { text: 'Sin adelanto', tone: 'none' };
  if (a.depositStatus === 'rejected') return { text: 'Pago no verificado', tone: 'lost' };
  return { text: `Adelanto perdido · ${amount}`, tone: 'lost' };
}

/** "cancelada con 72 h de anticipación" · "con 45 min" */
export function noticeLabel(hoursBefore: number): string {
  if (hoursBefore < 1) return `cancelada con ${Math.round(hoursBefore * 60)} min de anticipación`;
  const hours = Number.isInteger(hoursBefore) ? hoursBefore : hoursBefore.toFixed(1);
  return `cancelada con ${hours} h de anticipación`;
}

/** Nota de la cancelación según quién la ve: anticipación (cliente) o quién canceló (barbero). */
export function cancellationNote(
  c: NonNullable<Appointment['cancellation']>,
  viewer: 'client' | 'barber',
): string {
  if (c.released) return 'liberaste el horario antes de pagar';
  if (c.by === 'barber')
    return viewer === 'barber' ? 'cancelada por ti' : 'cancelada por la barbería';
  return noticeLabel(c.hoursBefore);
}
