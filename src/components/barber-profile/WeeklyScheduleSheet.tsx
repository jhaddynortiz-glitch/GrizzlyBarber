import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet, Button } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import type { ScheduleSource } from '@/services/availabilityService';
import {
  initialWeeklySchedule,
  saveWeeklySchedule,
  weeklyScheduleConflicts,
} from '@/services/barberProfileService';
import type { Appointment, Slot, WeeklySchedule, WorkHours } from '@/types';

type WeekdayKey = keyof WeeklySchedule;

const DAYS: { key: WeekdayKey; label: string; fullName: string }[] = [
  { key: '1', label: 'Lun', fullName: 'Lunes' },
  { key: '2', label: 'Mar', fullName: 'Martes' },
  { key: '3', label: 'Mié', fullName: 'Miércoles' },
  { key: '4', label: 'Jue', fullName: 'Jueves' },
  { key: '5', label: 'Vie', fullName: 'Viernes' },
  { key: '6', label: 'Sáb', fullName: 'Sábado' },
  { key: '0', label: 'Dom', fullName: 'Domingo' },
];

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 … 23:00
const DEFAULT_DAY_HOURS: WorkHours = { start: 10, end: 20 };
const pad = (n: number) => String(n).padStart(2, '0');
const fmt = (h: number) => `${pad(h)}:00`;

const selectClass = cn(
  'h-9 rounded-md border border-outline-variant bg-surface-lowest px-2 font-display text-xs text-on-surface',
  focusRing,
);

/**
 * Bottom Sheet "Mi horario semanal" (Figma 253:7204): configura días laborables y descanso Lun–Dom.
 */
export function WeeklyScheduleSheet({
  barber,
  barberId,
  appointments,
  slots,
  now,
  onOpenChange,
  onSaved,
}: {
  barber: ScheduleSource;
  barberId?: string;
  appointments: Appointment[];
  slots: Pick<Slot, 'date' | 'startTime' | 'status' | 'heldUntil'>[];
  now: Date;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<WeeklySchedule>(() => initialWeeklySchedule(barber));
  const [confirmSave, setConfirmSave] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (key: WeekdayKey) => {
    setConfirmSave(false);
    setError(null);
    setDraft((prev) => ({
      ...prev,
      [key]: prev[key] ? null : { ...DEFAULT_DAY_HOURS },
    }));
  };

  const setHour = (key: WeekdayKey, field: 'start' | 'end', value: number) => {
    setConfirmSave(false);
    setError(null);
    setDraft((prev) => {
      const curr = prev[key] ?? DEFAULT_DAY_HOURS;
      return { ...prev, [key]: { ...curr, [field]: value } };
    });
  };

  const invalidDays = DAYS.filter((d) => {
    const h = draft[d.key] ?? null;
    return h !== null && h.start >= h.end;
  });

  const conflicts = weeklyScheduleConflicts(appointments, slots, draft, now);

  const persist = async () => {
    setSaving(true);
    setError(null);
    try {
      await saveWeeklySchedule(draft, barberId);
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos guardar el horario semanal.');
      setSaving(false);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (invalidDays.length > 0) return;
    if (conflicts.total > 0 && !confirmSave) {
      setConfirmSave(true);
      return;
    }
    void persist();
  };

  return (
    <BottomSheet
      open
      onOpenChange={onOpenChange}
      title="Mi horario semanal"
      description="Define qué días trabajas por defecto. Los días desactivados arrancarán apagados cada semana."
    >
      <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
        <ul className="flex flex-col gap-2" aria-label="Días de la semana">
          {DAYS.map((d) => {
            const hours = draft[d.key] ?? null;
            const active = hours !== null;
            return (
              <li
                key={d.key}
                className="flex items-center justify-between gap-2 rounded-xl bg-surface-low px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    aria-label={d.fullName}
                    disabled={saving}
                    onClick={() => toggleDay(d.key)}
                    className={cn(
                      'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors',
                      focusRing,
                      active ? 'bg-primary' : 'bg-surface-high',
                    )}
                  >
                    <span
                      className={cn(
                        'inline-block h-4 w-4 rounded-full transition-transform',
                        active
                          ? 'translate-x-5 bg-on-primary'
                          : 'translate-x-1 bg-on-surface-variant',
                      )}
                    />
                  </button>
                  <span
                    className={cn(
                      'font-display text-sm font-bold',
                      active ? 'text-on-surface' : 'text-on-surface-variant',
                    )}
                  >
                    {d.label}
                  </span>
                </div>

                {hours ? (
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`${d.fullName} desde`}
                      className={selectClass}
                      value={hours.start}
                      disabled={saving}
                      onChange={(e) => setHour(d.key, 'start', Number(e.target.value))}
                    >
                      {HOURS.slice(0, -1).map((h) => (
                        <option key={h} value={h}>
                          {fmt(h)}
                        </option>
                      ))}
                    </select>
                    <span className="text-xs text-on-surface-variant">a</span>
                    <select
                      aria-label={`${d.fullName} hasta`}
                      className={selectClass}
                      value={hours.end}
                      disabled={saving}
                      onChange={(e) => setHour(d.key, 'end', Number(e.target.value))}
                    >
                      {HOURS.slice(1).map((h) => (
                        <option key={h} value={h}>
                          {fmt(h)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-xs text-on-surface-variant">Descansa</span>
                )}
              </li>
            );
          })}
        </ul>

        {invalidDays.length > 0 && (
          <p role="alert" className="text-xs text-error">
            En {invalidDays.map((d) => d.fullName).join(', ')} la hora de fin debe ser después del
            inicio.
          </p>
        )}

        {confirmSave && conflicts.total > 0 && (
          <div role="alert" className="flex flex-col gap-2 rounded-xl bg-error/10 p-3 text-xs">
            <p className="flex items-center gap-2 font-semibold text-on-surface">
              <AlertTriangle aria-hidden className="h-4 w-4 shrink-0 text-error" />
              Tienes {conflicts.total}{' '}
              {conflicts.total === 1 ? 'reserva activa futura' : 'reservas activas futuras'} fuera
              de este nuevo horario.
            </p>
            <p className="text-on-surface-variant">No se cancelan: debes atenderlas igual.</p>
          </div>
        )}

        {error && (
          <p role="alert" className="text-xs text-error">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button
            type="button"
            variant="secondary"
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={saving || invalidDays.length > 0}>
            {confirmSave ? 'Guardar igual' : 'Guardar horario semanal'}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}
