import { describe, expect, it } from 'vitest';
import { areaOfPath, isBookingPaymentRedirect, postLoginTarget, resolveRedirect } from './redirect';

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

describe('acceso admin', () => {
  const admin = (
    role: 'client' | 'barber',
    area: Parameters<typeof resolveRedirect>[2],
    path: string,
  ) => resolveRedirect('signed-in', role, area, path, false, true);

  it('al iniciar sesión, el admin va al panel sea cliente o barbero', () => {
    expect(admin('client', 'public', '/login')).toEqual({ type: 'redirect', to: '/admin' });
    expect(admin('barber', 'public', '/login')).toEqual({ type: 'redirect', to: '/admin' });
  });

  it('entra al panel y conserva el área de su rol base', () => {
    expect(admin('client', 'admin', '/admin/usuarios')).toEqual({ type: 'render' });
    expect(admin('barber', 'admin', '/admin')).toEqual({ type: 'render' });
    expect(admin('client', 'client', '/reservar')).toEqual({ type: 'render' });
    expect(admin('client', 'guest', '/')).toEqual({ type: 'render' });
    expect(admin('barber', 'barber', '/barbero/agenda')).toEqual({ type: 'render' });
  });

  it('fuera de su rol base vuelve al panel', () => {
    expect(admin('client', 'barber', '/barbero/agenda')).toEqual({
      type: 'redirect',
      to: '/admin',
    });
    expect(admin('barber', 'client', '/citas')).toEqual({ type: 'redirect', to: '/admin' });
    expect(admin('barber', 'guest', '/')).toEqual({ type: 'redirect', to: '/admin' });
  });

  it('clientes y barberos sin acceso admin no entran al panel', () => {
    expect(resolveRedirect('signed-in', 'client', 'admin', '/admin')).toEqual({
      type: 'redirect',
      to: '/',
    });
    expect(resolveRedirect('signed-in', 'barber', 'admin', '/admin/negocio')).toEqual({
      type: 'redirect',
      to: '/barbero/agenda',
    });
  });

  it('sin sesión lleva a /login y el retorno al panel solo vale para el admin', () => {
    expect(resolveRedirect('signed-out', null, 'admin', '/admin/usuarios')).toEqual({
      type: 'redirect',
      to: '/login?redirect=%2Fadmin%2Fusuarios',
    });
    expect(postLoginTarget('client', '/admin/usuarios', true)).toBe('/admin/usuarios');
    expect(postLoginTarget('barber', '/barbero/perfil', true)).toBe('/barbero/perfil');
    expect(postLoginTarget('client', '/citas', true)).toBe('/citas');
    expect(postLoginTarget('client', '/admin')).toBe('/');
    expect(postLoginTarget('barber', '/admin')).toBe('/barbero/agenda');
    expect(postLoginTarget('client', '/administrador', true)).toBe('/admin');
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

describe('login antes de pagar (login-antes-de-pagar D2)', () => {
  it('los pasos 1–3 son del área visitante; el pago y las secciones del cliente no', () => {
    for (const path of [
      '/reservar',
      '/reservar?servicio=corte',
      '/reservar/servicio?cupon=GRIZZLY',
      '/reservar/barbero',
      '/reservar/horario',
      '/reservar/horario/',
    ]) {
      expect(areaOfPath(path)).toBe('guest');
    }
    for (const path of [
      '/reservar/pago',
      '/reservar/confirmado?cita=a1',
      '/citas',
      '/perfil',
      '/completar-perfil',
    ]) {
      expect(areaOfPath(path)).toBe('client');
    }
  });

  it('sin sesión, el pago lleva al login y vuelve a él al iniciar sesión', () => {
    expect(resolveRedirect('signed-out', null, 'client', '/reservar/pago')).toEqual({
      type: 'redirect',
      to: '/login?redirect=%2Freservar%2Fpago',
    });
    expect(
      resolveRedirect('signed-in', 'client', 'public', '/login?redirect=%2Freservar%2Fpago'),
    ).toEqual({ type: 'redirect', to: '/reservar/pago' });
  });

  it('el cliente vuelve a un paso público; el barbero va a su inicio', () => {
    expect(postLoginTarget('client', '/reservar/horario')).toBe('/reservar/horario');
    expect(postLoginTarget('barber', '/reservar/servicio')).toBe('/barbero/agenda');
  });
});

describe('isBookingPaymentRedirect', () => {
  it('solo reconoce el paso de pago', () => {
    expect(isBookingPaymentRedirect('/reservar/pago')).toBe(true);
    expect(isBookingPaymentRedirect('/reservar/pago?x=1')).toBe(true);
    expect(isBookingPaymentRedirect('/reservar/pagos')).toBe(false);
    expect(isBookingPaymentRedirect('/citas')).toBe(false);
    expect(isBookingPaymentRedirect(null)).toBe(false);
  });
});
