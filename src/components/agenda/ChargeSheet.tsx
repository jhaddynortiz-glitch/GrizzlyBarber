import { StickyNote } from 'lucide-react';
import { useState } from 'react';
import { balanceOf, formatBs } from '@/components/booking/format';
import { HaircutProfileView } from '@/components/profile/HaircutProfileView';
import { BottomSheet, Button } from '@/components/ui';
import { useClientFile } from '@/hooks/useClientFile';
import { cn } from '@/lib/cn';
import {
  BALANCE_METHOD_LABEL,
  completeAppointment,
  markNoShow,
  type BalanceMethod,
} from '@/services/agendaService';
import type { Appointment } from '@/types';
import { CouponNote } from '@/components/booking/CouponNote';

export type ChargeOutcome =
  { kind: 'completed'; rewardEarned: boolean; released: boolean } | { kind: 'no_show' };

/** Hoja "Cobro de turno" (Figma 12:14370; cobro-de-cita D5). */
export function ChargeSheet({
  appointment,
  asAdmin = false,
  onOpenChange,
  onDone,
}: {
  appointment: Appointment;
  asAdmin?: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (outcome: ChargeOutcome) => void;
}) {
  const [method, setMethod] = useState<BalanceMethod | null>(null);
  const [confirmNoShow, setConfirmNoShow] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const file = useClientFile(appointment.id, asAdmin);

  const run = <T,>(action: () => Promise<T>, done: (result: T) => void) => {
    setSending(true);
    setError(null);
    action().then(
      (result) => {
        setSending(false);
        done(result);
      },
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof Error ? failure.message : 'Ocurrió un error.');
      },
    );
  };

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !sending && onOpenChange(open)}
      title="Cobro de turno"
      description={`${appointment.clientName || 'Cliente'} · ${appointment.serviceName} · ${appointment.startTime}`}
    >
      <div className="flex flex-col gap-5">
        <CouponNote appointment={appointment} className="text-sm" />
        <dl className="flex flex-col gap-2 rounded-xl bg-surface-low p-4 text-sm">
          {appointment.basePrice !== undefined && appointment.basePrice > appointment.price && (
            <>
              <div className="flex justify-between text-on-surface-variant">
                <dt>Precio base</dt>
                <dd className="font-display line-through">{formatBs(appointment.basePrice)}</dd>
              </div>
              <div className="flex justify-between text-primary">
                <dt>Descuento cupón</dt>
                <dd className="font-display font-semibold">
                  − {formatBs(appointment.basePrice - appointment.price)}
                </dd>
              </div>
            </>
          )}
          <div className="flex justify-between text-on-surface-variant">
            <dt>Total del servicio</dt>
            <dd className="font-display font-semibold text-on-surface">
              {formatBs(appointment.price)}
            </dd>
          </div>
          <div className="flex justify-between text-tertiary">
            <dt>Abono de reserva</dt>
            <dd className="font-display font-semibold">
              {appointment.depositStatus === 'waived'
                ? 'Sin adelanto'
                : `− ${formatBs(appointment.depositAmount)}`}
            </dd>
          </div>
          <div className="mt-1 flex items-center justify-between border-t border-outline-variant/40 pt-3">
            <dt className="font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface">
              Saldo por cobrar
            </dt>
            <dd className="font-display text-2xl font-bold text-primary">
              {formatBs(balanceOf(appointment))}
            </dd>
          </div>
        </dl>

        {file && 'file' in file && (
          <section aria-label="Preferencias del cliente" className="flex flex-col gap-2">
            <p className="font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface-variant">
              Preferencias del cliente
            </p>
            <HaircutProfileView profile={file.file.haircutProfile} />
          </section>
        )}
        {appointment.clientNote && (
          <p className="flex gap-2 rounded-lg bg-surface-low px-3 py-2 text-sm text-on-surface">
            <StickyNote aria-hidden className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            {appointment.clientNote}
          </p>
        )}

        {!confirmNoShow ? (
          <>
            <fieldset className="grid grid-cols-2 gap-2.5" disabled={sending}>
              <legend className="mb-2.5 font-display text-sm font-bold text-on-surface">
                Método de cobro del saldo
              </legend>
              {(Object.keys(BALANCE_METHOD_LABEL) as BalanceMethod[]).map((value) => (
                <label
                  key={value}
                  className={cn(
                    'flex cursor-pointer items-center justify-center rounded-xl border px-3 py-3 font-display text-sm font-semibold transition-colors',
                    'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary',
                    method === value
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline-variant/40 bg-surface-low text-on-surface hover:border-outline-variant',
                  )}
                >
                  <input
                    type="radio"
                    name="balance-method"
                    value={value}
                    checked={method === value}
                    onChange={() => setMethod(value)}
                    className="sr-only"
                  />
                  {BALANCE_METHOD_LABEL[value]}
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
                disabled={!method || sending}
                onClick={() =>
                  method &&
                  run(
                    () =>
                      asAdmin
                        ? completeAppointment(appointment.id, method, true)
                        : completeAppointment(appointment.id, method),
                    (r) =>
                      onDone({
                        kind: 'completed',
                        rewardEarned: r.rewardEarned,
                        released: r.released === true,
                      }),
                  )
                }
              >
                {sending ? 'Registrando…' : 'Confirmar cobro'}
              </Button>
              <Button
                variant="secondary"
                fullWidth
                disabled={sending}
                onClick={() => setConfirmNoShow(true)}
              >
                El cliente no se presentó
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="rounded-xl bg-error/10 p-4 text-sm text-on-surface">
              ¿Confirmas que <strong>{appointment.clientName || 'el cliente'}</strong> no se
              presentó? Pierde su adelanto de {formatBs(appointment.depositAmount)}.
            </p>
            {error && (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            )}
            <Button
              fullWidth
              disabled={sending}
              onClick={() =>
                run(
                  () => (asAdmin ? markNoShow(appointment.id, true) : markNoShow(appointment.id)),
                  () => onDone({ kind: 'no_show' }),
                )
              }
            >
              {sending ? 'Registrando…' : 'Sí, no se presentó'}
            </Button>
            <Button
              variant="secondary"
              fullWidth
              disabled={sending}
              onClick={() => setConfirmNoShow(false)}
            >
              Volver
            </Button>
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
