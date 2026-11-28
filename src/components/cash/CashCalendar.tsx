import { ChevronLeft, ChevronRight } from 'lucide-react';
import { focusRing } from '@/components/ui/focus';
import { cn } from '@/lib/cn';
import { localDateKey } from '@/services/appointmentService';
import type { DateRange } from '@/services/cashService';

const monthName = new Intl.DateTimeFormat('es-BO', { month: 'long', year: 'numeric' });
const longDate = new Intl.DateTimeFormat('es-BO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const HEAD = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/** Celdas de un mes "YYYY-MM" desde el lunes anterior hasta completar la semana final. */
function cells(month: string): { date: string; inMonth: boolean; day: number }[] {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const lead = (first.getDay() + 6) % 7; // lunes = 0
  const last = new Date(y, m, 0).getDate();
  const total = Math.ceil((lead + last) / 7) * 7;
  return Array.from({ length: total }, (_, i) => {
    const d = new Date(y, m - 1, 1 - lead + i);
    return { date: localDateKey(d), inMonth: d.getMonth() === m - 1, day: d.getDate() };
  });
}

/** Calendario mensual de la caja (Figma 795:7750 "Date Range Bar"; caja-y-cuentas D3). */
export function CashCalendar({
  month,
  today,
  period,
  active,
  onMonthChange,
  onPick,
}: {
  /** "YYYY-MM" visible. */
  month: string;
  today: string;
  period: DateRange;
  /** Fechas con cortes completados. */
  active: ReadonlySet<string>;
  onMonthChange: (month: string) => void;
  onPick: (date: string) => void;
}) {
  const [y, m] = month.split('-').map(Number);
  const shiftMonth = (delta: number) => localDateKey(new Date(y, m - 1 + delta, 1)).slice(0, 7);
  const title = monthName.format(new Date(y, m - 1, 1));
  const canNext = month < today.slice(0, 7);

  return (
    <section
      aria-label="Calendario"
      className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-low p-4"
    >
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Mes anterior"
          onClick={() => onMonthChange(shiftMonth(-1))}
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full bg-surface text-on-surface',
            focusRing,
          )}
        >
          <ChevronLeft aria-hidden className="h-4 w-4" />
        </button>
        <h2 className="font-display text-base font-bold text-on-surface">
          {title.charAt(0).toUpperCase() + title.slice(1).replace(' de ', ' ')}
        </h2>
        <button
          type="button"
          aria-label="Mes siguiente"
          disabled={!canNext}
          onClick={() => onMonthChange(shiftMonth(1))}
          className={cn(
            'flex h-8 w-8 items-center justify-center rounded-full bg-surface text-on-surface disabled:opacity-30',
            focusRing,
          )}
        >
          <ChevronRight aria-hidden className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {HEAD.map((h, i) => (
          <span
            key={i}
            aria-hidden
            className="pb-2 font-display text-[11px] font-semibold text-outline"
          >
            {h}
          </span>
        ))}
        {cells(month).map(({ date, inMonth, day }) => {
          const inPeriod = date >= period.from && date <= period.to;
          const isToday = date === today;
          const future = date > today;
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              aria-pressed={inPeriod}
              aria-label={`${longDate.format(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, day))}${active.has(date) ? ', con cortes' : ''}${isToday ? ', hoy' : ''}`}
              onClick={() => onPick(date)}
              className={cn(
                'relative flex h-8 flex-col items-center justify-center rounded-full font-display text-xs',
                focusRing,
                future && 'cursor-default',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full',
                  inPeriod
                    ? 'bg-primary font-bold text-background'
                    : isToday
                      ? 'font-bold text-primary ring-1 ring-primary'
                      : inMonth && !future
                        ? 'font-medium text-on-surface'
                        : 'font-medium text-outline',
                )}
              >
                {day}
              </span>
              {active.has(date) && !inPeriod && (
                <span aria-hidden className="absolute bottom-0 h-1 w-1 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
