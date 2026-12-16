import { describe, expect, it } from 'vitest';
import { isValidPhone, normalizePhone } from './phone.js';

describe('isValidPhone', () => {
  it.each(['51234567', '61234567', '71234567'])('Bolivia %s es válido', (n) => {
    expect(isValidPhone('BO', n)).toBe(true);
  });

  it.each(['41234567', '7123456', ''])('Bolivia %s es inválido', (n) => {
    expect(isValidPhone('BO', n)).toBe(false);
  });

  it.each([
    ['AR', '91123456789'],
    ['US', '2015550123'],
    ['ES', '612345678'],
  ] as const)('%s %s es válido', (country, n) => {
    expect(isValidPhone(country, n)).toBe(true);
  });

  it.each([
    ['AR', '123'],
    ['US', '0005550123'],
  ] as const)('%s %s es inválido', (country, n) => {
    expect(isValidPhone(country, n)).toBe(false);
  });
});

describe('normalizePhone', () => {
  it.each([
    ['+59151234567', '+59151234567'],
    ['+59171234567', '+59171234567'],
    ['71234567', '+59171234567'],
    ['51234567', '+59151234567'],
    ['+34612345678', '+34612345678'],
    ['+12015550123', '+12015550123'],
  ])('%s → %s', (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(['41234567', '+59141234567', '+5917123456', '+3401234', 'hola', ''])(
    '%s es inválido',
    (input) => {
      expect(normalizePhone(input)).toBeNull();
    },
  );
});
