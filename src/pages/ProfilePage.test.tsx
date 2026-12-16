import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';
import type { UserProfile } from '@/types';

const api = vi.hoisted(() => ({
  getProfile: vi.fn(),
  ensureMemberCode: vi.fn(),
  setReminder: vi.fn(() => Promise.resolve()),
  watchAvailableRewards: vi.fn(),
  updateContact: vi.fn(() => Promise.resolve()),
  saveHaircutProfile: vi.fn(() => Promise.resolve()),
  updateDisplayName: vi.fn(() => Promise.resolve()),
  signOutUser: vi.fn(() => Promise.resolve()),
  createProfile: vi.fn(() => Promise.resolve()),
  currentUser: vi.fn(() => ({
    uid: 'u1',
    displayName: 'Juan Google',
    email: 'juan@gmail.com',
    provider: 'google.com',
  })),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/userProfileService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/userProfileService')>()),
  getProfile: api.getProfile,
  ensureMemberCode: api.ensureMemberCode,
  setReminder: api.setReminder,
  watchAvailableRewards: api.watchAvailableRewards,
  updateContact: api.updateContact,
  saveHaircutProfile: api.saveHaircutProfile,
  createProfile: api.createProfile,
}));
vi.mock('@/services/authService', () => ({
  updateDisplayName: api.updateDisplayName,
  signOutUser: api.signOutUser,
  currentUser: api.currentUser,
}));

const { default: ProfilePage } = await import('./ProfilePage');

const profile = (over: Partial<UserProfile> = {}): UserProfile => ({
  id: 'u1',
  displayName: 'Juan Pérez',
  email: 'juan@grizzly.test',
  phone: '+59171234567',
  authProvider: 'password',
  termsAcceptedAt: null,
  createdAt: new Date(2026, 10, 20),
  loyalty: { stamps: 3, totalCompletedCuts: 3 },
  memberCode: '#GZ-AB12',
  haircutProfile: { style: 'Fade medio' },
  reminders: { push2h: false },
  ...over,
});

function renderProfile() {
  const router = createMemoryRouter([{ path: '/perfil', element: <ProfilePage /> }], {
    initialEntries: ['/perfil'],
  });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  useSession.setState({
    status: 'signed-in',
    user: { uid: 'u1', displayName: 'Juan Pérez', email: null },
    role: 'client',
  });
  api.getProfile.mockResolvedValue(profile());
  api.watchAvailableRewards.mockImplementation((_uid: string, onChange: (n: number) => void) => {
    onChange(1);
    return () => undefined;
  });
});

describe('Perfil del cliente', () => {
  it('muestra datos, código, miembro desde, sellos, servicios gratis y ficha', async () => {
    renderProfile();
    expect(await screen.findByRole('heading', { name: 'Juan Pérez' })).toBeInTheDocument();
    expect(screen.getByText('#GZ-AB12')).toBeInTheDocument();
    expect(screen.getByText('Miembro desde 2026')).toBeInTheDocument();
    expect(
      screen.getByText('3 de 5 cortes · te faltan 2 para tu servicio gratis'),
    ).toBeInTheDocument();
    expect(screen.getByText('Tienes 1 servicio gratis disponible')).toBeInTheDocument();
    expect(screen.getByText('juan@grizzly.test')).toBeInTheDocument();
    expect(screen.getByText('Fade medio')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cerrar sesión/ })).toBeInTheDocument();
    expect(api.ensureMemberCode).not.toHaveBeenCalled();
  });

  it('sin código lo pide al servidor', async () => {
    api.getProfile.mockResolvedValue(profile({ memberCode: null }));
    api.ensureMemberCode.mockResolvedValue('#GZ-ZZ99');
    renderProfile();
    expect(await screen.findByText('#GZ-ZZ99')).toBeInTheDocument();
  });

  it('edita nombre y celular con validación', async () => {
    renderProfile();
    await userEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Mis datos' });
    const phone = within(sheet).getByLabelText(/celular/i);
    await userEvent.clear(phone);
    await userEvent.type(phone, '1234');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar cambios' }));
    expect(within(sheet).getByText(/8 dígitos/)).toBeInTheDocument();
    expect(api.updateContact).not.toHaveBeenCalled();
    await userEvent.clear(phone);
    await userEvent.type(phone, '61234567');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar cambios' }));
    expect(api.updateContact).toHaveBeenCalledWith('u1', 'Juan Pérez', '+59161234567');
    expect(await screen.findByRole('status')).toHaveTextContent('Tus datos se guardaron.');
  });

  it('actualiza la fórmula de corte', async () => {
    renderProfile();
    await userEvent.click(
      await screen.findByRole('button', { name: /Actualizar mi fórmula de corte/ }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Mi fórmula de corte' });
    await userEvent.type(within(sheet).getByLabelText(/Acabado/), 'Mate');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar ficha' }));
    expect(api.saveHaircutProfile).toHaveBeenCalledWith('u1', {
      style: 'Fade medio',
      finish: 'Mate',
    });
  });

  it('cuenta sin perfil (Google desde el login): pide completarlo', async () => {
    api.getProfile.mockResolvedValueOnce(null);
    renderProfile();
    expect(await screen.findByRole('heading', { name: 'Completa tu perfil' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nombre completo/)).toHaveValue('Juan Google');
    await userEvent.type(screen.getByLabelText(/celular/i), '71234567');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar mi perfil' }));
    expect(screen.getByText(/aceptar los términos/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar mi perfil' }));
    expect(api.createProfile).toHaveBeenCalledWith('u1', {
      displayName: 'Juan Google',
      email: 'juan@gmail.com',
      phone: '+59171234567',
      authProvider: 'google',
    });
    expect(await screen.findByRole('heading', { name: 'Juan Pérez' })).toBeInTheDocument();
  });

  it('activa el recordatorio', async () => {
    renderProfile();
    await userEvent.click(await screen.findByRole('switch', { name: /Recordarme 2 h antes/ }));
    expect(api.setReminder).toHaveBeenCalledWith('u1', true);
  });
});
