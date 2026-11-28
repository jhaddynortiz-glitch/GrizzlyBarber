import { cn } from '@/lib/cn';

export interface StepProgressProps {
  /** Paso actual, empezando en 1. */
  current: number;
  total?: number;
  className?: string;
}

/** Figma: "Section - Progreso de Reserva" (8:1380) en Reservar (269:1059…). */
export function StepProgress({ current, total = 4, className }: StepProgressProps) {
  const label = `Paso ${current} de ${total}`;
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <p className="font-display text-[13px] font-bold uppercase tracking-[0.04em] text-primary">
        {label}
      </p>
      <div
        role="progressbar"
        aria-label="Progreso de la reserva"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={label}
        className="flex gap-1.5"
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-1 flex-1 rounded-full',
              i < current ? 'bg-primary' : 'bg-surface-high',
            )}
          />
        ))}
      </div>
    </div>
  );
}
