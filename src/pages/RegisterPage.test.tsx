import { FirebaseError } from 'firebase/app';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LegalLayout } from '@/app/layouts';
import { useRegisterDraft } from '@/store/registerDraft';
import { useSession } from '@/store/session';

const auth = vi.hoisted(() => ({
  registerWithEmail: vi.fn(() => Promise.resolve('nuevo-uid')),
  signInWithGoogle: vi.fn(() => Promise.resolve(true)),
  currentUser: vi.fn<
    () => { uid: string; displayName: string | null; email: string | null } | null
  >(() => null),
}));
const profiles = vi.hoisted(() => ({
  createProfile: vi.fn(() => Promise.resolve()),
  getProfile: vi.fn(() => Promise.resolve(null as null | { phone: string })),
}));
vi.mock('@/services/authService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/authService')>()),
  ...auth,
}));
vi.mock('@/services/userProfileService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/userProfileService')>()),
  ...profiles,
}));
vi.mock('@/config/firebase', () => ({ auth: {} }));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));

const { default: RegisterPage } = await import('./RegisterPage');
const { default: TermsPage } = await import('./TermsPage');
const { default: PrivacyPage } = await import('./PrivacyPage');

function renderPage(path = '/registro') {
  const router = createMemoryRouter(
    [
      { path: '/registro', element: <RegisterPage /> },
      {
        element: <LegalLayout />,
        children: [
          { path: '/terminos', element: <TermsPage /> },
          { path: '/privacidad', element: <PrivacyPage /> },
        ],
      },
    ],
    {
      initialEntries: [path],
    },
  );
  render(<RouterProvider router={router} />);
  return router;
}

async function fillForm() {
  await userEvent.type(screen.getByLabelText(/Nombre completo/), 'Carlos Montenegro');
  await userEvent.type(screen.getByLabelText(/Número de celular/), '71234567');
  await userEvent.type(screen.getByLabelText(/Correo electrónico/), 'carlos@ejemplo.com');
  await userEvent.type(screen.getByLabelText(/^Contraseña/), 'secreta123');
  await userEvent.click(screen.getByRole('checkbox'));
}

const submit = () => screen.getByRole('button', { name: /Crear mi cuenta/i });

beforeEach(() => {
  vi.clearAllMocks();
  useRegisterDraft.getState().reset();
  useSession.setState({
    holdRedirect: false,
    status: 'signed-in',
    role: 'client',
    user: { uid: 'nuevo-uid', displayName: null, email: 'carlos@ejemplo.com' },
  });
});

