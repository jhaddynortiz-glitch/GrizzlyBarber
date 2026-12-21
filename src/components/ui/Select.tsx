import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { focusRing } from './focus';

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
  disabled?: boolean;
}

export interface SelectProps<T extends string | number = string> {
  value: T;
  options: readonly SelectOption<T>[];
  onValueChange: (value: T) => void;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
  menuAlign?: 'left' | 'right';
}

/**
 * Selector desplegable estilizado con los tokens de Grizzly Barber (`docs/componentes.md` §2).
 * Reemplaza a `<select>` nativo para mantener coherencia visual en todos los navegadores.
 */
export function Select<T extends string | number = string>({
  value,
  options,
  onValueChange,
  ariaLabel,
  disabled = false,
  className,
  menuAlign = 'right',
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const current = options.find((opt) => opt.value === value);

  return (
    <div ref={rootRef} className={cn('relative inline-block', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex h-8 items-center justify-between gap-2 rounded-lg border border-outline-variant/50 bg-surface-lowest px-2.5 font-sans text-xs font-medium text-on-surface transition-colors hover:border-outline/70 disabled:opacity-40',
          open && 'border-primary/70',
          focusRing,
        )}
      >
        <span className="tabular-nums">{current?.label ?? String(value)}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            'h-3.5 w-3.5 text-on-surface-variant transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={cn(
            'absolute z-50 mt-1.5 max-h-52 min-w-[104px] overflow-y-auto rounded-xl border border-outline-variant/60 bg-surface-low p-1 shadow-xl [scrollbar-color:#4D4635_#1C1B1B] [scrollbar-width:thin]',
            menuAlign === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={String(opt.value)} role="option" aria-selected={selected}>
                <button
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => {
                    onValueChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-35',
                    selected
                      ? 'bg-primary/15 font-semibold text-primary'
                      : 'text-on-surface hover:bg-surface-high',
                  )}
                >
                  <span>{opt.label}</span>
                  {selected && <Check aria-hidden className="h-3.5 w-3.5 shrink-0 text-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
