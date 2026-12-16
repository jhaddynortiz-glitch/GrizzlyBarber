import { cn } from '@/lib/cn';
import { formatAmount } from '@/services/cashService';
import type { AdminSummary } from '@/services/adminSummaryService';

/** Entrada en bruto con variación y QR vs efectivo (Figma 12-5575; resumen-caja D2). */
export function GrossIncomeCard({
  summary,
  title,
  changeText,
}: {
  summary: AdminSummary;
  /** "Entrada en bruto · Diciembre". */
  title: string;
  /** "vs Nov". */
  changeText: string;
}) {
  const { change } = summary;
  return (
    <section
      aria-label="Entrada en bruto"
      className="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-low p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-on-surface-variant">
          {title}
        </h2>
        {change !== null && (
          <span
            className={cn(
              'rounded-full px-2.5 py-1 font-display text-[11px] font-bold',
              change >= 0 ? 'bg-success/15 text-success' : 'bg-error/15 text-error',
            )}
          >
            {change >= 0 ? '+' : ''}
            {change}% {changeText}
          </span>
        )}
      </div>
      <p className="font-display text-4xl font-bold text-primary">
        {formatAmount(summary.total)} Bs
      </p>
      <p className="text-sm text-on-surface-variant">
        {summary.cuts} {summary.cuts === 1 ? 'corte cobrado' : 'cortes cobrados'} · Promedio{' '}
        {formatAmount(summary.averageTicket)} Bs por cliente
      </p>
      <div aria-hidden className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-surface-highest">
        <span className="rounded-full bg-primary" style={{ width: `${summary.qrPercent}%` }} />
        <span className="rounded-full bg-success" style={{ width: `${summary.cashPercent}%` }} />
      </div>
      <div className="flex justify-between text-xs">
        <span className="flex items-center gap-1.5 text-primary">
          <span aria-hidden className="h-2 w-2 rounded-full bg-primary" />
          QR ({summary.qrPercent}%): {formatAmount(summary.qr)} Bs
        </span>
        <span className="flex items-center gap-1.5 text-success">
          <span aria-hidden className="h-2 w-2 rounded-full bg-success" />
          Efec. ({summary.cashPercent}%): {formatAmount(summary.cash)} Bs
        </span>
      </div>
    </section>
  );
}
