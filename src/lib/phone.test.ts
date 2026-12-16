import { describe, expect, it } from 'vitest';
import {
  countryOptions,
  formatPhone,
  isValidE164,
  isValidPhone,
  phoneError,
  searchCountries,
  splitPhone,
  toE164,
} from './phone';

describe('isValidPhone / toE164', () => {
  it.each(['51234567', '61234567', '71234567'])('Bolivia %s es válido', (n) => {
    expect(isValidPhone('BO', n)).toBe(true);
    expect(toE164('BO', n)).toBe(`+591${n}`);
  });

  it.each(['41234567', '7123456', '712345678', ''])('Bolivia %s es inválido', (n) => {
    expect(isValidPhone('BO', n)).toBe(false);
    expect(toE164('BO', n)).toBeNull();
  });

  it.each([
    ['AR', '91123456789', '+5491123456789'],
    ['US', '2015550123', '+12015550123'],
    ['ES', '612345678', '+34612345678'],
  ] as const)('%s %s es válido y se guarda en E.164', (country, n, e164) => {
    expect(isValidPhone(country, n)).toBe(true);
    expect(toE164(country, n)).toBe(e164);
  });

  it.each([
    ['AR', '123'],
    ['US', '0005550123'],
    ['ES', '012345678'],
  ] as const)('%s %s es inválido', (country, n) => {
    expect(isValidPhone(country, n)).toBe(false);
  });
});

describe('splitPhone', () => {
  it('un +591 guardado es Bolivia con su número nacional', () => {
    expect(splitPhone('+59171234567')).toEqual({ country: 'BO', national: '71234567' });
  });

  it('interpreta un número extranjero', () => {
    expect(splitPhone('+34612345678')).toEqual({ country: 'ES', national: '612345678' });
  });

  it('sin número vuelve a Bolivia vacío', () => {
    expect(splitPhone('')).toEqual({ country: 'BO', national: '' });
    expect(splitPhone(undefined)).toEqual({ country: 'BO', national: '' });
  });
});

describe('isValidE164', () => {
  it.each(['+59151234567', '+59171234567', '+34612345678', '+12015550123'])('%s', (n) => {
    expect(isValidE164(n)).toBe(true);
  });

  it.each(['71234567', '+59141234567', '+3401234', 'hola'])('%s es inválido', (n) => {
    expect(isValidE164(n)).toBe(false);
  });
});

describe('formatPhone', () => {
  it('muestra Bolivia y extranjeros con formato internacional', () => {
    expect(formatPhone('+59171234567')).toBe('+591 71234567');
    expect(formatPhone('+34612345678')).toBe('+34 612 34 56 78');
  });

  it('deja el texto tal cual si no lo entiende', () => {
    expect(formatPhone('abc')).toBe('abc');
  });
});

describe('países', () => {
  it('Bolivia va primero y los nombres están en español', () => {
    const [first] = countryOptions();
    expect(first).toMatchObject({ code: 'BO', name: 'Bolivia', callingCode: '591' });
    expect(countryOptions().find((c) => c.code === 'ES')?.name).toBe('España');
  });

  it('busca por nombre sin tildes, código ISO o código de llamada', () => {
    expect(searchCountries('espana').map((c) => c.code)).toContain('ES');
    expect(searchCountries('ar').map((c) => c.code)).toContain('AR');
    expect(searchCountries('+54').map((c) => c.code)).toEqual(['AR']);
  });

  it('mensajes de error por país', () => {
    expect(phoneError('BO')).toBe('Celular de 8 dígitos que empiece con 5, 6 o 7.');
    expect(phoneError('AR')).toBe('Número no válido para Argentina.');
  });
});
