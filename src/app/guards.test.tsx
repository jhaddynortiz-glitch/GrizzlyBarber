import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSession, type Role } from '@/store/session';
import { RouteGuard } from './guards';

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/login', element: <RouteGuard area="public">Pantalla login</RouteGuard> },
      { path: '/', element: <RouteGuard area="guest">Inicio cliente</RouteGuard> },
      { path: '/citas', element: <RouteGuard area="client">Mis citas</RouteGuard> },
      {
        path: '/barbero/agenda',
        element: <RouteGuard area="barber">Agenda barbero</RouteGuard>,
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const signIn = (role: Role) =>
  useSession.getState().signIn({ uid: 'u1', displayName: 'Juan', email: null }, role);

beforeEach(() => useSession.setState({ status: 'loading', user: null, role: null }));

describe('RouteGuard', () => {
  it('muestra la pantalla de carga mientras se resuelve la sesión', () => {
    renderAt('/citas');
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeInTheDocument();
  });

  it('sin sesión lleva a /login con la ruta pedida', () => {
    useSession.getState().signOut();
    const router = renderAt('/barbero/agenda');
    expect(screen.getByText('Pantalla login')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fbarbero%2Fagenda');
  });

  it('un visitante sin sesión ve el Inicio', () => {
    useSession.getState().signOut();
    renderAt('/');
    expect(screen.getByText('Inicio cliente')).toBeInTheDocument();
  });

  it('un visitante que abre Mis Citas va a /login y vuelve después', () => {
    useSession.getState().signOut();
    const router = renderAt('/citas');
    expect(screen.getByText('Pantalla login')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fcitas');
  });

  it('un cliente no puede entrar a la agenda del barbero', () => {
    signIn('client');
    renderAt('/barbero/agenda');
    expect(screen.getByText('Inicio cliente')).toBeInTheDocument();
  });

  it('un barbero con sesión que abre /login va a su agenda', () => {
    signIn('barber');
    renderAt('/login');
    expect(screen.getByText('Agenda barbero')).toBeInTheDocument();
  });
});

describe('ProfileGate', () => {
  it('cliente sin perfil va a completar perfil con la ruta pedida; con perfil pasa', async () => {
    const { ProfileGate } = await import('./guards');
    const { useProfileStatus } = await import('@/store/profileStatus');
    signIn('client');
    useProfileStatus.setState({ uid: 'u1', status: 'missing', check: () => undefined });
    const router = createMemoryRouter(
      [
        { path: '/citas', element: <ProfileGate>Mis citas</ProfileGate> },
        { path: '/completar-perfil', element: <p>Completar</p> },
      ],
      { initialEntries: ['/citas'] },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByText('Completar')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fcitas');
  });

  it('cliente con perfil ve la pantalla', async () => {
    const { ProfileGate } = await import('./guards');
    const { useProfileStatus } = await import('@/store/profileStatus');
    signIn('client');
    useProfileStatus.setState({ uid: 'u1', status: 'complete', check: () => undefined });
    const router = createMemoryRouter(
      [{ path: '/citas', element: <ProfileGate>Mis citas</ProfileGate> }],
      {
        initialEntries: ['/citas'],
      },
    );
    render(<RouterProvider router={router} />);
    expect(screen.getByText('Mis citas')).toBeInTheDocument();
  });
});
