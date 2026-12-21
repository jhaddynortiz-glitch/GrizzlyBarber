import { cn } from '@/lib/cn';
import type { DayAvailability } from '@/services/availabilityService';
import { EdgeBadge } from './DayPicker';

/**
 * Bloques de 1 hora en 24 h con su estado: libre / seleccionado / ocupado / "AHORA"
 * (Figma 269:6903; docs/componentes.md `TimeSlotGrid`).
 */
export function TimeSlotGrid({
  day,
  selected,
  onSelect,
  highlighted = null,
}: {
  day: DayAvailability;
  selected: string | null;
  onSelect: (startTime: string) => void;
  /** Bloque libre más cercano de hoy: lleva la etiqueta "AHORA". */
  highlighted?: string | null;
}) {
  if (day.blocks.every((b) => b.state === 'past')) {
    return (
      <p className="rounded-xl bg-surface-low px-4 py-6 text-center text-sm text-on-surface-variant">
        No quedan horarios para este día.
      </p>
    );
  }
  return (
    <ul role="radiogroup" aria-label="Horario" className="grid grid-cols-3 gap-2.5 pt-2">
      {day.blocks.map(({ startTime, state }) => {
        const taken = state !== 'free';
        const checked = selected === startTime && !taken;
        const now = highlighted === startTime && !taken;
        const badgeId = `ahora-${day.date}-${startTime}`;
        return (
          <li key={startTime}>
            <label
              className={cn(
                'relative flex h-[60px] flex-col items-center justify-center gap-1.5 rounded-lg border font-display transition-colors',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background',
                taken && 'cursor-not-allowed border-transparent bg-surface-low text-[#505050]',
                !taken &&
                  checked &&
                  'cursor-pointer border-surface-high bg-primary text-surface-low',
                !taken &&
                  !checked &&
                  (now
                    ? 'cursor-pointer border-primary bg-surface-low text-primary'
                    : 'cursor-pointer border-surface-high bg-surface-low text-on-surface hover:border-primary/60'),
              )}
            >
              {now && <EdgeBadge id={badgeId}>Ahora</EdgeBadge>}
              <input
                type="radio"
                name="slot"
                value={startTime}
                checked={checked}
                disabled={taken}
                aria-label={
                  state === 'past'
                    ? `${startTime} (ya pasó)`
                    : state === 'excluded'
                      ? `${startTime} (no aplica)`
                      : taken
                        ? `${startTime} (ocupado)`
                        : startTime
                }
                aria-describedby={now ? badgeId : undefined}
                onChange={() => onSelect(startTime)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'text-base font-semibold leading-4 tracking-[0.045em]',
                  taken && 'line-through',
                )}
              >
                {startTime}
              </span>
              <span
                aria-hidden
                className="text-xs font-light uppercase leading-4 tracking-[0.06em]"
              >
                {state === 'past'
                  ? 'Pasó'
                  : state === 'excluded'
                    ? 'No aplica'
                    : taken
                      ? 'Ocupado'
                      : 'Disponible'}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
