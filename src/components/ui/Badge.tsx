import type { VariantProps } from 'class-variance-authority';
import { Check } from 'lucide-react';
import type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { focusRing } from './focus';
import { badgeVariants } from './variants';

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ variant, className, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

/** Especialidades del barbero ("Taper Fade", "Degradado"): Figma 269:7085. */
export function Tag({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded bg-surface-high px-2 py-0.5 font-display text-xs font-bold tracking-[0.07em] text-on-surface-variant',
        className,
      )}
      {...props}
    />
  );
}

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
}

/** Opciones seleccionables (motivos de cancelación, "¿Qué fue lo más destacado?"): 269:10580, 269:10510. */
export function Chip({ selected, onSelectedChange, className, children, ...props }: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => onSelectedChange(!selected)}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border px-2 py-1.5 font-display text-xs font-semibold tracking-[0.06em] transition-colors',
        selected
          ? 'border-primary bg-primary/10 text-primary'
          : 'border-transparent bg-surface text-on-surface-variant hover:text-on-surface',
        focusRing,
        className,
      )}
      {...props}
    >
      {selected && <Check aria-hidden className="h-3.5 w-3.5" />}
      {children}
    </button>
  );
}
