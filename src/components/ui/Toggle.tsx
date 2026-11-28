import * as SwitchPrimitive from '@radix-ui/react-switch';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { focusRing } from './focus';

export interface ToggleProps {
  label: string;
  description?: string;
  /** Ícono a la izquierda (lucide-react). */
  icon?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/** Figma: filas de recordatorios (perfil cliente 269:10077) y alertas (perfil barbero 41:16709). */
export function Toggle({ label, description, icon, className, ...props }: ToggleProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <div className={cn('flex items-center gap-3 rounded-lg bg-surface-low p-3', className)}>
      {icon && (
        <span aria-hidden className="text-primary [&>svg]:h-5 [&>svg]:w-5">
          {icon}
        </span>
      )}
      <div className="flex-1">
        <label
          htmlFor={id}
          className="font-display text-xs font-semibold tracking-[0.06em] text-on-surface"
        >
          {label}
        </label>
        {description && (
          <p id={descriptionId} className="text-xs text-on-surface-variant">
            {description}
          </p>
        )}
      </div>
      <SwitchPrimitive.Root
        id={id}
        aria-describedby={descriptionId}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full bg-surface-highest transition-colors',
          'disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-primary',
          focusRing,
        )}
        {...props}
      >
        <SwitchPrimitive.Thumb className="block h-5 w-5 translate-x-0.5 rounded-full bg-on-surface-variant shadow transition-transform data-[state=checked]:translate-x-[22px] data-[state=checked]:bg-surface-low" />
      </SwitchPrimitive.Root>
    </div>
  );
}
