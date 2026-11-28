import { Eye, EyeOff, Smartphone } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  /** Ícono a la izquierda (lucide-react). */
  icon?: ReactNode;
  /** Contenido a la derecha del input (p. ej. botón de mostrar contraseña). */
  trailing?: ReactNode;
  /** Contenido antes del input, dentro del campo (p. ej. prefijo de país). */
  leading?: ReactNode;
  hint?: string;
  error?: string;
  /** Muestra la etiqueta "Opcional" junto al título. */
  optional?: boolean;
  /** Contenido a la derecha de la etiqueta (p. ej. enlace "¿Olvidaste tu clave?"). */
  labelAside?: ReactNode;
  /** `caps`: mayúsculas (Crear cuenta, por defecto) · `normal`: como en Iniciar sesión. */
  labelStyle?: 'caps' | 'normal';
}

/** Figma: campos de "Iniciar sesión" y "Crear cuenta" (670:4123, 670:4257). */
export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  (
    {
      label,
      icon,
      trailing,
      leading,
      hint,
      error,
      optional,
      labelAside,
      labelStyle = 'caps',
      required,
      id,
      className,
      ...props
    },
    ref,
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const hintId = hint ? `${inputId}-hint` : undefined;
    const errorId = error ? `${inputId}-error` : undefined;
    const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

    return (
      <div className={cn('flex flex-col gap-2', className)}>
        <div className="flex items-center justify-between">
          <label
            htmlFor={inputId}
            className={cn(
              'font-display text-xs text-on-surface-variant',
              labelStyle === 'caps'
                ? 'font-bold uppercase tracking-[0.07em]'
                : 'font-semibold tracking-[0.06em]',
            )}
          >
            {label}
            {required && (
              <span aria-hidden className="ml-1 text-primary">
                *
              </span>
            )}
          </label>
          {labelAside}
          {optional && !labelAside && (
            <span className="font-display text-[10px] font-bold uppercase tracking-[0.07em] text-outline">
              Opcional
            </span>
          )}
        </div>
        <div
          className={cn(
            'flex h-12 items-center gap-3 rounded-xl bg-surface-low px-3 shadow-sm ring-1 ring-transparent transition',
            'focus-within:ring-primary',
            error && 'ring-error',
          )}
        >
          {icon && (
            <span aria-hidden className="text-outline [&>svg]:h-[18px] [&>svg]:w-[18px]">
              {icon}
            </span>
          )}
          {leading}
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className="h-full min-w-0 flex-1 bg-transparent text-sm text-on-surface placeholder:text-outline focus:outline-none"
            {...props}
          />
          {trailing}
        </div>
        {error && (
          <p id={errorId} role="alert" className="text-xs text-error">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={hintId} className="text-xs text-outline">
            {hint}
          </p>
        )}
      </div>
    );
  },
);
TextField.displayName = 'TextField';

export type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'trailing'>;

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>((props, ref) => {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      ref={ref}
      type={visible ? 'text' : 'password'}
      autoComplete="current-password"
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          className="rounded text-outline hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {visible ? (
            <EyeOff className="h-[18px] w-[18px]" />
          ) : (
            <Eye className="h-[18px] w-[18px]" />
          )}
        </button>
      }
      {...props}
    />
  );
});
PasswordField.displayName = 'PasswordField';

export type PhoneFieldProps = Omit<TextFieldProps, 'type' | 'leading' | 'icon'>;

/** Celular de Bolivia: prefijo fijo +591 y 8 dígitos. */
export const PhoneField = forwardRef<HTMLInputElement, PhoneFieldProps>((props, ref) => (
  <TextField
    ref={ref}
    type="tel"
    inputMode="numeric"
    autoComplete="tel-national"
    maxLength={8}
    pattern="[0-9]{8}"
    leading={
      <span className="flex items-center gap-2 border-r border-surface-high pr-3 font-display text-xs font-bold text-on-surface">
        <Smartphone aria-hidden className="h-[18px] w-[18px] text-outline" />
        <span aria-label="Prefijo de Bolivia">BO +591</span>
      </span>
    }
    {...props}
  />
));
PhoneField.displayName = 'PhoneField';
