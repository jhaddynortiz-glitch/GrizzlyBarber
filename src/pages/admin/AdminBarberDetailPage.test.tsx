import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminBarber } from '@/services/adminBarbersService';
import type { Appointment, Barber, ServiceItem } from '@/types';

const TODAY = '2026-12-17';
const FIXED_NOW = new Date('2026-12-17T15:00:00-04:00');

const adminApi = vi.hoisted(() => ({
  listAdminBarbers: vi.fn(),
}));
const agendaApi = vi.hoisted(() => ({
  watchBarberAppointments: vi.fn(),
  completeAppointment: vi.fn(),
  markNoShow: vi.fn(),
  getClientFile: vi.fn(),
  reviewPayment: vi.fn(),
  cancelByBarber: vi.fn(),
}));
const availApi = vi.hoisted(() => ({
  watchTakenSlots: vi.fn(),
}));
const profileApi = vi.hoisted(() => ({
  watchBarber: vi.fn(),
  setAdminDayInactive: vi.fn(),
  blockHour: vi.fn(),
  unblockHour: vi.fn(),
  setExtraDay: vi.fn(),
  saveWeeklySchedule: vi.fn(() => Promise.resolve()),
  saveOffering: vi.fn(),
  createService: vi.fn(),
}));
const catalogApi = vi.hoisted(() => ({
  listServices: vi.fn(),
}));
const rulesApi = vi.hoisted(() => ({
  listBlockRules: vi.fn(),
  saveBlockRule: vi.fn(),
  deleteBlockRule: vi.fn(),
}));

vi.mock('@/services/adminBarbersService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...adminApi,
}));
vi.mock('@/services/agendaService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...agendaApi,
}));
vi.mock('@/services/availabilityService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...availApi,
}));
vi.mock('@/services/barberProfileService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...profileApi,
}));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...catalogApi,
}));
vi.mock('@/services/blockRules', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...rulesApi,
}));
vi.mock('@/components/cash/BarberCashView', () => ({
  BarberCashView: ({ barberId }: { barberId: string }) => <p>Caja de {barberId}</p>,
}));
vi.mock('@/hooks/useNow', () => ({
  useNow: () => FIXED_NOW,
}));

const { default: AdminBarberDetailPage } = await import('./AdminBarberDetailPage');

const adminBarber: AdminBarber = {
  id: 'luis',
  name: 'Luis',
  chairNumber: 1,
  email: 'luis@grizzly.bo',
  status: 'active',
  rating: 4.9,
  ratingCount: 12,
  monthCuts: 10,
  monthIncome: 500,
};

const barberDoc: Barber = {
  id: 'luis',
  userId: 'u-luis',
  name: 'Luis',
  rank: 'Senior',
  bio: 'Barbero especialista',
  specialties: ['Corte'],
  shift: 'morning',
  hours: { start: 14, end: 20 },
  chairNumber: 1,
  rating: 4.9,
  ratingCount: 12,
  cutsCount: 50,
  active: true,
  workDays: [1, 2, 3, 4, 5, 6],
  schedule: { '4': { start: 14, end: 20 } },
  blockedDates: [],
  offerings: {
    corte: { price: 50, durationMinutes: 60, active: true },
  },
};

const services: ServiceItem[] = [
  {
    id: 'corte',
    name: 'Corte clásico',
    description: 'Corte con tijera y máquina',
    category: 'hair',
    basePrice: 50,
    baseDuration: 60,
    featured: true,
    order: 1,
    active: true,
  },
  {
    id: 'barba',
    name: 'Ritual Beard',
    description: 'Perfilado y toalla caliente',
    category: 'beard',
    basePrice: 30,
    baseDuration: 30,
    featured: false,
    order: 2,
    active: true,
  },
];

const appointment: Appointment = {
  id: 'appt-1',
  code: '#GB-10001',
  clientId: 'client-1',
  clientName: 'Carlos Méndez',
  clientPhone: '70000001',
  barberId: 'luis',
  barberName: 'Luis',
  serviceId: 'corte',
  serviceName: 'Corte clásico',
  price: 50,
  durationMinutes: 60,
  depositAmount: 20,
  depositStatus: 'paid',
  date: TODAY,
  startTime: '15:00',
  status: 'confirmed',
  paymentDeadline: null,
  payment: null,
  createdAt: FIXED_NOW,
  updatedAt: FIXED_NOW,
};

function renderPage() {
  const router = createMemoryRouter(
    [{ path: '/admin/barberos/:barberId', element: <AdminBarberDetailPage /> }],
    { initialEntries: ['/admin/barberos/luis'] },
  );
  return render(<RouterProvider router={router} />);
}

