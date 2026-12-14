import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RELOAD_MARK } from './chunkReload';
import { RouteErrorPage } from './RouteErrorPage';

function renderFailing(error: Error) {
  const reload = vi.fn();
  const goHome = vi.fn();
  const router = createMemoryRouter(
    [
      {
        path: '/',
        errorElement: <RouteErrorPage reload={reload} goHome={goHome} />,
        loader: () => {
          throw error;
        },
        element: <p>Inicio</p>,
      },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  return { reload, goHome };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('RouteErrorPage', () => {
  it('error de carga de módulo: versión nueva con Recargar, que borra la marca', async () => {
    sessionStorage.setItem(RELOAD_MARK, '1');
    const { reload } = renderFailing(
      new TypeError('Failed to fetch dynamically imported module: /assets/HomePage-old.js'),
    );

    expect(
      await screen.findByRole('heading', { name: 'Hay una versión nueva de la app' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ir al inicio' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('otro error: "Algo salió mal" con Recargar e Ir al inicio', async () => {
    const { reload, goHome } = renderFailing(new Error('boom'));

    expect(await screen.findByRole('heading', { name: 'Algo salió mal' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ir al inicio' }));
    expect(goHome).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Recargar' }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('no muestra la pantalla por defecto de React Router', async () => {
    renderFailing(new Error('boom'));
    await screen.findByRole('alert');
    expect(screen.queryByText(/Unexpected Application Error/i)).not.toBeInTheDocument();
  });
});
