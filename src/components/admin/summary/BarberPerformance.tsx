import { Star } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/services/cashService';
import { initials, type AdminSummary } from '@/services/adminSummaryService';

/** Colores por posición: dorado, verde, arena y el resto en gris (tokens). */
const TONES = [
  {
    bar: 'bg-primary',
    text: 'text-primary',
    avatar: 'border-primary/60 bg-primary/10 text-primary',
  },
  {
    bar: 'bg-success',
    text: 'text-success',
    avatar: 'border-success/60 bg-success/10 text-success',
  },
  {
    bar: 'bg-on-surface-variant',
    text: 'text-on-surface',
    avatar: 'border-on-surface-variant/60 bg-on-surface-variant/10 text-on-surface-variant',
  },
];
const REST = {
  bar: 'bg-outline',
  text: 'text-on-surface',
  avatar: 'border-outline/60 bg-outline/10 text-outline',
};
const toneOf = (i: number) => TONES[i] ?? REST;

/** Rendimiento por barbero: ingresos, % del total, cortes, rating y precio promedio (D2). */
export function BarberPerformance({ summary }: { summary: AdminSummary }) {
  const { barbers, total } = summary;
  return (
    <section
      aria-labelledby="barbers-title"
      className="flex flex-col gap-3 rounded-xl bg-surface-low p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="barbers-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Rendimiento por barbero
        </h2>
        <span className="text-xs text-on-surface-variant">{formatAmount(total)} Bs total</span>
      </div>
      {total > 0 && (
        <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full">
          {barbers
            .filter((b) => b.total > 0)
            .map((b, i) => (
              <span key={b.barberId} className={toneOf(i).bar} style={{ width: `${b.percent}%` }} />
            ))}
        </div>
      )}
      {barbers.length === 0 ? (
        <p className="py-4 text-center text-sm text-on-surface-variant">No hay barberos activos.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {barbers.map((b, i) => {
            const tone = b.total > 0 ? toneOf(i) : REST;
            return (
              <li key={b.barberId} className="flex items-center gap-3 rounded-xl bg-surface p-3">
                <span
                  aria-hidden
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border font-display text-sm font-bold',
                    tone.avatar,
                  )}
                >
                  {initials(b.name)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-display text-sm font-bold text-on-surface">
                      {b.name}
                    </span>
                    <span className="shrink-0 font-display text-sm font-bold">
                      <span className={tone.text}>{formatAmount(b.total)} Bs</span>{' '}
                      <span className="text-xs font-medium text-outline">{b.percent}%</span>
                    </span>
                  </div>
                  <div
                    aria-hidden
                    className="h-1.5 overflow-hidden rounded-full bg-surface-highest"
                  >
                    <span
                      className={cn('block h-full rounded-full', tone.bar)}
                      style={{ width: `${b.percent}%` }}
                    />
                  </div>
                  <p className="flex items-center gap-1 text-[11px] text-outline">
                    {b.cuts} {b.cuts === 1 ? 'corte' : 'cortes'} ·{' '}
                    {b.rating > 0 ? (
                      <>
                        {b.rating.toFixed(1)}
                        <Star aria-label="estrellas" className="h-3 w-3 fill-current" />
                      </>
                    ) : (
                      'sin valoraciones'
                    )}{' '}
                    · {formatAmount(b.averagePrice)} Bs prom.
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
