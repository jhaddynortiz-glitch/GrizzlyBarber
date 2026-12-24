import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({ signOutUser: vi.fn(() => Promise.resolve()) }));
vi.mock('@/services/authService', () => service);

const { SignOutButton } = await import('./SignOutButton');

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>Inicio</h1> },
      { path: '/perfil', element: <SignOutButton /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => vi.clearAllMocks());

describe('SignOutButton', () => {
  it('cierra la sesión (el servicio recarga la app en el Inicio) y queda ocupado', async () => {
    renderAt('/perfil');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(service.signOutUser).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeDisabled();
  });

  it('muestra un error si falla', async () => {
    service.signOutUser.mockRejectedValueOnce(new Error('red'));
    renderAt('/perfil');
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cerrar la sesión');
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeEnabled();
  });
});
