import { ArrowDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/services/cashService';
import type { AdminConversion } from '@/services/adminConversionService';

/** Ancho de cada bloque: se angosta paso a paso como en el Figma. */
const WIDTHS = ['w-full', 'w-[85%]', 'w-[72%]', 'w-[60%]', 'w-[50%]'];

/** Texto entre pasos: "21% eligen servicio · 79% solo miran". */
const TRANSITIONS = [
  (p: number) => `${p}% eligen servicio · ${100 - p}% solo miran`,
  (p: number) => `${p}% pasan a elegir barbero`,
  (p: number) => `${p}% eligen horario · ${100 - p}% sin cupo`,
  (p: number, dropped: number) => `${p}% pagan QR · ${formatAmount(dropped)} abandonan`,
];

/** Embudo de 5 pasos con cantidad, % sobre el anterior y caída (resumen-conversion D5). */
export function FunnelChart({ data }: { data: AdminConversion }) {
  const last = data.funnel.length - 1;
  return (
    <section
      aria-labelledby="funnel-title"
      className="flex flex-col gap-3 rounded-xl bg-surface-low p-4"
    >
      <div className="flex items-center justify-between">
        <h2
          id="funnel-title"
          className="font-display text-xs font-bold uppercase tracking-[0.08em] text-on-surface"
        >
          Embudo de conversión
        </h2>
        <span className="text-xs text-outline">Paso a paso</span>
      </div>
      {data.visits === 0 ? (
        <p className="py-6 text-center text-sm text-on-surface-variant">
          Sin visitas medidas en este periodo. El embudo se mide desde el 16 de diciembre de 2026.
        </p>
      ) : (
        <ol className="flex flex-col items-center">
          {data.funnel.map((step, i) => (
            <li key={step.label} className="flex w-full flex-col items-center">
              {/* Sin nadie en el paso anterior no hay caída que contar. */}
              {i > 0 && data.funnel[i - 1].count > 0 && (
                <p
                  className={cn(
                    'flex items-center gap-1 py-1.5 text-[11px]',
                    i === last ? 'text-error' : 'text-on-surface-variant',
                  )}
                >
                  <ArrowDown aria-hidden className="h-3 w-3" />
                  {TRANSITIONS[i - 1](step.percent, step.dropped)}
                </p>
              )}
              <div
                className={cn(
                  'flex flex-col items-center rounded-lg border px-3 py-2',
                  WIDTHS[i],
                  i === 0 && 'border-outline/40 bg-surface',
                  i > 0 && i < last && 'border-primary/50 bg-primary-muted/50',
                  i === last && 'border-success/50 bg-success/15',
                )}
              >
                <p className="font-display text-lg font-bold">
                  <span className={i === last ? 'text-success' : 'text-on-surface'}>
                    {formatAmount(step.count)}
                  </span>{' '}
                  <span
                    className={cn('text-xs', i === 0 ? 'text-on-surface-variant' : 'text-primary')}
                  >
                    ({step.percent}%)
                  </span>
                </p>
                <p className="text-xs text-on-surface-variant">
                  {i + 1}. {step.label}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
