import { describe, expect, it } from 'vitest';
import { bankDecrypt, bankEncrypt } from './crypto.js';

// Ejemplo de la sección 5.1 del manual API Market v1.4.0 (llave de prueba pública del manual).
const MANUAL_KEY = '40A318B299F245C2B697176723088629';
const MANUAL_ENCRYPTED = 'KJAzqjmwjxIOqVo5J3IH0/7fGmNdzuyszrlqexVSeos=';

describe('cifrado del banco', () => {
  it('descifra el ejemplo del manual', () => {
    expect(bankDecrypt(MANUAL_ENCRYPTED, MANUAL_KEY)).toBe('1234');
  });

  it('cifra con el mismo formato (IV + texto) y es reversible', () => {
    const iv = Buffer.from(MANUAL_ENCRYPTED, 'base64').subarray(0, 16);
    expect(bankEncrypt('1234', MANUAL_KEY, iv)).toBe(MANUAL_ENCRYPTED);
    expect(bankDecrypt(bankEncrypt('1061602532', MANUAL_KEY), MANUAL_KEY)).toBe('1061602532');
  });

  it('usa un IV distinto en cada cifrado', () => {
    expect(bankEncrypt('x', MANUAL_KEY)).not.toBe(bankEncrypt('x', MANUAL_KEY));
  });

  it('rechaza una llave que no tiene 32 caracteres', () => {
    expect(() => bankEncrypt('x', 'corta')).toThrow(/32 caracteres/);
  });
});
