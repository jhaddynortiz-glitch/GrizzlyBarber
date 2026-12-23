import { FirebaseError } from 'firebase/app';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const service = vi.hoisted(() => ({
  signInWithEmail: vi.fn(() => Promise.resolve()),
  signInWithGoogle: vi.fn(() => Promise.resolve(true)),
  sendPasswordReset: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/services/authService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/authService')>()),
  ...service,
}));
vi.mock('@/config/firebase', () => ({ auth: {} }));

const { default: LoginPage } = await import('./LoginPage');

function renderLogin(path = '/login') {
  const router = createMemoryRouter([{ path: '/login', element: <LoginPage /> }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
}

const email = () => screen.getByLabelText('Correo electrónico');
const password = () => screen.getByLabelText('Contraseña');
const submit = () => screen.getByRole('button', { name: /Ingresar a mi Cuenta/ });

beforeEach(() => vi.clearAllMocks());

describe('LoginPage', () => {
  it('muestra los elementos del diseño', () => {
    renderLogin();
    expect(screen.getByRole('heading', { name: 'Iniciar Sesión' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Recordarme en este equipo' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Regístrate aquí' })).toHaveAttribute(
      'href',
      '/registro',
    );
    expect(screen.getByRole('link', { name: 'Términos de Servicio' })).toHaveAttribute(
      'href',
      '/terminos',
    );
    expect(screen.getByRole('link', { name: 'Política de Privacidad' })).toHaveAttribute(
      'href',
      '/privacidad',
    );
  });

  it('valida los campos sin contactar a Firebase', async () => {
    renderLogin();
    await userEvent.type(email(), 'carlos@');
    await userEvent.click(submit());
    expect(email()).toHaveAccessibleDescription('Ingresa un correo válido.');
    expect(password()).toHaveAccessibleDescription('Ingresa tu contraseña.');
    expect(service.signInWithEmail).not.toHaveBeenCalled();
  });

  it('inicia sesión con correo, contraseña y "Recordarme"', async () => {
    renderLogin();
    await userEvent.type(email(), 'carlos@ejemplo.com');
    await userEvent.type(password(), 'secreta123');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Recordarme en este equipo' }));
    await userEvent.click(submit());
    expect(service.signInWithEmail).toHaveBeenCalledWith('carlos@ejemplo.com', 'secreta123', false);
  });

  it('muestra el error de credenciales sin revelar cuál falló', async () => {
    service.signInWithEmail.mockRejectedValueOnce(
      new FirebaseError('auth/invalid-credential', 'x'),
    );
    renderLogin();
    await userEvent.type(email(), 'carlos@ejemplo.com');
    await userEvent.type(password(), 'mala');
    await userEvent.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
  });

  it('"¿Olvidaste tu clave?" lleva a /recuperar con el correo escrito', async () => {
    const router = createMemoryRouter(
      [
        { path: '/login', element: <LoginPage /> },
        { path: '/recuperar', element: <p>recuperar</p> },
      ],
      { initialEntries: ['/login'] },
    );
    render(<RouterProvider router={router} />);
    await userEvent.type(email(), ' carlos@ejemplo.com ');
    await userEvent.click(screen.getByRole('link', { name: '¿Olvidaste tu clave?' }));
    expect(await screen.findByText('recuperar')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/recuperar');
    expect(router.state.location.search).toBe('');
    expect(router.state.location.state).toEqual({ email: 'carlos@ejemplo.com' });
    expect(service.sendPasswordReset).not.toHaveBeenCalled();
  });

  it('ingresa con Google y no muestra error si se cierra la ventana', async () => {
    service.signInWithGoogle.mockResolvedValueOnce(false);
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Continuar con Google' }));
    expect(service.signInWithGoogle).toHaveBeenCalledWith(true);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar con Google' })).toBeEnabled();
  });

  it('conserva el destino al ir a registrarse', () => {
    renderLogin('/login?redirect=%2Fcitas');
    expect(screen.getByRole('link', { name: 'Regístrate aquí' })).toHaveAttribute(
      'href',
      '/registro?redirect=%2Fcitas',
    );
  });
});

describe('login antes de pagar (D4)', () => {
  it('avisa que debe iniciar sesión para confirmar la reserva si viene del pago', () => {
    renderLogin('/login?redirect=%2Freservar%2Fpago');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Inicia sesión para confirmar tu reserva. Guardamos tu horario elegido.',
    );
    expect(screen.getByRole('link', { name: 'Regístrate aquí' })).toHaveAttribute(
      'href',
      '/registro?redirect=%2Freservar%2Fpago',
    );
  });

  it('no muestra el aviso con otro destino', () => {
    renderLogin('/login?redirect=%2Fcitas');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
