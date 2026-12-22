import { useEffect, useRef } from 'react';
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

/** Selector de día del barbero: 7 días anteriores, hoy y los próximos días (agenda-barbero D4). */
export function AgendaDayPicker({
  days,
  selected,
  todayKey,
  onSelect,
}: {
  days: AgendaDay[];
  selected: string;
  todayKey?: string;
  onSelect: (date: string) => void;
}) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
  }, [selected]);

  return (
    <ul
      aria-label="Día"
      className="-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 pt-2 [scrollbar-width:none]"
    >
      {days.map((day) => {
        const date = dateAt(day.date);
        const active = selected === day.date;
        const isToday = todayKey !== undefined && day.date === todayKey;
        const isPastPending =
          todayKey !== undefined && day.date < todayKey && day.counts.pending > 0;
        const citas = day.counts.pending + day.counts.finished;
        const detail = day.workable
          ? `${citas} citas · ${day.freeCount} libres${isPastPending ? ` · ${day.counts.pending} sin finalizar` : ''}`
          : 'No laboral';
        return (
          <li key={day.date} className="min-w-[72px] flex-1 shrink-0">
            <button
              ref={active ? activeRef : undefined}
              type="button"
              aria-pressed={active}
              aria-label={`${isToday ? 'Hoy, ' : ''}${longDate.format(date)}, ${detail}`}
              onClick={() => onSelect(day.date)}
              className={cn(
                'relative flex w-full flex-col items-center gap-0.5 rounded-xl border px-2 py-3 font-display transition-colors',
                focusRing,
                active
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant/40 bg-surface-low text-on-surface hover:border-outline-variant',
                !day.workable && !active && 'opacity-50',
              )}
            >
              {isToday && (
                <span
                  className={cn(
                    'absolute -top-[7px] left-1/2 -translate-x-1/2 rounded-full px-1.5 py-px font-display text-[8px] font-bold uppercase leading-[11px] tracking-[0.06em]',
                    active
                      ? 'border border-background bg-surface-high text-primary'
                      : 'bg-primary text-on-primary',
                  )}
                >
                  Hoy
                </span>
              )}
              <span className="text-xs font-semibold uppercase tracking-[0.06em]">
                {cap(weekday.format(date))}
              </span>
              <span className="text-2xl font-bold leading-7">{date.getDate()}</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-[10px] font-semibold',
                  active
                    ? 'text-on-primary'
                    : isPastPending
                      ? 'text-primary'
                      : 'text-on-surface-variant',
                )}
              >
                {isPastPending ? (
                  <>
                    <span
                      aria-hidden
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        active ? 'bg-on-primary' : 'bg-primary',
                      )}
                    />
                    {day.counts.pending} pend.
                  </>
                ) : day.workable ? (
                  `${citas} citas`
                ) : (
                  'No laboral'
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
