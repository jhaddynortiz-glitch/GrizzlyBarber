import { render, screen } from '@testing-library/react';
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useBooking } from '@/store/booking';
import { useSession } from '@/store/session';
import { ProfileGate, RouteGuard } from './guards';
import type { RouteArea } from './redirect';
import { routes } from './router';

interface Guarding {
  area: RouteArea | null;
  profileGate: boolean;
}

/** Recorre el árbol de rutas y devuelve el guard (área y `ProfileGate`) que protege `path`. */
function guardOf(path: string, tree: RouteObject[] = routes, outer?: Guarding): Guarding | null {
  for (const route of tree) {
    let guarding = outer ?? { area: null, profileGate: false };
    const element = route.element;
    if (isValidElement(element) && element.type === RouteGuard) {
      const guard = element as ReactElement<{ area: RouteArea; children: ReactNode }>;
      const child = guard.props.children;
      guarding = {
        area: guard.props.area,
        profileGate: isValidElement(child) && child.type === ProfileGate,
      };
    }
    if (route.path === path) return guarding;
    if (route.children) {
      const found = guardOf(path, route.children, guarding);
      if (found) return found;
    }
  }
  return null;
}

describe('rutas de la reserva (login-antes-de-pagar D1)', () => {
  it('los pasos 1–3 son del área visitante y no piden perfil completo', () => {
    for (const path of [
      '/reservar',
      '/reservar/servicio',
      '/reservar/barbero',
      '/reservar/horario',
    ]) {
      expect(guardOf(path)).toEqual({ area: 'guest', profileGate: false });
    }
  });

  it('el pago, la confirmación, Mis Citas y Perfil piden sesión de cliente y perfil', () => {
    for (const path of ['/reservar/pago', '/reservar/confirmado', '/citas', '/perfil']) {
      expect(guardOf(path)).toEqual({ area: 'client', profileGate: true });
    }
  });
});

describe('recorrido de un visitante hasta el pago', () => {
  beforeEach(() => {
    sessionStorage.clear();
    useBooking.getState().reset();
    useSession.getState().signOut();
  });

  it('elige sin sesión, inicia sesión antes del pago y vuelve con su selección', async () => {
    const router = createMemoryRouter(
      [
        { path: '/login', element: <RouteGuard area="public">Pantalla login</RouteGuard> },
        {
          path: '/reservar/horario',
          element: <RouteGuard area="guest">Paso 3</RouteGuard>,
        },
        { path: '/reservar/pago', element: <RouteGuard area="client">Paso 4</RouteGuard> },
      ],
      { initialEntries: ['/reservar/horario'] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByText('Paso 3')).toBeInTheDocument();

    const booking = useBooking.getState();
    booking.selectService('fade', false);
    booking.selectBarber('mateo');
    booking.selectSlot('2026-12-23', '10:00');

    void router.navigate('/reservar/pago');
    expect(await screen.findByText('Pantalla login')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Freservar%2Fpago');

    useSession.getState().signIn({ uid: 'u1', displayName: 'Juan', email: null }, 'client');
    expect(await screen.findByText('Paso 4')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/reservar/pago');
    expect(useBooking.getState()).toMatchObject({
      serviceId: 'fade',
      barberId: 'mateo',
      date: '2026-12-23',
      startTime: '10:00',
    });
    expect(JSON.parse(sessionStorage.getItem('grizzly-booking') ?? '{}')).toMatchObject({
      state: { serviceId: 'fade', barberId: 'mateo', startTime: '10:00' },
    });
  });
});
