import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LegalLayout, RootShell } from '@/app/layouts';
import { PRIVACY, TERMS } from '@/content/legal';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { default: TermsPage } = await import('./TermsPage');
const { default: PrivacyPage } = await import('./PrivacyPage');

function renderAt(initialEntries: string[]) {
  const router = createMemoryRouter(
    [
      {
        element: <RootShell />,
        children: [
          { path: '/', element: <h1>Inicio</h1> },
          {
            path: '/registro',
            element: (
              <div>
                <h1>Crear Cuenta</h1>
                <Link to="/terminos" state={{ from: '/registro?redirect=%2Fcitas' }}>
                  Ir a términos
                </Link>
              </div>
            ),
          },
          {
            element: <LegalLayout />,
            children: [
              { path: '/terminos', element: <TermsPage /> },
              { path: '/privacidad', element: <PrivacyPage /> },
            ],
          },
        ],
      },
    ],
    { initialEntries },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('Términos y privacidad (terminos-y-privacidad)', () => {
  it('términos: título, fecha, índice, secciones y botón "Entendido, volver"', () => {
    renderAt(['/terminos']);
    expect(screen.getByRole('heading', { level: 1, name: 'Términos y Condiciones' })).toBeVisible();
    expect(screen.getByText('Última actualización: 14 de diciembre de 2026')).toBeInTheDocument();
    const index = screen.getByRole('navigation', { name: 'Contenido' });
    expect(within(index).getAllByRole('link')).toHaveLength(TERMS.sections.length);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(TERMS.sections.length);
    expect(screen.getByText(/Con más de 2 horas de anticipación/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entendido, volver' })).toBeVisible();
  });

  it('privacidad y enlace entre documentos', async () => {
    const router = renderAt(['/privacidad']);
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidad' })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(PRIVACY.sections.length);
    expect(screen.getByRole('button', { name: 'Entendido, volver' })).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Términos y Condiciones' }));
    expect(router.state.location.pathname).toBe('/terminos');
  });

  it('"Volver" y "Entendido, volver" sin historial llevan al Inicio', async () => {
    const router = renderAt(['/terminos']);
    await userEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('"Entendido, volver" sin historial lleva al Inicio', async () => {
    const router = renderAt(['/privacidad']);
    await userEvent.click(screen.getByRole('button', { name: 'Entendido, volver' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('desde Crear Cuenta, "Volver" y "Entendido, volver" regresan a /registro incluso tras alternar documentos', async () => {
    const router = renderAt(['/registro']);
    await userEvent.click(screen.getByRole('link', { name: 'Ir a términos' }));
    expect(router.state.location.pathname).toBe('/terminos');

    // Alternar a Política de Privacidad preservando el origen
    await userEvent.click(screen.getByRole('link', { name: 'Política de Privacidad' }));
    expect(router.state.location.pathname).toBe('/privacidad');

    // "Entendido, volver" regresa a /registro con sus query params
    await userEvent.click(screen.getByRole('button', { name: 'Entendido, volver' }));
    expect(router.state.location.pathname).toBe('/registro');
    expect(router.state.location.search).toBe('?redirect=%2Fcitas');

    // También desde el botón "Volver" del header
    await userEvent.click(screen.getByRole('link', { name: 'Ir a términos' }));
    await userEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(router.state.location.pathname).toBe('/registro');
  });

  it('muestra el loader estándar (SplashScreen) mientras carga una ruta diferida', async () => {
    let resolveLoader!: () => void;
    const router = createMemoryRouter(
      [
        {
          element: <RootShell />,
          children: [
            {
              path: '/registro',
              element: <Link to="/lento">Abrir lento</Link>,
            },
            {
              path: '/lento',
              loader: () =>
                new Promise<null>((resolve) => {
                  resolveLoader = () => resolve(null);
                }),
              element: <h1>Listo</h1>,
            },
          ],
        },
      ],
      { initialEntries: ['/registro'] },
    );
    render(<RouterProvider router={router} />);

    await userEvent.click(screen.getByRole('link', { name: 'Abrir lento' }));
    expect(screen.getByRole('status', { name: 'Cargando' })).toBeVisible();

    resolveLoader();
    expect(await screen.findByRole('heading', { name: 'Listo' })).toBeVisible();
    expect(screen.queryByRole('status', { name: 'Cargando' })).not.toBeInTheDocument();
  });

  it('el texto visible no tiene marcas de pendiente', () => {
    const text = JSON.stringify([TERMS, PRIVACY]);
    expect(text).not.toContain('✏️');
  });
});
