import type { Role, SessionStatus } from '@/store/session';

/**
 * Área a la que pertenece una ruta:
 * - `public`: solo sin sesión (login, registro).
 * - `guest`: visitantes y clientes (Inicio); un barbero va a su inicio.
 * - `client` / `barber`: requieren sesión con ese rol base.
 * - `admin`: requiere el acceso de administrador, sea cual sea el rol base (rol-y-acceso-admin D2).
 */
export type RouteArea = 'public' | 'guest' | Role | 'admin';

export type RedirectDecision =
  { type: 'wait' } | { type: 'render' } | { type: 'redirect'; to: string };

export const HOME_BY_ROLE: Record<Role, string> = {
  client: '/',
  barber: '/barbero/agenda',
};

export const ADMIN_HOME = '/admin';

/** Inicio tras iniciar sesión: el panel si es admin; si no, el inicio de su rol. */
export function homeFor(role: Role, isAdmin = false): string {
  return isAdmin ? ADMIN_HOME : HOME_BY_ROLE[role];
}

/** Si la sesión puede entrar a un área protegida. */
function canEnter(area: RouteArea, role: Role, isAdmin: boolean): boolean {
  if (area === 'admin') return isAdmin;
  if (area === 'guest') return role === 'client';
  return area === role;
}

/**
 * Pasos 1–3 de la reserva: se recorren sin sesión; el login se pide al pasar al pago
 * (login-antes-de-pagar D1–D2).
 */
export const PUBLIC_BOOKING_PATHS = [
  '/reservar',
  '/reservar/servicio',
  '/reservar/barbero',
  '/reservar/horario',
] as const;

function isPublicBookingPath(path: string): boolean {
  const pathname = path.split(/[?#]/)[0].replace(/\/$/, '') || '/';
  return (PUBLIC_BOOKING_PATHS as readonly string[]).includes(pathname);
}

/** ¿El acceso viene del paso de pago de la reserva? Muestra el aviso del login (D4). */
export function isBookingPaymentRedirect(redirect: string | null): boolean {
  return redirect !== null && /^\/reservar\/pago(\?|#|$)/.test(redirect);
}

/** Área de una ruta de la app (para validar el destino `?redirect=`). */
export function areaOfPath(path: string): RouteArea {
  if (path === '/barbero' || path.startsWith('/barbero/')) return 'barber';
  if (/^\/admin(\/|\?|$)/.test(path)) return 'admin';
  if (isPublicBookingPath(path)) return 'guest';
  if (/^\/(reservar|citas|perfil|completar-perfil)(\/|\?|$)/.test(path)) return 'client';
  if (path === '/' || path.startsWith('/?')) return 'guest';
  return 'public';
}

/**
 * Destino tras iniciar sesión (D4 de iniciar-sesion): la ruta pedida si es interna y la sesión
 * puede entrar; si no, su inicio.
 */
export function postLoginTarget(role: Role, redirectParam: string | null, isAdmin = false): string {
  const home = homeFor(role, isAdmin);
  if (!redirectParam || !redirectParam.startsWith('/') || redirectParam.startsWith('//')) {
    return home;
  }
  const area = areaOfPath(redirectParam);
  return area !== 'public' && canEnter(area, role, isAdmin) ? redirectParam : home;
}

/**
 * Decide qué hacer al entrar a una ruta según la sesión (función pura, sin navegador).
 * Spec: openspec/specs/auth/spec.md — "Redirección y rutas por rol".
 */
export function resolveRedirect(
  status: SessionStatus,
  role: Role | null,
  area: RouteArea,
  requestedPath: string,
  holdRedirect = false,
  isAdmin = false,
): RedirectDecision {
  if (status === 'loading') return { type: 'wait' };

  if (area === 'public') {
    if (status !== 'signed-in' || !role || holdRedirect) return { type: 'render' };
    const query = requestedPath.includes('?')
      ? requestedPath.slice(requestedPath.indexOf('?'))
      : '';
    return {
      type: 'redirect',
      to: postLoginTarget(role, new URLSearchParams(query).get('redirect'), isAdmin),
    };
  }

  if (area === 'guest') {
    return status === 'signed-in' && role && role !== 'client'
      ? { type: 'redirect', to: homeFor(role, isAdmin) }
      : { type: 'render' };
  }

  if (status === 'signed-out' || !role) {
    return { type: 'redirect', to: `/login?redirect=${encodeURIComponent(requestedPath)}` };
  }

  return canEnter(area, role, isAdmin)
    ? { type: 'render' }
    : { type: 'redirect', to: homeFor(role, isAdmin) };
}
