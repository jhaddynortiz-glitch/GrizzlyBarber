import type { AdminDemand } from '@/services/adminDemandService';

const R = 15.9155; // circunferencia 100: el largo del trazo es el %.

/** Retención: recurrentes, sin volver y nuevos; frecuencia y a un sello del premio (D3). */
export function ClientRetention({ data, newLabel }: { data: AdminDemand; newLabel: string }) {
  const { total, recurring, lapsed, newClients, frequencyDays, almostReward, cutsRequired } =
    data.retention;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
  const parts = [
    {
      label: 'Recurrentes (<45 días)',
      value: recurring,
      stroke: 'stroke-success',
      dot: 'bg-success',
    },
    { label: 'Sin volver (+45 días)', value: lapsed, stroke: 'stroke-error', dot: 'bg-error' },
    { label: newLabel, value: newClients, stroke: 'stroke-primary', dot: 'bg-primary' },
  ];
  const starts = parts.map((_, i) =>
    parts.slice(0, i).reduce((n, p) => n + (total > 0 ? (p.value / total) * 100 : 0), 0),
  );

  return (
    <section
      aria-labelledby="retention-title"
      className="flex flex-col gap-4 rounded-xl bg-surface-low p-4"
    >
      <div className="flex items-center justify-between">
        <h2
          id="retention-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Retención de clientes
        </h2>
        <span className="text-xs text-outline">{total} en total</span>
      </div>
      {total === 0 ? (
        <p className="py-3 text-center text-sm text-on-surface-variant">
          Todavía no hay clientes con cortes completados.
        </p>
      ) : (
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
              {parts.map((p, i) => {
                if (!p.value) return null;
                const dash = (p.value / total) * 100;
                return (
                  <circle
                    key={p.label}
                    cx="18"
                    cy="18"
                    r={R}
                    fill="none"
                    strokeWidth="5"
                    strokeDasharray={`${dash} ${100 - dash}`}
                    strokeDashoffset={-starts[i]}
                    className={p.stroke}
                  />
                );
              })}
            </svg>
            <p className="absolute inset-0 flex flex-col items-center justify-center font-display">
              <span className="text-xl font-bold text-success">{pct(recurring)}%</span>
              <span className="text-[10px] text-on-surface-variant">recurrentes</span>
            </p>
          </div>
          <ul className="flex min-w-0 flex-1 flex-col gap-2">
            {parts.map((p) => (
              <li key={p.label} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-1.5 text-on-surface">
                  <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${p.dot}`} />
                  <span className="truncate">{p.label}</span>
                </span>
                <span className="shrink-0 font-display font-bold text-on-surface">
                  {p.value} ({pct(p.value)}%)
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="flex justify-between gap-2 rounded-lg bg-surface px-3 py-2 text-xs">
        <span className="text-on-surface-variant">
          Frecuencia prom.:{' '}
          {frequencyDays === null
            ? 'sin datos'
            : `cada ${frequencyDays} ${frequencyDays === 1 ? 'día' : 'días'}`}
        </span>
        <span className="font-display font-bold text-primary">
          {cutsRequired - 1}/{cutsRequired} sellos: {almostReward}
        </span>
      </p>
    </section>
  );
}
