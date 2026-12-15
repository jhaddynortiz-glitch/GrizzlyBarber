import { describe, expect, it } from 'vitest';
import { resolveSafeOrigin } from './useLegalBack';

describe('resolveSafeOrigin', () => {
  it('acepta rutas internas con o sin query params', () => {
    expect(resolveSafeOrigin({ from: '/registro' })).toBe('/registro');
    expect(resolveSafeOrigin({ from: '/registro?redirect=%2Fcitas' })).toBe(
      '/registro?redirect=%2Fcitas',
    );
    expect(resolveSafeOrigin({ from: '  /perfil  ' })).toBe('/perfil');
  });

  it('rechaza valores ausentes, inválidos o externos', () => {
    expect(resolveSafeOrigin(null)).toBeNull();
    expect(resolveSafeOrigin(undefined)).toBeNull();
    expect(resolveSafeOrigin({})).toBeNull();
    expect(resolveSafeOrigin({ from: '' })).toBeNull();
    expect(resolveSafeOrigin({ from: '//sitio-externo.com' })).toBeNull();
    expect(resolveSafeOrigin({ from: 'https://sitio-externo.com' })).toBeNull();
    expect(resolveSafeOrigin({ from: 'registro' })).toBeNull();
  });
});
