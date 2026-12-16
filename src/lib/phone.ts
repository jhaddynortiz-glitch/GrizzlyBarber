/**
 * Regla única del celular (celular-internacional D1). La misma lógica vive en
 * `functions/src/profile/phone.ts` para el servidor.
 * Bolivia: 8 dígitos que empiezan con 5, 6 o 7. Otro país: número válido según libphonenumber-js.
 */
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/max';

export type { CountryCode };

export const DEFAULT_COUNTRY: CountryCode = 'BO';
const BOLIVIA_MOBILE = /^[567]\d{7}$/;

export const onlyDigits = (value: string) => value.replace(/\D/g, '');

/** Largo máximo del número nacional para el país. */
export const maxNationalLength = (country: CountryCode) => (country === 'BO' ? 8 : 15);

export function callingCode(country: CountryCode): string {
  return getCountryCallingCode(country);
}

export function isValidPhone(country: CountryCode, national: string): boolean {
  const digits = onlyDigits(national);
  if (country === 'BO') return BOLIVIA_MOBILE.test(digits);
  if (!digits) return false;
  const parsed = parsePhoneNumberFromString(digits, country);
  return parsed?.country === country && parsed.isValid();
}

/** `+<código><número>` o `null` si el número no es válido para el país. */
export function toE164(country: CountryCode, national: string): string | null {
  if (!isValidPhone(country, national)) return null;
  if (country === 'BO') return `+591${onlyDigits(national)}`;
  return parsePhoneNumberFromString(onlyDigits(national), country)?.number ?? null;
}

/** País y número nacional de un celular guardado; un `+591…` siempre es Bolivia. */
export function splitPhone(e164: string | null | undefined): {
  country: CountryCode;
  national: string;
} {
  const value = (e164 ?? '').trim();
  if (value.startsWith('+591')) return { country: 'BO', national: value.slice(4) };
  const parsed = value ? parsePhoneNumberFromString(value) : undefined;
  if (parsed?.country) return { country: parsed.country, national: parsed.nationalNumber };
  return { country: DEFAULT_COUNTRY, national: '' };
}

/** `true` si un celular guardado en E.164 cumple la regla de su país. */
export function isValidE164(e164: string): boolean {
  if (!/^\+[1-9]\d{6,14}$/.test(e164)) return false;
  const { country, national } = splitPhone(e164);
  return national !== '' && toE164(country, national) === e164;
}

/** Formato internacional legible (`+591 71234567`); el texto tal cual si no se interpreta. */
export function formatPhone(e164: string | null | undefined): string {
  const value = (e164 ?? '').trim();
  if (value.startsWith('+591') && value.length === 12) return `+591 ${value.slice(4)}`;
  return parsePhoneNumberFromString(value)?.formatInternational() ?? value;
}

const regionNames = new Intl.DisplayNames(['es'], { type: 'region' });

export function countryName(country: CountryCode): string {
  return regionNames.of(country) ?? country;
}

/** Mensaje de error del celular para el país elegido. */
export function phoneError(country: CountryCode): string {
  return country === 'BO'
    ? 'Celular de 8 dígitos que empiece con 5, 6 o 7.'
    : `Número no válido para ${countryName(country)}.`;
}

export interface CountryOption {
  code: CountryCode;
  name: string;
  callingCode: string;
}

const fold = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

let cache: CountryOption[] | null = null;

/** Países con Bolivia primero y el resto por nombre en español. */
export function countryOptions(): CountryOption[] {
  if (cache) return cache;
  const options = getCountries().map((code) => ({
    code,
    name: countryName(code),
    callingCode: callingCode(code),
  }));
  options.sort((a, b) =>
    a.code === 'BO' ? -1 : b.code === 'BO' ? 1 : a.name.localeCompare(b.name, 'es'),
  );
  cache = options;
  return options;
}

/** Filtra por nombre (sin tildes), código ISO o código de llamada. */
export function searchCountries(query: string): CountryOption[] {
  const q = fold(query.trim()).replace(/^\+/, '');
  if (!q) return countryOptions();
  return countryOptions().filter(
    (option) =>
      fold(option.name).includes(q) ||
      option.code.toLowerCase() === q ||
      option.callingCode.startsWith(q),
  );
}
