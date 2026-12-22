import { CheckCircle2, FileImage, XCircle } from 'lucide-react';
import { useState } from 'react';
import { formatBs } from '@/components/booking/format';
import { Button } from '@/components/ui';
import { reviewPayment } from '@/services/agendaService';
import { receiptUrl } from '@/services/bookingService';
import type { Appointment } from '@/types';

/**
 * Cita "Por verificar" (pago-qr-estatico-bnb D4): lo que informó el cliente, su comprobante y
 * Confirmar / Rechazar. La tarjeta se actualiza en vivo al cambiar el estado.
 */
export function PaymentReviewPanel({
  appointment,
  asAdmin = false,
  onReviewed,
}: {
  appointment: Pick<Appointment, 'id' | 'depositAmount' | 'paymentReport'>;
  /** Desde el panel de administración (Reservas): audita como admin. */
  asAdmin?: boolean;
  /** Tras confirmar o rechazar (la agenda no lo necesita: se actualiza en vivo). */
  onReviewed?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const report = appointment.paymentReport;
  // La agenda del barbero llama igual que antes; el panel admin audita como admin.
  const review = (approve: boolean) =>
    asAdmin ? reviewPayment(appointment.id, approve, true) : reviewPayment(appointment.id, approve);

  const run = (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    action().then(
      () => setBusy(false),
      (failure: unknown) => {
        setBusy(false);
        setError(failure instanceof Error ? failure.message : 'Ocurrió un error.');
      },
    );
  };

  const openReceipt = () => {
    if (!report?.receiptPath) return;
    // La pestaña se abre antes de esperar la URL para que el navegador no la bloquee.
    const tab = window.open('', '_blank');
    run(() =>
      receiptUrl(report.receiptPath!).then(
        (url) => {
          if (tab) tab.location.href = url;
          else window.location.href = url;
        },
        (failure: unknown) => {
          tab?.close();
          throw failure instanceof Error ? new Error('No pudimos abrir el comprobante.') : failure;
        },
      ),
    );
  };

  return (
    <section
      aria-label="Pago por verificar"
      className="flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3"
    >
      <p className="text-sm text-on-surface">
        El cliente informó el pago de{' '}
        <strong className="text-primary">{formatBs(appointment.depositAmount)}</strong> con el QR.
        Revisa tu cuenta antes de confirmar.
      </p>
      {report?.reference && (
        <p className="text-sm text-on-surface-variant">
          Referencia: <span className="font-semibold text-on-surface">{report.reference}</span>
        </p>
      )}
      {report?.receiptPath ? (
        <Button variant="tonal" fullWidth disabled={busy} onClick={openReceipt}>
          <FileImage aria-hidden className="h-4 w-4" />
          Ver comprobante
        </Button>
      ) : (
        <p className="text-xs text-on-surface-variant">Sin foto del comprobante.</p>
      )}
      {confirmReject ? (
        <div role="alert" className="flex flex-col gap-2 rounded-lg bg-error/10 p-3">
          <p className="text-sm text-on-surface">
            ¿Rechazar el pago? La cita se cancela como &quot;Pago no verificado&quot; y el horario
            queda libre.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" disabled={busy} onClick={() => setConfirmReject(false)}>
              Volver
            </Button>
            <Button
              variant="secondary"
              className="text-error"
              disabled={busy}
              onClick={() => run(() => review(false).then(onReviewed))}
            >
              Sí, rechazar
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="secondary"
            className="text-error"
            disabled={busy}
            onClick={() => setConfirmReject(true)}
          >
            <XCircle aria-hidden className="h-4 w-4" />
            Rechazar
          </Button>
          <Button disabled={busy} onClick={() => run(() => review(true).then(onReviewed))}>
            <CheckCircle2 aria-hidden className="h-4 w-4" />
            Confirmar pago
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
    </section>
  );
}
