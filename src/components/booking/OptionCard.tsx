import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface OptionCardProps {
  /** `name` del grupo de radios. */
  name: string;
  value: string;
  checked: boolean;
  onSelect: () => void;
  imageUrl?: string;
  imageAlt?: string;
  /** Ícono cuando no hay foto. */
  fallbackIcon: LucideIcon;
  children: ReactNode;
  /** Contenido debajo de la tarjeta, fuera del radio (p. ej. "Ver reseñas"). */
  footer?: ReactNode;
  disabled?: boolean;
}

/**
 * Tarjeta seleccionable de la reserva (Figma 269:1059, 269:7085): radio nativo oculto dentro
 * del label, foto 66×96 (o ícono) e indicador circular. Seleccionada: borde dorado.
 */
export function OptionCard({
  name,
  value,
  checked,
  onSelect,
  imageUrl,
  imageAlt = '',
  fallbackIcon: FallbackIcon,
  children,
  footer,
  disabled = false,
}: OptionCardProps) {
  return (
    <li>
      <label
        className={cn(
          'flex cursor-pointer items-center gap-4 rounded-xl border bg-surface-low p-5 transition-colors',
          'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background',
          checked ? 'border-primary' : 'border-outline-variant/40 hover:border-outline-variant',
          disabled && 'cursor-not-allowed opacity-35 hover:border-outline-variant/40',
        )}
      >
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          disabled={disabled}
          onChange={onSelect}
          className="sr-only"
        />
        <div className="flex h-24 w-[66px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-high">
          {imageUrl ? (
            <img
              src={imageUrl}
              alt={imageAlt}
              width={66}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <FallbackIcon aria-hidden className="h-6 w-6 text-on-surface-variant" />
          )}
        </div>
        <div className="min-w-0 flex-1">{children}</div>
        <span
          aria-hidden
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
            checked ? 'bg-primary' : 'bg-surface-high',
          )}
        >
          {checked && <span className="h-2.5 w-2.5 rounded-full bg-on-primary" />}
        </span>
      </label>
      {footer}
    </li>
  );
}
