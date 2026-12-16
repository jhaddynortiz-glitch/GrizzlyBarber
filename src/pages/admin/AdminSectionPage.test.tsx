import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';

const service = vi.hoisted(() => ({ signOutUser: vi.fn(() => Promise.resolve()) }));
vi.mock('@/services/authService', () => service);

const { AdminLayout } = await import('@/app/layouts');
const { default: AdminSectionPage } = await import('./AdminSectionPage');

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>Inicio público</h1> },
      {
        path: '/admin',
        element: <AdminLayout />,
        children: [
          { index: true, element: <AdminSectionPage /> },
          { path: ':section', element: <AdminSectionPage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  useSession.getState().signIn({ uid: 'a1', displayName: 'Dueño', email: null }, 'barber', true);
});

describe('Marco del panel de administración', () => {
  it('el header nombra la sección actual', () => {
    renderAt('/admin/reservas');
    expect(screen.getByText('Super Admin · Reservas')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Reservas' })).toBeInTheDocument();
    expect(screen.getByText('[admin] reservas-y-cancelaciones')).toBeInTheDocument();
  });

  it('en Usuarios muestra su sección y la tarjeta que la reemplaza', () => {
    renderAt('/admin/usuarios');
    expect(screen.getByText('Super Admin · Usuarios')).toBeInTheDocument();
    expect(screen.getByText('[admin] usuarios-clientes')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cerrar sesión' })).not.toBeInTheDocument();
  });

  it('desde Negocio vuelve al área de su rol base', () => {
    renderAt('/admin/negocio');
    expect(screen.getByRole('link', { name: 'Ir a mi agenda' })).toHaveAttribute(
      'href',
      '/barbero/agenda',
    );
  });

  it('desde Negocio cierra la sesión y vuelve al Inicio público', async () => {
    renderAt('/admin/negocio');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(service.signOutUser).toHaveBeenCalledOnce();
    expect(await screen.findByRole('heading', { name: 'Inicio público' })).toBeInTheDocument();
  });
});
