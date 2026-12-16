/**
 * Celular con código de país (celular-internacional D2). Bolivia +591 por defecto;
 * el prefijo abre `CountryPickerSheet`. Sin frame en Figma: sigue el estilo del prefijo anterior.
 */
import { ChevronDown, Search } from 'lucide-react';
import { forwardRef, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  callingCode,
  countryName,
  DEFAULT_COUNTRY,
  maxNationalLength,
  searchCountries,
  type CountryCode,
} from '@/lib/phone';
import { BottomSheet } from './BottomSheet';
import { focusRing } from './focus';
import { TextField, type TextFieldProps } from './TextField';

export interface CountryPickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selected: CountryCode;
  onSelect: (country: CountryCode) => void;
}

/** Lista de países con búsqueda por nombre, código ISO o código de llamada. */
export function CountryPickerSheet({
  open,
  onOpenChange,
  selected,
  onSelect,
}: CountryPickerSheetProps) {
  const [query, setQuery] = useState('');
  const results = searchCountries(query);

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setQuery('');
        onOpenChange(next);
      }}
      title="Código de país"
    >
      <TextField
        label="Buscar país"
        labelStyle="normal"
        type="search"
        placeholder="Nombre o código, p. ej. Argentina o +54"
        icon={<Search />}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      <ul aria-label="Países" className="mt-3 max-h-[50dvh] overflow-y-auto">
        {results.map((option) => (
          <li key={option.code}>
            <button
              type="button"
              aria-current={option.code === selected ? 'true' : undefined}
              onClick={() => {
                setQuery('');
                onSelect(option.code);
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm text-on-surface hover:bg-surface-high',
                option.code === selected && 'bg-surface-high font-semibold',
                focusRing,
              )}
            >
              <span className="flex-1">{option.name}</span>
              <span className="font-display text-xs text-on-surface-variant">
                +{option.callingCode}
              </span>
            </button>
          </li>
        ))}
        {results.length === 0 && (
          <li className="px-3 py-6 text-center text-sm text-on-surface-variant">
            No encontramos ese país.
          </li>
        )}
      </ul>
    </BottomSheet>
  );
}

export type PhoneFieldProps = Omit<TextFieldProps, 'type' | 'leading' | 'icon'> & {
  /** País elegido (ISO de 2 letras). Bolivia por defecto. */
  country?: CountryCode;
  onCountryChange?: (country: CountryCode) => void;
};

/** Celular: botón de país + número nacional (solo dígitos). */
export const PhoneField = forwardRef<HTMLInputElement, PhoneFieldProps>(
  ({ country: controlled, onCountryChange, disabled, ...props }, ref) => {
    const [own, setOwn] = useState<CountryCode>(DEFAULT_COUNTRY);
    const [picking, setPicking] = useState(false);
    const country = controlled ?? own;

    return (
      <>
        <TextField
          ref={ref}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          maxLength={maxNationalLength(country)}
          disabled={disabled}
          leading={
            <button
              type="button"
              disabled={disabled}
              onClick={() => setPicking(true)}
              aria-label={`País: ${countryName(country)} +${callingCode(country)}. Cambiar`}
              className={cn(
                'flex items-center gap-1.5 rounded border-r border-surface-high pr-3 font-display text-xs font-bold text-on-surface',
                focusRing,
              )}
            >
              <span>
                {country} +{callingCode(country)}
              </span>
              <ChevronDown aria-hidden className="h-3.5 w-3.5 text-outline" />
            </button>
          }
          {...props}
        />
        <CountryPickerSheet
          open={picking}
          onOpenChange={setPicking}
          selected={country}
          onSelect={(next) => {
            setPicking(false);
            setOwn(next);
            onCountryChange?.(next);
          }}
        />
      </>
    );
  },
);
PhoneField.displayName = 'PhoneField';