describe('RegisterPage', () => {
  it('muestra los elementos del diseño', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Crear Cuenta' })).toBeInTheDocument();
    expect(screen.getByText('Grizzly Barber • Atelier')).toBeInTheDocument();
    expect(screen.getByText('BO +591')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Iniciar Sesión' })).toHaveAttribute('href', '/login');
    // Términos y privacidad navegan dentro de la SPA (sin abrir nueva pestaña).
    const terms = screen.getByRole('link', { name: 'Términos de Servicio' });
    expect(terms).toHaveAttribute('href', '/terminos');
    expect(terms).not.toHaveAttribute('target');
    const privacy = screen.getByRole('link', { name: 'Política de Privacidad' });
    expect(privacy).toHaveAttribute('href', '/privacidad');
    expect(privacy).not.toHaveAttribute('target');
  });

  it('conserva los datos del formulario al abrir Términos y volver con "Entendido, volver"', async () => {
    const router = renderPage('/registro');
    await userEvent.type(screen.getByLabelText(/Nombre completo/), 'Carlos Montenegro');
    await userEvent.type(screen.getByLabelText(/Número de celular/), '71234567');
    await userEvent.type(screen.getByLabelText(/Correo electrónico/), 'carlos@ejemplo.com');

    await userEvent.click(screen.getByRole('link', { name: 'Términos de Servicio' }));
    expect(router.state.location.pathname).toBe('/terminos');

    await userEvent.click(screen.getByRole('button', { name: 'Entendido, volver' }));
    expect(router.state.location.pathname).toBe('/registro');
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Carlos Montenegro');
    expect(screen.getByLabelText(/Número de celular/)).toHaveValue('71234567');
    expect(screen.getByLabelText(/Correo electrónico/)).toHaveValue('carlos@ejemplo.com');
  });

  it('valida todos los campos y no crea la cuenta', async () => {
    renderPage();
    await userEvent.type(screen.getByLabelText(/Número de celular/), '12345678');
    await userEvent.click(submit());
    expect(screen.getByLabelText(/Nombre completo/)).toHaveAccessibleDescription(
      'Ingresa tu nombre completo.',
    );
    expect(screen.getByLabelText(/Número de celular/)).toHaveAccessibleDescription(
      'Celular de 8 dígitos que empiece con 5, 6 o 7.',
    );
    expect(screen.getByRole('checkbox')).toHaveAccessibleDescription(
      'Debes aceptar los términos para continuar.',
    );
    expect(auth.registerWithEmail).not.toHaveBeenCalled();
  });

  it('el celular solo admite 8 dígitos', async () => {
    renderPage();
    const phone = screen.getByLabelText(/Número de celular/);
    await userEvent.type(phone, '7a1-234 56789');
    expect(phone).toHaveValue('71234567');
  });

  it('acepta un celular de otro país y lo guarda en E.164', async () => {
    renderPage();
    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /País: Bolivia/ }));
    await userEvent.type(screen.getByLabelText('Buscar país'), 'españa');
    await userEvent.click(screen.getByRole('button', { name: /España/ }));
    const phone = screen.getByLabelText(/Número de celular/);
    await userEvent.clear(phone);
    await userEvent.type(phone, '0123');
    await userEvent.click(submit());
    expect(phone).toHaveAccessibleDescription('Número no válido para España.');
    expect(profiles.createProfile).not.toHaveBeenCalled();

    await userEvent.clear(phone);
    await userEvent.type(phone, '612345678');
    await userEvent.click(submit());
    expect(profiles.createProfile).toHaveBeenCalledWith(
      'nuevo-uid',
      expect.objectContaining({ phone: '+34612345678' }),
    );
  });

  it('crea la cuenta y el perfil, y libera la redirección al terminar', async () => {
    renderPage();
    await fillForm();
    await userEvent.click(submit());
    expect(auth.registerWithEmail).toHaveBeenCalledWith(
      'Carlos Montenegro',
      'carlos@ejemplo.com',
      'secreta123',
    );
    expect(profiles.createProfile).toHaveBeenCalledWith('nuevo-uid', {
      displayName: 'Carlos Montenegro',
      email: 'carlos@ejemplo.com',
      phone: '+59171234567',
      authProvider: 'password',
    });
    expect(useSession.getState().holdRedirect).toBe(false);
    expect(useSession.getState().user?.displayName).toBe('Carlos Montenegro');
  });

  it('si el correo ya existe ofrece iniciar sesión', async () => {
    auth.registerWithEmail.mockRejectedValueOnce(
      new FirebaseError('auth/email-already-in-use', 'x'),
    );
    renderPage('/registro?redirect=%2Fcitas');
    await fillForm();
    await userEvent.click(submit());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Ya existe una cuenta con este correo.');
    expect(screen.getAllByRole('link', { name: /Iniciar sesión/i })[0]).toHaveAttribute(
      'href',
      '/login?redirect=%2Fcitas',
    );
  });

  it('si falla el perfil reintenta sin crear otra cuenta', async () => {
    profiles.createProfile.mockRejectedValueOnce(new FirebaseError('permission-denied', 'x'));
    renderPage();
    await fillForm();
    await userEvent.click(submit());
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos guardar tu perfil.');
    expect(useSession.getState().holdRedirect).toBe(true);

    await userEvent.click(submit());
    expect(auth.registerWithEmail).toHaveBeenCalledOnce();
    expect(profiles.createProfile).toHaveBeenCalledTimes(2);
    expect(useSession.getState().holdRedirect).toBe(false);
  });

  it('con Google sin celular pide completar el perfil en la misma pantalla', async () => {
    auth.currentUser.mockReturnValue({
      uid: 'g1',
      displayName: 'Juan Andrés',
      email: 'juan@gmail.com',
    });
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Registrarse con Google' }));
    expect(await screen.findByRole('heading', { name: 'Completa tu perfil' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Juan Andrés');
    expect(useSession.getState().holdRedirect).toBe(true);

    await userEvent.type(screen.getByLabelText(/Número de celular/), '61234567');
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: /Guardar y continuar/i }));
    expect(profiles.createProfile).toHaveBeenCalledWith('g1', {
      displayName: 'Juan Andrés',
      email: 'juan@gmail.com',
      phone: '+59161234567',
      authProvider: 'google',
    });
    expect(useSession.getState().holdRedirect).toBe(false);
  });

  it('con Google y perfil completo continúa directamente', async () => {
    auth.currentUser.mockReturnValue({ uid: 'g2', displayName: 'Ana', email: 'ana@gmail.com' });
    profiles.getProfile.mockResolvedValueOnce({ phone: '+59171234567' });
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'Registrarse con Google' }));
    await vi.waitFor(() => expect(useSession.getState().holdRedirect).toBe(false));
    expect(screen.queryByRole('heading', { name: 'Completa tu perfil' })).not.toBeInTheDocument();
  });
});

describe('login antes de pagar (D4)', () => {
  it('avisa que debe crear su cuenta para confirmar la reserva si viene del pago', () => {
    renderPage('/registro?redirect=%2Freservar%2Fpago');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Crea tu cuenta para confirmar tu reserva. Guardamos tu horario elegido.',
    );
  });

  it('no muestra el aviso sin destino de pago', () => {
    renderPage();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
