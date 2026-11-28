import { cn } from '@/lib/cn';
import { focusRing } from './focus';

export interface FilterPillOption {
  value: string;
  label: string;
  /** Contador mostrado entre paréntesis, p. ej. "Pendientes (3)". */
  count?: number;
}

export interface FilterPillsProps {
  options: FilterPillOption[];
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  className?: string;
}

/** Figma: filtros de la agenda del barbero (set `Button` 577:6655; pantallas 577:6736…). */
export function FilterPills({ options, value, onValueChange, label, className }: FilterPillsProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn('-mx-1 flex gap-2 overflow-x-auto px-1 pb-1', className)}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onValueChange(option.value)}
            className={cn(
              'h-9 shrink-0 rounded-full px-[14px] font-display text-base font-bold tracking-[0.04em] shadow-sm transition-colors',
              active
                ? 'bg-primary text-surface-low'
                : 'bg-surface-low text-on-surface-variant hover:text-on-surface',
              focusRing,
            )}
          >
            {option.label}
            {option.count !== undefined && ` (${option.count})`}
          </button>
        );
      })}
    </div>
  );
}
