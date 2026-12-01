import { ArrowRight, ImagePlus, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { formatBs } from '@/components/booking/format';
import { Button, TextField } from '@/components/ui';
import { reportPayment } from '@/services/bookingService';

/**
 * "Ya pagué" del QR estático (pago-qr-estatico-bnb D3): referencia y comprobante opcionales.
 * Al enviarse, la cita queda "Por verificar".
 */
export function ReportPaymentForm({
  uid,
  appointmentId,
  amount,
}: {
  uid: string;
  appointmentId: string;
  amount: number;
}) {
  const [open, setOpen] = useState(false);
  const [reference, setReference] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <Button fullWidth onClick={() => setOpen(true)}>
        Ya pagué
        <ArrowRight aria-hidden className="h-4 w-4" />
      </Button>
    );
  }

  const submit = () => {
    setSending(true);
    setError(null);
    reportPayment({ uid, appointmentId, reference, receipt }).then(
      () => setSending(false),
      (failure: unknown) => {
        setSending(false);
        setError(failure instanceof Error ? failure.message : 'Ocurrió un error.');
      },
    );
  };

  return (
    <section
      aria-label="Informar el pago"
      className="flex flex-col gap-4 rounded-2xl bg-surface-low p-5"
    >
      <div>
        <h2 className="font-display text-base font-bold text-on-surface">
          Confirma tu pago de {formatBs(amount)}
        </h2>
        <p className="text-xs text-on-surface-variant">
          Tu barbero lo verificará y tu cita quedará confirmada. Ambos datos son opcionales, pero
          ayudan a ubicar tu depósito.
        </p>
      </div>
      <TextField
        label="N.º de operación o nombre de quien pagó"
        optional
        value={reference}
        maxLength={80}
        onChange={(e) => setReference(e.target.value)}
        disabled={sending}
      />
      <div className="flex flex-col gap-2">
        <span className="font-display text-xs font-bold uppercase tracking-[0.06em] text-on-surface-variant">
          Comprobante <span className="font-normal normal-case">(opcional)</span>
        </span>
        {receipt ? (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-surface-high px-3 py-2 text-sm text-on-surface">
            <span className="truncate">{receipt.name}</span>
            <button
              type="button"
              aria-label="Quitar comprobante"
              disabled={sending}
              onClick={() => setReceipt(null)}
              className="text-on-surface-variant hover:text-on-surface"
            >
              <X aria-hidden className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-outline-variant px-3 py-3 text-sm text-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary">
            <ImagePlus aria-hidden className="h-4 w-4" />
            Adjuntar foto o captura
            <input
              type="file"
              accept="image/*"
              aria-label="Adjuntar comprobante"
              className="sr-only"
              disabled={sending}
              onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      <Button fullWidth disabled={sending} onClick={submit}>
        {sending ? (
          <>
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
            Enviando…
          </>
        ) : (
          'Enviar y esperar verificación'
        )}
      </Button>
    </section>
  );
}
