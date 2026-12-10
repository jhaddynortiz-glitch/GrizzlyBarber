import { BottomSheet, Button } from '@/components/ui';

export interface LeavePaymentSheetProps {
  open: boolean;
  /** Liberando el horario en el servidor. */
  releasing: boolean;
  error: string | null;
  onStay: () => void;
  onLeave: () => void;
}

/**
 * Aviso al salir del paso 4 con el horario retenido.
 * Diseño: openspec/changes/liberar-horario-al-salir-del-pago/design.md D3.
 * Cerrar el panel (X, Escape, toque fuera) equivale a "Quedarme".
 */
export function LeavePaymentSheet({
  open,
  releasing,
  error,
  onStay,
  onLeave,
}: LeavePaymentSheetProps) {
  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => !next && !releasing && onStay()}
      title="¿Salir del pago?"
      description="Si sales de este paso, perderás el horario reservado."
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-2.5">
          <Button fullWidth onClick={onStay} disabled={releasing}>
            Quedarme
          </Button>
          <Button variant="secondary" fullWidth loading={releasing} onClick={onLeave}>
            Salir y liberar horario
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
