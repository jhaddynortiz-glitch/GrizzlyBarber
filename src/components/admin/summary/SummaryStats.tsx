import { formatAmount } from '@/services/cashService';
import type { AdminSummary } from '@/services/adminSummaryService';

function Stat({
  label,
  value,
  detail,
  valueClass,
}: {
  label: string;
  value: string;
  detail: string;
  valueClass: string;
}) {
  return (
    <section aria-label={label} className="flex flex-col gap-1 rounded-xl bg-surface-low p-3">
      <h3 className="text-xs text-on-surface-variant">{label}</h3>
      <p className={`font-display text-2xl font-bold ${valueClass}`}>{value}</p>
      <p className="text-xs text-on-surface-variant">{detail}</p>
    </section>
  );
}

/** Ticket promedio, cortes (app / local) y canceladas (resumen-caja D2). */
export function SummaryStats({ summary }: { summary: AdminSummary }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      <Stat
        label="Ticket prom."
        value={`${formatAmount(summary.averageTicket)} Bs`}
        detail="por cliente"
        valueClass="text-primary"
      />
      <Stat
        label="Cortes"
        value={String(summary.cuts)}
        detail={`${summary.appCuts} app · ${summary.walkInCuts} local`}
        valueClass="text-on-surface"
      />
      <Stat
        label="Canceladas"
        value={String(summary.cancelled)}
        detail={`${summary.noShows} no ${summary.noShows === 1 ? 'llegó' : 'llegaron'}`}
        valueClass="text-error"
      />
    </div>
  );
}
