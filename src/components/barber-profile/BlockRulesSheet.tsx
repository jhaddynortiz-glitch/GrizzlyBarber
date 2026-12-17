import { Ban, Check, CheckSquare, Plus } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet, Button, TextField } from '@/components/ui';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { blockStarts, workingWeekdays, type ScheduleSource } from '@/services/availabilityService';
import { PRESET_REASONS, saveBlockRule } from '@/services/blockRules';
import type { Barber, BlockRule } from '@/types';

/** Lunes … domingo con su número de `Date.getDay()`. */
const WEEK = [
  { day: 1, letter: 'L', name: 'Lunes' },
  { day: 2, letter: 'M', name: 'Martes' },
  { day: 3, letter: 'M', name: 'Miércoles' },
  { day: 4, letter: 'J', name: 'Jueves' },
  { day: 5, letter: 'V', name: 'Viernes' },
  { day: 6, letter: 'S', name: 'Sábado' },
  { day: 0, letter: 'D', name: 'Domingo' },
];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export interface BlockRuleSaved {
  reason: string;
  removed: boolean;
  conflicts: number;
}

/** Hoja "Bloquear hora": bloqueos recurrentes por motivo (Figma 723:13066; D4). */
export function BlockRulesSheet({
  barber,
  barberId,
  onOpenChange,
  onSaved,
}: {
  barber: ScheduleSource & Pick<Barber, 'blockRules'>;
  barberId?: string;
  onOpenChange: (open: boolean) => void;
  onSaved: (result: BlockRuleSaved) => void;
}) {
  const rules = barber.blockRules ?? [];
  const workDays = workingWeekdays(barber);
  const [extra, setExtra] = useState<string[]>([]);
  const reasons = [
    ...rules.map((r) => r.reason),
    ...PRESET_REASONS.filter((p) => !rules.some((r) => same(r.reason, p))),
    ...extra,
  ];
  const ruleOf = (reason: string): BlockRule | undefined =>
    rules.find((r) => same(r.reason, reason));
  const load = (reason: string) => {
    const rule = ruleOf(reason);
    return { reason, weekdays: rule?.weekdays ?? workDays, times: rule?.times ?? [] };
  };

  const [draft, setDraft] = useState(() => load(reasons[0]));
  const [adding, setAdding] = useState(false);
  const [newReason, setNewReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const saved = ruleOf(draft.reason);
  const key = (list: readonly (number | string)[]) => JSON.stringify([...list].sort());
  const changed =
    key(draft.weekdays) !== key(saved?.weekdays ?? workDays) ||
    key(draft.times) !== key(saved?.times ?? []);
  // Horas de los días elegidos, o de todos sus días si no eligió ninguno (horario-por-dia D2).
  const offered = [
    ...new Set(
      (draft.weekdays.length > 0 ? draft.weekdays : workDays).flatMap((d) =>
        blockStarts(barber, d),
      ),
    ),
  ].sort();
  const others = rules.filter((r) => !same(r.reason, draft.reason));
  const usedBy = (time: string) =>
    others.find(
      (r) => r.times.includes(time) && r.weekdays.some((d) => draft.weekdays.includes(d)),
    );

  const toggle = <T,>(list: T[], value: T) =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const pick = (reason: string) => {
    setError(null);
    setDraft(load(reason));
  };

  const addReason = () => {
    const name = newReason.trim().replace(/\s+/g, ' ');
    if (name.length < 3 || name.length > 30) {
      setError('El motivo debe tener entre 3 y 30 caracteres.');
      return;
    }
    if (!reasons.some((r) => same(r, name))) setExtra((list) => [...list, name]);
    setAdding(false);
    setNewReason('');
    pick(reasons.find((r) => same(r, name)) ?? name);
  };

  const save = () => {
    setSending(true);
    setError(null);
    const times = draft.times.filter((t) => offered.includes(t));
    const removed = times.length === 0 || draft.weekdays.length === 0;
    saveBlockRule({
      reason: draft.reason,
      weekdays: [...draft.weekdays].sort(),
      times: [...times].sort(),
      ...(barberId ? { barberId } : {}),
    }).then(
      ({ conflicts }) => {
        setSending(false);
        onSaved({ reason: draft.reason, removed, conflicts });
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
      title="Bloquear hora"
      description="Se repite cada semana en los días que elijas. Tus citas ya agendadas se mantienen."
    >
      <div className="flex flex-col gap-5">
        <div role="radiogroup" aria-label="Motivo" className="flex flex-wrap gap-2">
          {reasons.map((reason) => {
            const active = same(reason, draft.reason);
            return (
              <button
                key={reason}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={sending}
                onClick={() => pick(reason)}
                className={cn(
                  'h-9 rounded-full px-4 font-display text-[15px] font-semibold transition-colors',
                  focusRing,
                  active
                    ? 'bg-primary text-surface-low'
                    : 'bg-surface-high text-on-surface-variant hover:text-on-surface',
                )}
              >
                {reason}
              </button>
            );
          })}
          {!adding && (
            <button
              type="button"
              disabled={sending}
              onClick={() => setAdding(true)}
              className={cn(
                'flex h-9 items-center gap-1 rounded-full bg-surface-high px-4 font-display text-[15px] font-semibold text-primary',
                focusRing,
              )}
            >
              <Plus aria-hidden className="h-4 w-4" />
              Añadir
            </button>
          )}
        </div>

        {adding && (
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <TextField
                label="Nuevo motivo"
                value={newReason}
                maxLength={30}
                onChange={(e) => setNewReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addReason();
                  }
                }}
              />
            </div>
            <Button variant="tonal" onClick={addReason}>
              Agregar
            </Button>
          </div>
        )}

        <fieldset className="flex flex-col gap-2" disabled={sending}>
          <legend className="sr-only">Días que se repite</legend>
          <div className="flex justify-between gap-1.5">
            {WEEK.map(({ day, letter, name }) => {
              const enabled = workDays.includes(day);
              const checked = enabled && draft.weekdays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-label={name}
                  aria-pressed={checked}
                  disabled={!enabled}
                  onClick={() => setDraft((d) => ({ ...d, weekdays: toggle(d.weekdays, day) }))}
                  className={cn(
                    'flex h-12 flex-1 flex-col items-center justify-center rounded-lg font-display text-[15px] font-bold',
                    focusRing,
                    enabled ? 'bg-surface-high' : 'cursor-not-allowed bg-surface-lowest',
                    checked ? 'text-primary' : 'text-outline',
                  )}
                >
                  {letter}
                  {enabled ? (
                    <Check
                      aria-hidden
                      className={cn('h-3 w-3', checked ? 'opacity-100' : 'opacity-0')}
                    />
                  ) : (
                    <Ban aria-hidden className="h-3 w-3" />
                  )}
                </button>
              );
            })}
          </div>
        </fieldset>

        <ul aria-label="Horas a bloquear" className="grid grid-cols-3 gap-2.5">
          {offered.map((time) => {
            const owner = usedBy(time);
            const checked = draft.times.includes(time);
            return (
              <li key={time}>
                <button
                  type="button"
                  aria-pressed={checked}
                  aria-label={owner ? `${time}, bloqueada para ${owner.reason}` : time}
                  disabled={Boolean(owner) || sending}
                  onClick={() => setDraft((d) => ({ ...d, times: toggle(d.times, time) }))}
                  className={cn(
                    'flex h-[60px] w-full flex-col items-center justify-center gap-1.5 rounded-lg border font-display transition-colors',
                    focusRing,
                    owner
                      ? 'cursor-not-allowed border-transparent bg-surface-low text-[#505050]'
                      : checked
                        ? 'border-primary bg-primary text-surface-low'
                        : 'border-surface-high bg-surface-low text-on-surface hover:border-primary/60',
                  )}
                >
                  <span
                    className={cn(
                      'text-base font-semibold leading-4 tracking-[0.045em]',
                      owner && 'line-through',
                    )}
                  >
                    {time}
                  </span>
                  <span className="max-w-full truncate px-1 text-xs font-light uppercase leading-4 tracking-[0.06em]">
                    {owner ? 'Ocupado' : checked ? 'Bloqueada' : 'Disponible'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}

        <Button variant="secondary" fullWidth disabled={!changed || sending} onClick={save}>
          <CheckSquare aria-hidden className="h-4 w-4 text-primary" />
          {sending ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>
    </BottomSheet>
  );
}
