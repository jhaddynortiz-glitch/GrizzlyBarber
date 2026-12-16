import { Ban, CheckCircle2, Phone, Sparkles, StickyNote } from 'lucide-react';
import { cancellationNote, depositLabel } from '@/components/appointments/cancelledLabels';
import { balanceOf, formatBs } from '@/components/booking/format';
import { formatTimeRange } from '@/components/home/format';
import { Badge, Button } from '@/components/ui';
import { appointmentStart } from '@/services/appointmentService';
import { PaymentReviewPanel } from './PaymentReviewPanel';
import { BALANCE_METHOD_LABEL, type BalanceMethod } from '@/services/agendaService';
import { formatPhone } from '@/lib/phone';
import type { Appointment } from '@/types';
import { CouponNote } from '@/components/booking/CouponNote';

/** Cita en la agenda: pendiente, finalizada o cancelada (Figma 577:7141 / 577:7546 / 577:8353). */
export function AgendaAppointmentCard({
  appointment,
  now,
  onCharge,
  onViewFile,
  onCancel,
}: {
  appointment: Appointment;
  now: Date;
  onCharge: (appointment: Appointment) => void;
  onViewFile: (appointment: Appointment) => void;
  onCancel: (appointment: Appointment) => void;
}) {
  const { status } = appointment;
  const review = status === 'payment_review';
  const cancelled = status === 'cancelled' || status === 'no_show';
  return (
    <article
      aria-label={`${appointment.startTime} ${appointment.clientName || 'Cliente'}`}
      className="flex flex-col gap-3 rounded-xl bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-sm font-bold text-primary">
            {formatTimeRange(appointment)}
          </p>
          <p className="font-display text-lg font-semibold text-on-surface">
            {appointment.clientName || 'Cliente'}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {status === 'confirmed' && <Badge variant="pending">Pendiente</Badge>}
          {review && <Badge variant="featured">Por verificar</Badge>}
          {appointment.source === 'walk_in' && (
            <span className="font-display text-[10px] font-bold uppercase tracking-[0.06em] text-on-surface-variant">
              Walk-in
            </span>
          )}
          {status === 'completed' && <Badge variant="completed">Finalizado</Badge>}
          {status === 'cancelled' && <Badge variant="cancelled">Cancelado</Badge>}
          {status === 'no_show' && <Badge variant="cancelled">No se presentó</Badge>}
          {appointment.firstVisit && (
            <span className="flex items-center gap-1 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-tertiary">
              <Sparkles aria-hidden className="h-3 w-3" />
              1ª vez
            </span>
          )}
        </div>
      </div>

      <p className="text-sm text-on-surface-variant">
        {appointment.serviceName} · {appointment.durationMinutes} min
      </p>
      <CouponNote appointment={appointment} />

      {appointment.clientPhone && !cancelled && (
        <a
          href={`tel:${appointment.clientPhone}`}
          className="flex w-fit items-center gap-2 text-sm text-on-surface hover:text-primary"
        >
          <Phone aria-hidden className="h-4 w-4 text-primary" />
          {formatPhone(appointment.clientPhone)}
        </a>
      )}

      {appointment.clientNote && (
        <p className="flex gap-2 rounded-lg bg-surface-low px-3 py-2 text-sm text-on-surface">
          <StickyNote aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          {appointment.clientNote}
        </p>
      )}

      {review && <PaymentReviewPanel appointment={appointment} />}

      {status === 'confirmed' && (
        <>
          <p className="flex justify-between rounded-lg bg-surface-low px-3 py-2 text-sm">
            <span className="text-on-surface-variant">
              {appointment.depositStatus === 'waived'
                ? 'Sin adelanto'
                : `Abonó ${formatBs(appointment.depositAmount)}`}
            </span>
            <span className="font-display font-bold text-primary">
              Saldo {formatBs(balanceOf(appointment))}
            </span>
          </p>
          <Button variant="tonal" fullWidth onClick={() => onViewFile(appointment)}>
            Ver ficha
          </Button>
          {appointmentStart(appointment).getTime() <= now.getTime() ? (
            <Button fullWidth onClick={() => onCharge(appointment)}>
              Finalizar y cobrar
            </Button>
          ) : (
            <div className="flex flex-col gap-1">
              <Button fullWidth disabled aria-describedby={`charge-${appointment.id}`}>
                Finalizar y cobrar
              </Button>
              <p
                id={`charge-${appointment.id}`}
                className="text-center text-[11px] text-on-surface-variant"
              >
                Disponible desde las {appointment.startTime}.
              </p>
            </div>
          )}
          <Button
            variant="secondary"
            fullWidth
            className="text-error"
            onClick={() => onCancel(appointment)}
          >
            Cancelar cita
          </Button>
        </>
      )}

      {status === 'completed' && (
        <>
          <p className="flex items-center gap-2 text-sm text-success">
            <CheckCircle2 aria-hidden className="h-4 w-4" />
            Cobrado {formatBs(appointment.price)}
            {appointment.balancePaymentMethod && (
              <span className="text-on-surface-variant">
                {' '}
                · saldo:{' '}
                {BALANCE_METHOD_LABEL[appointment.balancePaymentMethod as BalanceMethod] ??
                  appointment.balancePaymentMethod}
              </span>
            )}
          </p>
          <Button variant="secondary" fullWidth onClick={() => onViewFile(appointment)}>
            Ver ficha
          </Button>
        </>
      )}

      {cancelled && (
        <>
          {appointment.cancellation && (
            <p className="text-xs text-on-surface-variant">
              <span className="font-semibold text-on-surface">
                {appointment.cancellation.reason}
              </span>
              {' · '}
              {cancellationNote(appointment.cancellation, 'barber')}
            </p>
          )}
          <p className="flex items-center gap-2 text-sm text-on-surface-variant">
            <Ban aria-hidden className="h-4 w-4" />
            {depositLabel(appointment).text}
          </p>
        </>
      )}
    </article>
  );
}
