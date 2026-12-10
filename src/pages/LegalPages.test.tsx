import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LegalLayout } from '@/app/layouts';
import { PRIVACY, TERMS } from '@/content/legal';

vi.mock('@/config/firestore', () => ({ db: {} }));
const { default: TermsPage } = await import('./TermsPage');
const { default: PrivacyPage } = await import('./PrivacyPage');

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>Inicio</h1> },
      {
        element: <LegalLayout />,
        children: [
          { path: '/terminos', element: <TermsPage /> },
          { path: '/privacidad', element: <PrivacyPage /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

describe('Términos y privacidad (terminos-y-privacidad)', () => {
  it('términos: título, fecha, índice y todas las secciones', () => {
    renderAt('/terminos');
    expect(screen.getByRole('heading', { level: 1, name: 'Términos y Condiciones' })).toBeVisible();
    expect(screen.getByText('Última actualización: 4 de diciembre de 2026')).toBeInTheDocument();
    const index = screen.getByRole('navigation', { name: 'Contenido' });
    expect(within(index).getAllByRole('link')).toHaveLength(TERMS.sections.length);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(TERMS.sections.length);
    expect(screen.getByText(/Con más de 2 horas de anticipación/)).toBeInTheDocument();
  });

  it('privacidad y enlace entre documentos', async () => {
    const router = renderAt('/privacidad');
    expect(screen.getByRole('heading', { level: 1, name: 'Política de Privacidad' })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(PRIVACY.sections.length);
    await userEvent.click(screen.getByRole('link', { name: 'Términos y Condiciones' }));
    expect(router.state.location.pathname).toBe('/terminos');
  });

  it('"Volver" sin historial lleva al Inicio', async () => {
    const router = renderAt('/terminos');
    await userEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(router.state.location.pathname).toBe('/');
  });

  it('el texto visible no tiene marcas de pendiente', () => {
    const text = JSON.stringify([TERMS, PRIVACY]);
    expect(text).not.toContain('✏️');
  });
});
