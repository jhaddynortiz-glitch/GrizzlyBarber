import { describe, expect, it } from 'vitest';
import { postLoginTarget, resolveRedirect } from './redirect';

describe('resolveRedirect', () => {
  it('espera mientras se resuelve la sesión', () => {
    expect(resolveRedirect('loading', null, 'client', '/citas')).toEqual({ type: 'wait' });
    expect(resolveRedirect('loading', null, 'public', '/login')).toEqual({ type: 'wait' });
  });

  it('sin sesión, una ruta protegida lleva a /login conservando la ruta pedida', () => {
    expect(resolveRedirect('signed-out', null, 'client', '/citas?tab=completadas')).toEqual({
      type: 'redirect',
      to: '/login?redirect=%2Fcitas%3Ftab%3Dcompletadas',
    });
  });

  it('muestra la ruta si el rol coincide', () => {
    expect(resolveRedirect('signed-in', 'client', 'client', '/')).toEqual({ type: 'render' });
    expect(resolveRedirect('signed-in', 'barber', 'barber', '/barbero/agenda')).toEqual({
      type: 'render',
    });
  });

  it('con el rol equivocado lleva al inicio de su propio rol', () => {
    expect(resolveRedirect('signed-in', 'client', 'barber', '/barbero/agenda')).toEqual({
      type: 'redirect',
      to: '/',
    });
    expect(resolveRedirect('signed-in', 'barber', 'client', '/reservar')).toEqual({
      type: 'redirect',
      to: '/barbero/agenda',
    });
  });

  it('las rutas públicas con sesión llevan al inicio del rol', () => {
    expect(resolveRedirect('signed-in', 'barber', 'public', '/login')).toEqual({
      type: 'redirect',
      to: '/barbero/agenda',
    });
    expect(resolveRedirect('signed-out', null, 'public', '/login')).toEqual({ type: 'render' });
  });

  it('el Inicio se ve sin sesión y con sesión de cliente; el barbero va a su agenda', () => {
    expect(resolveRedirect('signed-out', null, 'guest', '/')).toEqual({ type: 'render' });
    expect(resolveRedirect('signed-in', 'client', 'guest', '/')).toEqual({ type: 'render' });
    expect(resolveRedirect('signed-in', 'barber', 'guest', '/')).toEqual({
      type: 'redirect',
      to: '/barbero/agenda',
    });
  });
});

describe('postLoginTarget', () => {
  it('vuelve a la ruta pedida si corresponde al rol', () => {
    expect(postLoginTarget('client', '/citas')).toBe('/citas');
    expect(postLoginTarget('client', '/citas?tab=completadas')).toBe('/citas?tab=completadas');
    expect(postLoginTarget('barber', '/barbero/perfil')).toBe('/barbero/perfil');
  });

  it('ignora rutas de otro rol', () => {
    expect(postLoginTarget('client', '/barbero/agenda')).toBe('/');
    expect(postLoginTarget('barber', '/reservar')).toBe('/barbero/agenda');
  });

  it('ignora destinos externos o vacíos', () => {
    expect(postLoginTarget('client', '//sitio-externo.com')).toBe('/');
    expect(postLoginTarget('client', 'https://sitio-externo.com')).toBe('/');
    expect(postLoginTarget('client', null)).toBe('/');
  });

  it('al entrar a /login con sesión aplica el retorno', () => {
    expect(resolveRedirect('signed-in', 'client', 'public', '/login?redirect=%2Fcitas')).toEqual({
      type: 'redirect',
      to: '/citas',
    });
  });
});

describe('holdRedirect', () => {
  it('mientras se completa el registro, la pantalla pública no redirige', () => {
    expect(resolveRedirect('signed-in', 'client', 'public', '/registro', true)).toEqual({
      type: 'render',
    });
  });

  it('no afecta a las rutas protegidas', () => {
    expect(resolveRedirect('signed-out', null, 'client', '/citas', true)).toEqual({
      type: 'redirect',
      to: '/login?redirect=%2Fcitas',
    });
  });
});
