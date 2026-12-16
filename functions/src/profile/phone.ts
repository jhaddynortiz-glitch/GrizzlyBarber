/**
 * Regla única del celular en el servidor; misma lógica que `src/lib/phone.ts`
 * (celular-internacional D1). Bolivia: 8 dígitos que empiezan con 5, 6 o 7.
 * Otro país: número válido según libphonenumber-js.
 */
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/max';

const BOLIVIA_MOBILE = /^[567]\d{7}$/;

export function isValidPhone(country: CountryCode, national: string): boolean {
  const digits = national.replace(/\D/g, '');
  if (country === 'BO') return BOLIVIA_MOBILE.test(digits);
  if (!digits) return false;
  const parsed = parsePhoneNumberFromString(digits, country);
  return parsed?.country === country && parsed.isValid();
}

/**
 * Normaliza a E.164 o devuelve `null` si no es válido. Acepta E.164 y, por compatibilidad
 * con versiones viejas de la app, 8 dígitos sueltos de Bolivia.
 */
export function normalizePhone(value: string): string | null {
  const text = value.trim();
  if (/^\d{8}$/.test(text)) return BOLIVIA_MOBILE.test(text) ? `+591${text}` : null;
  if (!/^\+[1-9]\d{6,14}$/.test(text)) return null;
  if (text.startsWith('+591')) return BOLIVIA_MOBILE.test(text.slice(4)) ? text : null;
  const parsed = parsePhoneNumberFromString(text);
  if (!parsed?.country || !isValidPhone(parsed.country, parsed.nationalNumber)) return null;
  return parsed.number === text ? text : null;
}