describe('AdminBarberDetailPage · Agenda y Servicios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    adminApi.listAdminBarbers.mockResolvedValue([adminBarber]);
    profileApi.watchBarber.mockImplementation((_id: string, onData: (b: Barber | null) => void) => {
      onData(barberDoc);
      return () => {};
    });
    agendaApi.watchBarberAppointments.mockImplementation(
      (_id: string, _days: string[], onData: (list: Appointment[]) => void) => {
        onData([appointment]);
        return () => {};
      },
    );
    availApi.watchTakenSlots.mockImplementation(
      (_id: string, _day: string, onData: (list: unknown[]) => void) => {
        onData([
          {
            barberId: 'luis',
            date: TODAY,
            startTime: '15:00',
            status: 'booked',
            heldUntil: null,
            appointmentId: 'appt-1',
          },
          {
            barberId: 'luis',
            date: TODAY,
            startTime: '16:00',
            status: 'blocked',
            heldUntil: null,
            appointmentId: '',
          },
        ]);
        return () => {};
      },
    );
    catalogApi.listServices.mockResolvedValue(services);
    rulesApi.listBlockRules.mockResolvedValue([]);
    agendaApi.getClientFile.mockResolvedValue({
      name: 'Carlos Méndez',
      phone: '+59170000001',
      memberCode: 'GB-101',
      haircutProfile: { style: 'Fade' },
      clientNote: null,
    });
    agendaApi.completeAppointment.mockResolvedValue({ status: 'completed' });
    profileApi.setAdminDayInactive.mockResolvedValue({
      barberId: 'luis',
      date: TODAY,
      inactive: true,
    });
    profileApi.blockHour.mockResolvedValue(undefined);
    profileApi.unblockHour.mockResolvedValue(undefined);
    profileApi.saveOffering.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('en Agenda permite filtrar, abrir ficha con asAdmin y cobrar en efectivo', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('tab', { name: 'Agenda' }));

    expect(await screen.findByText('Carlos Méndez')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Todos \(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pendientes \(1\)/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Finalizados \(0\)/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Finalizados \(0\)/ }));
    expect(screen.getByText('No hay citas en este filtro para este día.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Todos \(1\)/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Ver ficha' }));
    expect(agendaApi.getClientFile).toHaveBeenCalledWith('appt-1', true);
    const dialog = await screen.findByRole('dialog', { name: 'Ficha del cliente' });
    expect(await within(dialog).findByText('Fade')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Finalizar y cobrar' }));
    const chargeDialog = await screen.findByRole('dialog', { name: 'Cobro de turno' });
    await userEvent.click(within(chargeDialog).getByRole('radio', { name: 'Pagar en caja' }));
    await userEvent.click(within(chargeDialog).getByRole('button', { name: 'Confirmar cobro' }));
    expect(agendaApi.completeAppointment).toHaveBeenCalledWith('appt-1', 'caja', true);
  });

  it('en Servicios permite marcar día inactivo, bloquear/desbloquear hora y activar servicios', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('tab', { name: 'Servicios' }));

    expect(await screen.findByText('Corte clásico')).toBeInTheDocument();

    // Marcar día inactivo con confirmación
    await userEvent.click(screen.getByRole('switch', { name: 'Trabajar este día' }));
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar igual' }));
    expect(profileApi.setAdminDayInactive).toHaveBeenCalledWith('luis', TODAY, true);

    // Bloquear una hora libre (17:00) y desbloquear una bloqueada (16:00)
    await userEvent.click(screen.getByRole('button', { name: /17:00/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Bloquear 17:00 solo este día' }));
    expect(profileApi.blockHour).toHaveBeenCalledWith('luis', TODAY, '17:00', true);

    await userEvent.click(screen.getByRole('button', { name: /16:00/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Desbloquear 16:00' }));
    expect(profileApi.unblockHour).toHaveBeenCalledWith('luis', TODAY, '16:00', true);

    // Al seleccionar hora con cita (15:00) muestra aviso y no permite bloquear
    await userEvent.click(screen.getByRole('button', { name: /15:00/ }));
    expect(
      screen.getByText('Ese horario ya tiene una cita activa; no se puede bloquear.'),
    ).toBeInTheDocument();

    // Desactivar servicio desde el botón de estado
    await userEvent.click(screen.getByRole('button', { name: 'Pausar Corte clásico' }));
    expect(profileApi.saveOffering).toHaveBeenCalledWith({
      serviceId: 'corte',
      price: 50,
      durationMinutes: 60,
      active: false,
      barberId: 'luis',
    });

    // Abrir Mi horario semanal como admin
    await userEvent.click(screen.getByRole('button', { name: 'Mi horario semanal' }));
    const sheet = await screen.findByRole('dialog', { name: 'Mi horario semanal' });
    await userEvent.click(within(sheet).getByRole('switch', { name: 'Lunes' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar horario semanal' }));
    expect(profileApi.saveWeeklySchedule).toHaveBeenCalledWith(
      expect.objectContaining({ '1': { start: 10, end: 20 } }),
      'luis',
    );
  });
});
