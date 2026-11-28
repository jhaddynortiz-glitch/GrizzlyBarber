/**
 * Política de cancelación para MOSTRARLA (producto §6.4). La decisión final es del servidor
 * (functions/src/booking/cancel.ts); los casos de prueba son los mismos.
 */
export const CANCEL_REASONS = [
  'Llegaré tarde',
  'Imprevisto personal',
  'Imprevisto laboral',
  'Quiero otro servicio',
] as const;

export const REFUND_HOURS = 2;

export type CancellationOutcome =
  { kind: 'refund' | 'forfeit'; hoursBefore: number } | { kind: 'started' };

export function cancellationOutcome(start: Date, now: Date): CancellationOutcome {
  const ms = start.getTime() - now.getTime();
  if (ms <= 0) return { kind: 'started' };
  const hoursBefore = Math.round((ms / 3_600_000) * 10) / 10;
  return { kind: ms > REFUND_HOURS * 3_600_000 ? 'refund' : 'forfeit', hoursBefore };
}
