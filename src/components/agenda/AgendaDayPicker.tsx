import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { dateAt } from '@/services/availabilityService';
import type { AgendaDay } from '@/services/agendaService';

const weekday = new Intl.DateTimeFormat('es-BO', { weekday: 'short' });
const longDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).replace('.', '');

/** Selector de día del barbero: hoy y los días siguientes de la ventana con citas y libres (agenda-barbero D4). */
export function AgendaDayPicker({
  days,
  selected,
  onSelect,
}: {
  days: AgendaDay[];
  selected: string;
  onSelect: (date: string) => void;
}) {
  return (
    <ul
      aria-label="Día"
      className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
    >
      {days.map((day) => {
        const date = dateAt(day.date);
        const active = selected === day.date;
        const citas = day.counts.pending + day.counts.finished;
        const detail = day.workable ? `${citas} citas · ${day.freeCount} libres` : 'No laboral';
        return (
          <li key={day.date} className="min-w-[72px] flex-1">
            <button
              type="button"
              aria-pressed={active}
              aria-label={`${longDate.format(date)}, ${detail}`}
              onClick={() => onSelect(day.date)}
              className={cn(
                'flex w-full flex-col items-center gap-0.5 rounded-xl border px-2 py-3 font-display transition-colors',
                focusRing,
                active
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant/40 bg-surface-low text-on-surface hover:border-outline-variant',
                !day.workable && !active && 'opacity-50',
              )}
            >
              <span className="text-xs font-semibold uppercase tracking-[0.06em]">
                {cap(weekday.format(date))}
              </span>
              <span className="text-2xl font-bold leading-7">{date.getDate()}</span>
              <span
                className={cn(
                  'text-[10px] font-semibold',
                  active ? 'text-on-primary' : 'text-on-surface-variant',
                )}
              >
                {day.workable ? `${citas} citas` : 'No laboral'}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
