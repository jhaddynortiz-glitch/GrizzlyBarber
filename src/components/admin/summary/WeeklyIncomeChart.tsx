import { cn } from '@/lib/cn';
import { formatAmount } from '@/services/cashService';
import type { AdminSummary } from '@/services/adminSummaryService';

/** Ingresos por semana del mes, con la mejor resaltada (resumen-caja D2). Barras en CSS. */
export function WeeklyIncomeChart({ summary }: { summary: AdminSummary }) {
  const { weeks, bestWeek } = summary;
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const best = bestWeek === null ? null : weeks[bestWeek];

  return (
    <section
      aria-labelledby="weekly-title"
      className="flex flex-col gap-4 rounded-xl bg-surface-low p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="weekly-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Ingresos por semana
        </h2>
        {best && (
          <span className="text-xs text-primary">
            Mejor: {best.label} ({formatAmount(best.total)} Bs)
          </span>
        )}
      </div>
      <ul className="flex h-44 items-end gap-2">
        {weeks.map((w, i) => {
          const isBest = i === bestWeek;
          return (
            <li
              key={w.from}
              aria-label={`${w.label}: ${formatAmount(w.total)} Bs, ${w.cuts} cortes`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1"
            >
              <span
                className={cn(
                  'font-display text-[11px] font-bold',
                  isBest ? 'text-primary' : 'text-on-surface',
                )}
              >
                {formatAmount(w.total)}
              </span>
              <span
                aria-hidden
                className={cn('w-full rounded-md', isBest ? 'bg-primary' : 'bg-surface-highest')}
                style={{ height: `${Math.max((w.total / max) * 100, 2)}%` }}
              />
              <span
                className={cn(
                  'font-display text-[11px] font-bold',
                  isBest ? 'text-primary' : 'text-on-surface',
                )}
              >
                {w.label}
              </span>
              <span className="text-[10px] text-outline">{w.cuts}c</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
