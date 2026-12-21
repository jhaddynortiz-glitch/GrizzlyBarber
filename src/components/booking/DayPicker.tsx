import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { dateAt, type DayAvailability } from '@/services/availabilityService';

const weekday = new Intl.DateTimeFormat('es-BO', { weekday: 'long' });
const longDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/** Pastilla dorada sobre el borde superior ("HOY", "AHORA"; Figma 269:5816). */
export function EdgeBadge({ children, id }: { children: string; id?: string }) {
  return (
    <span
      id={id}
      className="absolute -top-[7px] left-1/2 -translate-x-1/2 rounded-full bg-primary px-1.5 py-px font-display text-[8px] font-bold uppercase leading-[11px] tracking-[0.06em] text-surface-high"
    >
      {children}
    </span>
  );
}

/** Selector horizontal de los días reservables (`BOOKING_DAYS`) con sus cupos (Figma 269:6648; docs/componentes.md `DayPicker`). */
export function DayPicker({
  days,
  selected,
  onSelect,
}: {
  days: DayAvailability[];
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  return (
    <ul
      aria-label="Día"
      className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 pt-2 [scrollbar-width:none]"
    >
      {days.map((day, i) => {
        const date = dateAt(day.date);
        const active = selected === day.date;
        const disabled = day.freeCount === 0 && !active;
        const today = i === 0;
        return (
          <li key={day.date} className="w-[105px] shrink-0">
            <button
              type="button"
              aria-pressed={active}
              aria-label={`${today ? 'Hoy, ' : ''}${longDate.format(date)}, ${disabled ? 'sin cupos' : `${day.freeCount} cupos`}`}
              disabled={disabled}
              onClick={() => onSelect(day.date)}
              className={cn(
                'relative flex h-[125px] w-full flex-col items-center justify-center gap-2 rounded-xl border bg-surface-low font-display transition-colors',
                focusRing,
                active ? 'border-primary' : 'border-surface-high hover:border-outline-variant',
                disabled && 'cursor-not-allowed opacity-40 hover:border-surface-high',
              )}
            >
              {today && <EdgeBadge>Hoy</EdgeBadge>}
              <span className="text-[13px] font-bold uppercase leading-[14px] text-on-surface-variant">
                {weekday.format(date)}
              </span>
              <span className="text-4xl font-bold leading-8 text-on-surface">{date.getDate()}</span>
              <span className="rounded bg-surface-highest px-2 py-0.5 text-[13px] font-semibold text-primary">
                {day.couponExcluded
                  ? 'No aplica'
                  : disabled
                    ? 'Sin cupos'
                    : `${day.freeCount} cupos`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
