import { CircleAlert, CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { formatBookingDate, formatBs } from '@/components/booking/format';
import { BottomSheet, Button } from '@/components/ui';
import { useNow } from '@/hooks/useNow';
import { appointmentStart } from '@/services/appointmentService';
import { cancelAppointment, type CancelResult } from '@/services/bookingService';
import { CANCEL_REASONS, cancellationOutcome } from '@/services/cancellation';
import { cn } from '@/lib/cn';
import type { Appointment } from '@/types';

/** Hoja "Cancelar cita" (Figma 269:10580; cancelar-cita D3). */
export function CancelAppointmentSheet({
  appointment,
  open,
  onOpenChange,
  onCancelled,
}: {
  appointment: Appointment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCancelled: (result: CancelResult) => void;
}) {
  const now = useNow(30_000);
  const [reason, setReason] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const outcome = cancellationOutcome(appointmentStart(appointment), now);
  const deposit = formatBs(appointment.depositAmount);

  const submit = () => {
    if (!reason) return;
    setSending(true);
    setError(null);
    cancelAppointment(appointment.id, reason).then(
      (result) => {
        setSending(false);
        onCancelled(result);
      },
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof Error ? failure.message : 'No pudimos cancelar la cita.');
      },
    );
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !sending && onOpenChange(next)}
      title="¿Cancelar tu cita?"
      description={`${appointment.serviceName} con ${appointment.barberName} · ${formatBookingDate(appointment.date, appointment.startTime)}`}
    >
      <div className="flex flex-col gap-5">
        {outcome.kind === 'refund' && (
          <p className="flex gap-3 rounded-xl bg-success/10 p-4 text-sm text-on-surface">
            <CircleCheck aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-success" />
            <span>
              Cancelas con más de 2 horas de anticipación:{' '}
              <strong>te devolveremos {deposit}</strong> de tu adelanto.
            </span>
          </p>
        )}
        {outcome.kind === 'forfeit' && (
          <p className="flex gap-3 rounded-xl bg-error/10 p-4 text-sm text-on-surface">
            <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-error" />
            <span>
              Faltan 2 horas o menos para tu cita:{' '}
              <strong>perderás tu adelanto de {deposit}</strong>.
            </span>
          </p>
        )}
        {outcome.kind === 'started' && (
          <p className="flex gap-3 rounded-xl bg-error/10 p-4 text-sm text-on-surface">
            <CircleAlert aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-error" />
            La cita ya empezó; no se puede cancelar.
          </p>
        )}

        <fieldset
          className="flex flex-col gap-2.5"
          disabled={sending || outcome.kind === 'started'}
        >
          <legend className="mb-2.5 font-display text-sm font-bold text-on-surface">
            Motivo de la cancelación
          </legend>
          {CANCEL_REASONS.map((option) => (
            <label
              key={option}
              className={cn(
                'flex cursor-pointer items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                reason === option
                  ? 'border-primary bg-primary/10 text-on-surface'
                  : 'border-outline-variant/40 bg-surface-low text-on-surface-variant hover:border-outline-variant',
              )}
            >
              <input
                type="radio"
                name="cancel-reason"
                value={option}
                checked={reason === option}
                onChange={() => setReason(option)}
                className="sr-only"
              />
              {option}
              <span
                aria-hidden
                className={cn(
                  'h-4 w-4 rounded-full border-2',
                  reason === option ? 'border-primary bg-primary' : 'border-outline-variant',
                )}
              />
            </label>
          ))}
        </fieldset>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2.5">
          <Button
            fullWidth
            disabled={!reason || sending || outcome.kind === 'started'}
            onClick={submit}
          >
            {sending ? 'Cancelando…' : 'Confirmar cancelación'}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            disabled={sending}
            onClick={() => onOpenChange(false)}
          >
            Volver
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
