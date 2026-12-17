import { HandCoins } from 'lucide-react';
import { useState } from 'react';
import { formatBs } from '@/components/booking/format';
import { BottomSheet, Button, Checkbox } from '@/components/ui';
import { cn } from '@/lib/cn';
import { BARBER_CANCEL_REASONS, cancelByBarber } from '@/services/agendaService';
import type { Appointment } from '@/types';

/** Hoja "Cancelar cita" del barbero (cancelar-cita-pendiente D2). */
export function BarberCancelSheet({
  appointment,
  asAdmin = false,
  onOpenChange,
  onDone,
}: {
  appointment: Appointment;
  asAdmin?: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (result: { refundedAmount: number }) => void;
}) {
  const [reason, setReason] = useState<string | null>(null);
  const [returned, setReturned] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasDeposit = appointment.depositStatus === 'paid' && appointment.depositAmount > 0;
  const deposit = formatBs(appointment.depositAmount);

  const submit = () => {
    if (!reason) return;
    setSending(true);
    setError(null);
    cancelByBarber({
      appointmentId: appointment.id,
      reason,
      depositReturned: returned,
      ...(asAdmin ? { asAdmin: true } : {}),
    }).then(
      (result) => {
        setSending(false);
        onDone(result);
      },
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof Error ? failure.message : 'No pudimos cancelar la cita.');
      },
    );
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !sending && onOpenChange(open)}
      title="Cancelar cita"
      description={`${appointment.clientName || 'Cliente'} · ${appointment.serviceName} · ${appointment.startTime}`}
    >
      <div className="flex flex-col gap-5">
        <fieldset className="flex flex-col gap-2.5" disabled={sending}>
          <legend className="mb-2.5 font-display text-sm font-bold text-on-surface">Motivo</legend>
          {BARBER_CANCEL_REASONS.map((option) => (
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
                name="barber-cancel-reason"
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

        {hasDeposit ? (
          <div className="flex flex-col gap-3 rounded-xl bg-surface-low p-4">
            <p className="flex gap-3 text-sm text-on-surface">
              <HandCoins aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <span>
                El cliente pagó <strong>{deposit}</strong> de adelanto. Devuélveselo en físico; la
                app no hace el reembolso.
              </span>
            </p>
            <Checkbox
              label={`Devolveré el adelanto de ${deposit} en físico`}
              checked={returned}
              onCheckedChange={setReturned}
              disabled={sending}
            />
          </div>
        ) : (
          <p className="text-sm text-on-surface-variant">
            Esta cita no tiene adelanto que devolver.
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <div className="flex flex-col gap-2.5">
          <Button
            fullWidth
            disabled={!reason || (hasDeposit && !returned) || sending}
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
