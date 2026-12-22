import { useState } from 'react';
import { formatBs } from '@/components/booking/format';
import { BottomSheet, Button } from '@/components/ui';
import { markRefundDone, type AdminBookingRow } from '@/services/adminBookingsService';

/**
 * Confirma "Marcar devolución como hecha" (reservas-y-cancelaciones D3): no se puede deshacer.
 * Cómo se devolvió el dinero queda fuera de la app (§11.1).
 */
export function RefundConfirmSheet({
  booking,
  onClose,
  onDone,
}: {
  booking: AdminBookingRow | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = () => {
    if (!booking) return;
    setSaving(true);
    setError(null);
    markRefundDone(booking.id).then(
      () => {
        setSaving(false);
        onDone();
      },
      (failure: unknown) => {
        setSaving(false);
        setError(failure instanceof Error ? failure.message : 'Ocurrió un error.');
      },
    );
  };

  return (
    <BottomSheet
      open={booking !== null}
      onOpenChange={(open) => !open && !saving && (setError(null), onClose())}
      title="¿Ya devolviste el adelanto?"
      description={
        booking
          ? `Confirma que la barbería devolvió ${formatBs(booking.depositAmount)} a ${booking.clientName}. El cliente verá "Adelanto devuelto" y no se puede deshacer.`
          : undefined
      }
    >
      <div className="flex flex-col gap-3">
        {error && (
          <p role="alert" className="rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
            {error}
          </p>
        )}
        <Button fullWidth onClick={confirm} loading={saving} disabled={saving}>
          Sí, marcar como devuelta
        </Button>
        <Button variant="secondary" fullWidth onClick={onClose} disabled={saving}>
          Cancelar
        </Button>
      </div>
    </BottomSheet>
  );
}
