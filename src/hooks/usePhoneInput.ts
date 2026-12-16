/**
 * Estado de un `PhoneField` (país + número nacional) con la regla del celular
 * (celular-internacional D3). `initial` es un celular guardado en E.164.
 */
import { useState } from 'react';
import {
  isValidPhone,
  maxNationalLength,
  onlyDigits,
  phoneError,
  splitPhone,
  toE164,
  type CountryCode,
} from '@/lib/phone';

export function usePhoneInput(initial?: string | null) {
  const [start] = useState(() => splitPhone(initial));
  const [country, setCountry] = useState<CountryCode>(start.country);
  const [national, setNational] = useState(start.national);

  return {
    /** Mensaje de error, o `undefined` si el número es válido. */
    error: (): string | undefined =>
      isValidPhone(country, national) ? undefined : phoneError(country),
    /** Celular en E.164 (vacío si no es válido). */
    e164: (): string => toE164(country, national) ?? '',
    /** Props para `PhoneField`. */
    field: {
      value: national,
      country,
      onCountryChange: (next: CountryCode) => {
        setCountry(next);
        setNational((value) => value.slice(0, maxNationalLength(next)));
      },
      onChange: (e: { target: { value: string } }) =>
        setNational(onlyDigits(e.target.value).slice(0, maxNationalLength(country))),
    },
  };
}
