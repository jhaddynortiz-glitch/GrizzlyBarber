import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { focusRing } from './focus';

export interface CheckboxProps {
  label: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  required?: boolean;
  name?: string;
  /** Mensaje de error debajo de la casilla, asociado para lectores de pantalla. */
  error?: string;
  className?: string;
}

/** Figma: "Recordarme en este equipo" y "Acepto los Términos" (670:4123, 670:4257). */
export function Checkbox({ label, onCheckedChange, error, className, ...props }: CheckboxProps) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-start gap-3">
        <CheckboxPrimitive.Root
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={errorId}
          onCheckedChange={(state) => onCheckedChange?.(state === true)}
          className={cn(
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-outline bg-surface-low',
            'aria-[invalid=true]:border-error',
            'data-[state=checked]:border-primary data-[state=checked]:bg-primary',
            'disabled:cursor-not-allowed disabled:opacity-50',
            focusRing,
          )}
          {...props}
        >
          <CheckboxPrimitive.Indicator>
            <Check aria-hidden className="h-3.5 w-3.5 text-on-primary" strokeWidth={3} />
          </CheckboxPrimitive.Indicator>
        </CheckboxPrimitive.Root>
        <label htmlFor={id} className="text-sm text-on-surface">
          {label}
        </label>
      </div>
      {error && (
        <p id={errorId} role="alert" className="pl-8 text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
