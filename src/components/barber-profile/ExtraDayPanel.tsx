import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { Button, Toggle } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { conflictsOutsideHours, type ProfileDay } from '@/services/barberProfileService';
import type { WorkHours } from '@/types';

const pad = (n: number) => String(n).padStart(2, '0');
const label = (h: number) => `${pad(h)}:00`;
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 … 23:00
const DEFAULT: WorkHours = { start: 10, end: 20 };

const selectClass = cn(
  'h-12 w-full rounded-lg border border-outline-variant bg-surface-low px-3 font-display text-base text-on-surface',
  focusRing,
);

type PendingConfirm = { kind: 'off' } | { kind: 'trim'; hours: WorkHours | null };

/**
 * Panel unificado de disponibilidad diaria (switch `Trabajar este día` + acordeón `Cambiar horario`).
 * Se usa igual en `BarberProfilePage` y `AdminBarberServicesTab`.
 */
export function ExtraDayPanel({
  day,
  busy,
  onToggleInactive,
  onSaveExtra,
}: {
  day: ProfileDay;
  busy: boolean;
  onToggleInactive: (inactive: boolean) => void;
  onSaveExtra: (hours: WorkHours | null) => void;
}) {
  const active = !day.inactive && day.workable;
  const [editingHours, setEditingHours] = useState(false);
  const [draft, setDraft] = useState<WorkHours>(day.activeHours ?? DEFAULT);
  const [pending, setPending] = useState<PendingConfirm | null>(null);

  const toggleWork = (on: boolean) => {
    setPending(null);
    if (on) {
      if (day.inactive) {
        onToggleInactive(false);
        return;
      }
      if (day.restDay) {
        setDraft(day.extra ?? DEFAULT);
        setEditingHours(true);
      }
      return;
    }

    setEditingHours(false);
    if (!active) return;
    if (conflictsOutsideHours(day, null).total > 0) {
      setPending({ kind: 'off' });
      return;
    }
    if (day.restDay) {
      onSaveExtra(null);
    } else {
      onToggleInactive(true);
    }
  };

  const applyHours = (hours: WorkHours | null) => {
    setPending(null);
    const nextHours = hours ?? day.baseHours;
    if (conflictsOutsideHours(day, nextHours).total > 0) {
      setPending({ kind: 'trim', hours });
      return;
    }
    onSaveExtra(hours);
    setEditingHours(false);
  };

  const valid = draft.start < draft.end;
  const description = !active
    ? day.restDay
      ? 'Descansas este día.'
      : 'Día marcado como inactivo.'
    : day.extra
      ? `Horario especial solo este día: ${label(day.extra.start)} a ${label(day.extra.end)}.`
      : day.baseHours
        ? `Horario habitual: ${label(day.baseHours.start)} a ${label(day.baseHours.end)}.`
        : 'Disponible este día.';

  const confirmConflicts = pending
    ? conflictsOutsideHours(day, pending.kind === 'off' ? null : (pending.hours ?? day.baseHours))
    : null;

  return (
    <div className="flex flex-col gap-3">
      <Toggle
        label="Trabajar este día"
        description={description}
        checked={active || (day.restDay && editingHours)}
        disabled={busy}
        onCheckedChange={toggleWork}
      />

      {active && !editingHours && day.activeHours && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-surface-high bg-surface-low px-3.5 py-2.5">
          <div className="min-w-0">
            <p className="text-[11px] text-on-surface-variant">Horario del día</p>
            <p className="font-display text-sm font-bold text-on-surface">
              {label(day.activeHours.start)} – {label(day.activeHours.end)}{' '}
              <span className="font-normal text-on-surface-variant">
                ({day.extra ? 'especial' : 'habitual'})
              </span>
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setPending(null);
              setDraft(day.activeHours ?? DEFAULT);
              setEditingHours(true);
            }}
          >
            Cambiar horario
          </Button>
        </div>
      )}

      {editingHours && (
        <form
          aria-label="Horario del día"
          className="flex flex-col gap-3 rounded-xl border border-surface-high bg-surface-low p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid) return;
            applyHours(draft);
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
              onClick={() => {
                setEditingHours(false);
                setPending(null);
              }}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={busy || !valid}>
              Guardar horario
            </Button>
          </div>
          {!day.restDay && day.extra !== null && day.baseHours && (
            <Button
              type="button"
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={() => applyHours(null)}
            >
              Volver a horario habitual ({label(day.baseHours.start)} – {label(day.baseHours.end)})
            </Button>
          )}
        </form>
      )}

      {pending && confirmConflicts && confirmConflicts.total > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded-xl bg-error/10 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-on-surface">
            <AlertTriangle aria-hidden className="h-4 w-4 shrink-0 text-error" />
            {pending.kind === 'off'
              ? 'Este día tiene reservas activas'
              : 'Hay reservas activas fuera del nuevo horario'}
          </p>
          {confirmConflicts.appointments.length > 0 && (
            <ul className="list-inside list-disc text-on-surface-variant">
              {confirmConflicts.appointments.map((a) => (
                <li key={a.id}>
                  {a.startTime} · {a.clientName || 'Cliente'}
                </li>
              ))}
            </ul>
          )}
          {confirmConflicts.holdsCount > 0 && (
            <p className="text-on-surface-variant">
              {confirmConflicts.holdsCount === 1
                ? '1 cliente está pagando una reserva en ese horario.'
                : `${confirmConflicts.holdsCount} clientes están pagando reservas en ese horario.`}
            </p>
          )}
          <p className="text-on-surface-variant">No se cancelan: debes atenderlas igual.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button
              disabled={busy}
              onClick={() => {
                if (pending.kind === 'off') {
                  setPending(null);
                  if (day.restDay) {
                    onSaveExtra(null);
                  } else {
                    onToggleInactive(true);
                  }
                } else {
                  const next = pending.hours;
                  setPending(null);
                  onSaveExtra(next);
                  setEditingHours(false);
                }
              }}
            >
              {pending.kind === 'off' ? 'Desactivar igual' : 'Guardar igual'}
            </Button>
            <Button variant="secondary" disabled={busy} onClick={() => setPending(null)}>
              Volver
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
