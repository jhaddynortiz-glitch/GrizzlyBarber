import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  levelOf,
  slowCouponHref,
  WEEKDAY_LETTER,
  type AdminDemand,
  type Level,
} from '@/services/adminDemandService';

const BAR: Record<Level, string> = { low: 'bg-error', normal: 'bg-primary', full: 'bg-success' };
const TEXT: Record<Level, string> = {
  low: 'text-error',
  normal: 'text-primary',
  full: 'text-success',
};

/** Cupos libres vs ocupados por día y "Crear cupón para horas flojas" (resumen-demanda D2, D4). */
export function WeekdaySlots({ data }: { data: AdminDemand }) {
  return (
    <section
      aria-labelledby="slots-title"
      className="flex flex-col gap-4 rounded-xl bg-surface-low p-4"
    >
      <h2
        id="slots-title"
        className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
      >
        Cupos libres vs ocupados (L–D)
      </h2>
      <ul className="flex h-36 items-end gap-2">
        {data.occupancy.weekdays.map((w) => {
          const level = w.percent === null ? null : levelOf(w.percent);
          return (
            <li
              key={w.weekday}
              aria-label={`${WEEKDAY_LETTER[w.weekday]}: ${w.percent === null ? 'sin turnos' : `${w.percent}% ocupado, ${w.free} libres`}`}
              className="flex h-full flex-1 flex-col items-center gap-1"
            >
              <span
                className={cn(
                  'font-display text-[11px] font-bold',
                  level ? TEXT[level] : 'text-outline',
                )}
              >
                {w.percent === null ? '—' : `${w.percent}%`}
              </span>
              <span className="relative flex w-full flex-1 items-end overflow-hidden rounded-md bg-surface-highest">
                {level && (
                  <span
                    aria-hidden
                    className={cn('w-full rounded-md', BAR[level])}
                    style={{ height: `${Math.max(w.percent ?? 0, 3)}%` }}
                  />
                )}
              </span>
              <span className="font-display text-[11px] font-bold text-on-surface">
                {WEEKDAY_LETTER[w.weekday]}
              </span>
              <span className="text-[10px] text-outline">{w.free} lib</span>
            </li>
          );
        })}
      </ul>
      <Link
        to={slowCouponHref(data.slow)}
        className={buttonVariants({ variant: 'primary', fullWidth: true })}
      >
        Crear cupón para horas flojas
        <ArrowRight aria-hidden className="h-4 w-4" />
      </Link>
    </section>
  );
}
