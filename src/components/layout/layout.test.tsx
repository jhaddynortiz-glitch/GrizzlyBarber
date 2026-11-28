import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSession } from '@/store/session';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';

function renderWithRouter(ui: React.ReactNode, path = '/', entries = [path]) {
  const router = createMemoryRouter([{ path: '*', element: ui }], {
    initialEntries: entries,
    initialIndex: entries.length - 1,
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => useSession.setState({ status: 'signed-out', user: null, role: null }));

describe('AppHeader', () => {
  it('muestra "Iniciar sesión" sin usuario y el nombre con usuario', () => {
    renderWithRouter(<AppHeader />);
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('img', { name: 'Grizzly Barber' })).toBeInTheDocument();
  });

  it('muestra el nombre del usuario con sesión', () => {
    useSession.getState().signIn({ uid: 'u1', displayName: 'Juan Andrés', email: null }, 'client');
    renderWithRouter(<AppHeader />);
    expect(screen.getByText('Juan Andrés')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).not.toBeInTheDocument();
  });

  it('el botón Volver solo aparece si se pide y vuelve a la pantalla anterior', async () => {
    const router = renderWithRouter(<AppHeader showBack />, '/reservar', ['/', '/reservar']);
    await userEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('BottomNav', () => {
  it('muestra las 4 secciones del cliente y marca la actual', () => {
    renderWithRouter(<BottomNav userRole="client" />, '/citas');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    expect(nav).toHaveTextContent(/Inicio.*Reservar.*Mis Citas.*Perfil/);
    expect(screen.getByRole('link', { name: 'Mis Citas' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Inicio' })).not.toHaveAttribute('aria-current');
  });

  it('el barbero ve Agenda, Caja y Perfil (sin Mi Sillón)', () => {
    renderWithRouter(<BottomNav userRole="barber" />, '/barbero/agenda');
    expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Agenda',
      'Caja',
      'Perfil',
    ]);
    expect(screen.queryByText('Mi Sillón')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'page');
  });
});
