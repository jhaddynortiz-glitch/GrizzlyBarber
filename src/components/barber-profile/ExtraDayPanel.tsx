import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { Button, Toggle } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import type { ProfileDay } from '@/services/barberProfileService';
import type { WorkHours } from '@/types';

const pad = (n: number) => String(n).padStart(2, '0');
const label = (h: number) => `${pad(h)}:00`;
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 … 23:00
const DEFAULT: WorkHours = { start: 10, end: 20 };

const selectClass = cn(
  'h-12 w-full rounded-lg border border-outline-variant bg-surface-low px-3 font-display text-base text-on-surface',
  focusRing,
);

/**
 * Día de descanso: desactivado por defecto, con la opción de habilitarlo para una eventualidad
 * (por ejemplo, un reemplazo) con su horario, solo esa fecha (dia-extra-barbero D3).
 */
export function ExtraDayPanel({
  day,
  busy,
  onSave,
}: {
  day: ProfileDay;
  busy: boolean;
  onSave: (hours: WorkHours | null) => void;
}) {
  const [draft, setDraft] = useState<WorkHours | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);
  const extra = day.extra;

  const toggle = (on: boolean) => {
    setConfirmOff(false);
    if (on) {
      setDraft(DEFAULT);
      return;
    }
    setDraft(null);
    if (!extra) return;
    if (day.confirmed.length > 0) {
      setConfirmOff(true);
      return;
    }
    onSave(null);
  };

  const valid = draft !== null && draft.start < draft.end;

  return (
    <>
      <Toggle
        label="Trabajar este día"
        description={
          extra
            ? `Atiendes de ${label(extra.start)} a ${label(extra.end)} solo este día.`
            : 'Descansas este día. Actívalo para una eventualidad, como un reemplazo.'
        }
        checked={Boolean(extra) || draft !== null}
        disabled={busy}
        onCheckedChange={toggle}
      />
      {draft && !extra && (
        <form
          aria-label="Horario del día extra"
          className="flex flex-col gap-3 rounded-xl bg-surface-low p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid) return;
            onSave(draft);
            setDraft(null);
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Desde
              <select
                className={selectClass}
                value={draft.start}
                disabled={busy}
                onChange={(e) => setDraft({ ...draft, start: Number(e.target.value) })}
              >
                {HOURS.slice(0, -1).map((h) => (
                  <option key={h} value={h}>
                    {label(h)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-on-surface-variant">
              Hasta
              <select
                className={selectClass}
                value={draft.end}
                disabled={busy}
                onChange={(e) => setDraft({ ...draft, end: Number(e.target.value) })}
              >
                {HOURS.slice(1).map((h) => (
                  <option key={h} value={h}>
                    {label(h)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!valid && (
            <p className="text-xs text-error">La hora de fin debe ser después del inicio.</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setDraft(null)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || !valid}>
              Habilitar día
            </Button>
          </div>
        </form>
      )}
      {confirmOff && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl bg-error/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-on-surface">
            <AlertTriangle aria-hidden className="h-4 w-4 text-error" />
            Este día tiene{' '}
            {day.confirmed.length === 1
              ? '1 cita confirmada'
              : `${day.confirmed.length} citas confirmadas`}
          </p>
          <p className="text-on-surface-variant">
            No se cancelan: debes atenderlas igual. Solo dejarán de ofrecerse las horas libres.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              disabled={busy}
              onClick={() => {
                setConfirmOff(false);
                onSave(null);
              }}
            >
              Desactivar igual
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setConfirmOff(false)}>
              Volver
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
