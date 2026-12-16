import { cn } from '@/lib/cn';
import { formatRate, type AdminConversion } from '@/services/adminConversionService';

/** Colores de los motivos por posición (tokens). */
const TONES = [
  { stroke: 'stroke-error', dot: 'bg-error' },
  { stroke: 'stroke-primary', dot: 'bg-primary' },
  { stroke: 'stroke-on-surface-variant', dot: 'bg-on-surface-variant' },
  { stroke: 'stroke-outline', dot: 'bg-outline' },
  { stroke: 'stroke-success', dot: 'bg-success' },
];
const toneOf = (i: number) => TONES[i % TONES.length];

const R = 15.9155; // circunferencia 100: el largo del trazo es el %.

/** Motivos de cancelación con donut y quién canceló (resumen-conversion D5). */
export function CancellationReasons({ data }: { data: AdminConversion }) {
  const { total, reasons, byClient, byBarber, percentOfAppointments } = data.cancellations;
  // Inicio de cada tramo del donut: suma de los anteriores.
  const starts = reasons.map((_, i) =>
    reasons.slice(0, i).reduce((n, r) => n + (r.count / total) * 100, 0),
  );
  return (
    <section
      aria-labelledby="cancel-title"
      className="flex flex-col gap-4 rounded-xl bg-surface-low p-4"
    >
      <div className="flex items-center justify-between">
        <h2
          id="cancel-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Motivos de cancelación
        </h2>
        <span className="font-display text-xs font-bold text-error">
          {formatRate(percentOfAppointments)}% de las citas
        </span>
      </div>
      {total === 0 ? (
        <p className="py-3 text-center text-sm text-on-surface-variant">
          Sin cancelaciones en este periodo.
        </p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 36 36" aria-hidden className="h-full w-full -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r={R}
                  fill="none"
                  strokeWidth="5"
                  className="stroke-surface-highest"
                />
                {reasons.map((r, i) => {
                  const dash = (r.count / total) * 100;
                  return (
                    <circle
                      key={r.reason}
                      cx="18"
                      cy="18"
                      r={R}
                      fill="none"
                      strokeWidth="5"
                      strokeDasharray={`${Math.max(dash - 1, 0.5)} ${100 - Math.max(dash - 1, 0.5)}`}
                      strokeDashoffset={-starts[i]}
                      className={toneOf(i).stroke}
                    />
                  );
                })}
              </svg>
              <p className="absolute inset-0 flex flex-col items-center justify-center font-display">
                <span className="text-2xl font-bold text-on-surface">{total}</span>
                <span className="text-[10px] text-on-surface-variant">citas</span>
              </p>
            </div>
            <ul className="flex min-w-0 flex-1 flex-col gap-2">
              {reasons.map((r, i) => (
                <li key={r.reason} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-1.5 text-on-surface">
                    <span
                      aria-hidden
                      className={cn('h-2 w-2 shrink-0 rounded-full', toneOf(i).dot)}
                    />
                    <span className="truncate">{r.reason}</span>
                  </span>
                  <span className="shrink-0 font-display font-bold text-on-surface">
                    {r.percent}% ({r.count})
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="flex justify-between rounded-lg bg-surface px-3 py-2 text-xs text-on-surface-variant">
            <span>
              Canceló cliente: {byClient} ({Math.round((byClient / total) * 100)}%)
            </span>
            <span>
              Barbero: {byBarber} ({Math.round((byBarber / total) * 100)}%)
            </span>
          </p>
        </>
      )}
    </section>
  );
}
