import { render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Appointment, Barber } from '@/types';

const api = vi.hoisted(() => ({
  watchAppointment: vi.fn(),
  getShop: vi.fn(),
  listServices: vi.fn(() => Promise.resolve([])),
  listBarbers: vi.fn(),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/bookingService', () => ({ watchAppointment: api.watchAppointment }));
vi.mock('@/services/shopService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/shopService')>()),
  getShop: api.getShop,
}));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listServices: api.listServices,
  listBarbers: api.listBarbers,
}));

const { default: ConfirmedPage } = await import('./ConfirmedPage');

const confirmed = (over: Partial<Appointment> = {}): Appointment =>
  ({
    id: 'cita-1',
    code: '#GB-7KQ2M',
    barberId: 'mateo',
    barberName: 'Mateo Silva',
    serviceName: 'Corte Completo',
    date: '2026-11-24',
    startTime: '16:00',
    durationMinutes: 45,
    price: 50,
    depositAmount: 10,
    status: 'confirmed',
    ...over,
  }) as Appointment;

function renderAt(path = '/reservar/confirmado?cita=cita-1') {
  const router = createMemoryRouter(
    [{ path: '/reservar/confirmado', element: <ConfirmedPage /> }],
    {
      initialEntries: [path],
    },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.clearAllMocks();
  useBooking.setState({ serviceId: 'fade', barberId: 'mateo', appointmentId: 'cita-1' });
  api.listBarbers.mockResolvedValue([{ id: 'mateo', chairNumber: 3 } as Barber]);
  api.getShop.mockResolvedValue({
    name: 'Grizzly Barber',
    address: 'Calle J. Gutiérrez Guerra, entre Av. Argentina y C. Francisco de Miranda',
    city: 'La Paz',
  });
  api.watchAppointment.mockImplementation(
    (_id: string, onChange: (a: Appointment | null) => void) => {
      queueMicrotask(() => onChange(confirmed()));
      return () => undefined;
    },
  );
});

describe('Pase de turno', () => {
  it('muestra código, barbero con sillón, fecha, horario, ubicación y desglose', async () => {
    renderAt();
    expect(await screen.findByText('#GB-7KQ2M')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '¡Turno confirmado!' })).toBeInTheDocument();
    expect(await screen.findByText(/Sillón 3/)).toBeInTheDocument();
    expect(screen.getByText('Martes, 24 de noviembre')).toBeInTheDocument();
    expect(screen.getByText(/16:00 - 16:45/)).toBeInTheDocument();
    expect(screen.getByText(/Calle J. Gutiérrez Guerra/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver mapa/ })).toHaveAttribute(
      'href',
      expect.stringContaining('google.com/maps/search'),
    );
    const pass = screen.getByRole('region', { name: 'Pase de turno' });
    expect(within(pass).getByText('Bs 50')).toBeInTheDocument();
    expect(within(pass).getByText('− Bs 10')).toBeInTheDocument();
    expect(within(pass).getByText('Bs 40')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mis Citas' })).toHaveAttribute('href', '/citas');
    expect(useBooking.getState()).toMatchObject({ serviceId: null, appointmentId: null });
  });

  it('cita no confirmada o inexistente: aviso con Mis Citas', async () => {
    api.watchAppointment.mockImplementation(
      (_id: string, onChange: (a: Appointment | null) => void) => {
        queueMicrotask(() => onChange(confirmed({ status: 'awaiting_payment' })));
        return () => undefined;
      },
    );
    renderAt();
    expect(await screen.findByText('No encontramos un turno confirmado')).toBeInTheDocument();
  });

  it('pago en verificación: aviso, resumen y Mis Citas', async () => {
    api.watchAppointment.mockImplementation(
      (_id: string, onChange: (a: Appointment | null) => void) => {
        queueMicrotask(() => onChange(confirmed({ status: 'payment_review', code: undefined })));
        return () => undefined;
      },
    );
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Pago en verificación' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Mateo Silva revisará tu depósito/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Mis Citas' })).toHaveAttribute('href', '/citas');
  });

  it('sin id de cita: aviso', () => {
    renderAt('/reservar/confirmado');
    expect(screen.getByText('No encontramos un turno confirmado')).toBeInTheDocument();
  });

  it('sin datos de la barbería oculta la ubicación', async () => {
    api.getShop.mockResolvedValue(null);
    renderAt();
    expect(await screen.findByText('#GB-7KQ2M')).toBeInTheDocument();
    expect(screen.queryByText('Ubicación')).not.toBeInTheDocument();
  });
});
