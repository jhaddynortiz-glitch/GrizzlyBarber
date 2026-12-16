import { FirebaseError } from 'firebase/app';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  sendPasswordReset: vi.fn<(email: string) => Promise<void>>(() => Promise.resolve()),
}));
vi.mock('@/services/authService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/authService')>()),
  ...service,
}));
vi.mock('@/config/firebase', () => ({ auth: {} }));

const { default: ForgotPasswordPage } = await import('./ForgotPasswordPage');

function renderPage(state?: unknown) {
  const router = createMemoryRouter(
    [
      { path: '/recuperar', element: <ForgotPasswordPage /> },
      { path: '/login', element: <p>pantalla de login</p> },
    ],
    { initialEntries: [{ pathname: '/recuperar', state }] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const email = () => screen.getByLabelText('Correo electrónico');
const submit = () => screen.getByRole('button', { name: /Enviar enlace/ });
const fbError = (code: string) => new FirebaseError(code, code);

beforeEach(() => vi.clearAllMocks());

describe('ForgotPasswordPage', () => {
  it('muestra el título y precarga el correo que venía del login', () => {
    renderPage({ email: 'carlos@ejemplo.com' });
    expect(screen.getByRole('heading', { name: 'Recuperar contraseña' })).toBeInTheDocument();
    expect(email()).toHaveValue('carlos@ejemplo.com');
  });

  it('sin estado empieza con el correo vacío', () => {
    renderPage();
    expect(email()).toHaveValue('');
  });

  it.each(['', 'carlos', 'carlos@ejemplo'])(
    'con correo inválido "%s" avisa y no llama a Firebase',
    async (value) => {
      renderPage();
      if (value) await userEvent.type(email(), value);
      await userEvent.click(submit());
      expect(email()).toHaveAccessibleDescription('Ingresa un correo válido.');
      expect(service.sendPasswordReset).not.toHaveBeenCalled();
    },
  );

  it('envía el correo limpio y muestra el mensaje neutro con el aviso de Google', async () => {
    renderPage();
    await userEvent.type(email(), '  carlos@ejemplo.com ');
    await userEvent.click(submit());
    expect(service.sendPasswordReset).toHaveBeenCalledWith('carlos@ejemplo.com');
    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent(
      'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.',
    );
    expect(status).toHaveTextContent(
      'Si te registraste con Google, entra con Continuar con Google.',
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['auth/too-many-requests', 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.'],
    ['auth/network-request-failed', 'No hay conexión. Revisa tu internet e inténtalo de nuevo.'],
    ['auth/internal-error', 'No pudimos enviar el enlace. Inténtalo de nuevo.'],
  ])('%s muestra un error claro', async (code, message) => {
    service.sendPasswordReset.mockRejectedValueOnce(fbError(code));
    renderPage({ email: 'carlos@ejemplo.com' });
    await userEvent.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(submit()).toBeEnabled();
  });

  it('"Volver a iniciar sesión" lleva a /login', async () => {
    const router = renderPage();
    await userEvent.click(screen.getByRole('link', { name: 'Volver a iniciar sesión' }));
    expect(await screen.findByText('pantalla de login')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});
