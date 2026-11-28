import type { Role, SessionStatus } from '@/store/session';

/**
 * Área a la que pertenece una ruta:
 * - `public`: solo sin sesión (login, registro).
 * - `guest`: visitantes y clientes (Inicio); un barbero va a su agenda.
 * - `client` / `barber`: requieren sesión con ese rol.
 */
export type RouteArea = 'public' | 'guest' | Role;

export type RedirectDecision =
  { type: 'wait' } | { type: 'render' } | { type: 'redirect'; to: string };

export const HOME_BY_ROLE: Record<Role, string> = {
  client: '/',
  barber: '/barbero/agenda',
};

/** Área de una ruta de la app (para validar el destino `?redirect=`). */
export function areaOfPath(path: string): RouteArea {
  if (path === '/barbero' || path.startsWith('/barbero/')) return 'barber';
  if (/^\/(reservar|citas|perfil|completar-perfil)(\/|\?|$)/.test(path)) return 'client';
  if (path === '/' || path.startsWith('/?')) return 'guest';
  return 'public';
}

/**
 * Destino tras iniciar sesión (D4 de iniciar-sesion): la ruta pedida si es interna y
 * corresponde al rol; si no, el inicio del rol.
 */
export function postLoginTarget(role: Role, redirectParam: string | null): string {
  const home = HOME_BY_ROLE[role];
  if (!redirectParam || !redirectParam.startsWith('/') || redirectParam.startsWith('//')) {
    return home;
  }
  const area = areaOfPath(redirectParam);
  const allowed = area === role || (area === 'guest' && role === 'client');
  return allowed ? redirectParam : home;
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
): RedirectDecision {
  if (status === 'loading') return { type: 'wait' };

  if (area === 'public') {
    if (status !== 'signed-in' || !role || holdRedirect) return { type: 'render' };
    const query = requestedPath.includes('?')
      ? requestedPath.slice(requestedPath.indexOf('?'))
      : '';
    return {
      type: 'redirect',
      to: postLoginTarget(role, new URLSearchParams(query).get('redirect')),
    };
  }

  if (area === 'guest') {
    return status === 'signed-in' && role === 'barber'
      ? { type: 'redirect', to: HOME_BY_ROLE.barber }
      : { type: 'render' };
  }

  if (status === 'signed-out' || !role) {
    return { type: 'redirect', to: `/login?redirect=${encodeURIComponent(requestedPath)}` };
  }

  return role === area ? { type: 'render' } : { type: 'redirect', to: HOME_BY_ROLE[role] };
}
