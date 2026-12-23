import { CalendarClock, Lock, Unlock } from 'lucide-react';
import { Button } from '@/components/ui';
import type { ProfileHour } from '@/services/barberProfileService';

/**
 * Acciones de bloqueo de horas compartidas entre `BarberProfilePage` y `AdminBarberServicesTab`:
 * - Barra contextual cuando hay una hora seleccionada (`Bloquear HH:mm solo este día` / `Desbloquear HH:mm` + `Soltar`).
 * - Botón fijo `Bloqueos recurrentes` que siempre abre las reglas semanales.
 */
export function HourBlockActions({
  hour,
  busy,
  onToggleHour,
  onClearSelection,
  onOpenRecurring,
  onOpenWeekly,
}: {
  hour: ProfileHour | null;
  busy: boolean;
  onToggleHour: (hour: ProfileHour) => void;
  onClearSelection: () => void;
  onOpenRecurring: () => void;
  onOpenWeekly?: () => void;
}) {
  const canToggle =
    hour !== null && !hour.past && (hour.state === 'free' || hour.state === 'blocked');
  const blockedLocally = hour !== null && hour.state === 'blocked' && !hour.reason;

  return (
    <div className="flex flex-col gap-2.5">
      {hour && (
        <div className="flex items-center gap-2 rounded-xl border border-primary/40 bg-surface-low p-2">
          <Button
            type="button"
            fullWidth
            disabled={busy || !canToggle || Boolean(hour.reason)}
            aria-describedby={hour.reason ? 'rule-hint' : undefined}
            onClick={() => onToggleHour(hour)}
          >
            {blockedLocally ? (
              <Unlock aria-hidden className="h-4 w-4" />
            ) : (
              <Lock aria-hidden className="h-4 w-4" />
            )}
            {blockedLocally
              ? `Desbloquear ${hour.startTime}`
              : `Bloquear ${hour.startTime} solo este día`}
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={onClearSelection}>
            Soltar
          </Button>
        </div>
      )}

      {hour?.reason && (
        <p id="rule-hint" className="text-center text-xs text-on-surface-variant">
          Bloqueada por {hour.reason}. Edítalo desde Bloqueos recurrentes.
        </p>
      )}
      {hour && (hour.state === 'booked' || hour.state === 'holding') && (
        <p role="alert" className="text-center text-xs text-error">
          {hour.state === 'booked'
            ? 'Ese horario ya tiene una cita activa; no se puede bloquear.'
            : 'Ese horario está retenido por un cliente en pago; no se puede bloquear.'}
        </p>
      )}

      <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={onOpenRecurring}>
        <Lock aria-hidden className="h-4 w-4" />
        Bloqueos recurrentes
      </Button>
      {onOpenWeekly && (
        <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={onOpenWeekly}>
          <CalendarClock aria-hidden className="h-4 w-4" />
          Mi horario semanal
        </Button>
      )}
    </div>
  );
}
