import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem, Slot } from '@/types';

const service: ServiceItem = {
  id: 'fade',
  name: 'Fade Signature',
  description: '',
  category: 'hair',
  basePrice: 50,
  baseDuration: 45,
  featured: false,
  order: 1,
  active: true,
};

const barber: Barber = {
  id: 'mateo',
  userId: null,
  name: 'Mateo Silva',
  rank: 'Master Barber',
  bio: '',
  specialties: [],
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  chairNumber: 1,
  rating: 0,
  ratingCount: 0,
  cutsCount: 0,
  active: true,
  offerings: { fade: { price: 70, durationMinutes: 45, active: true } },
};

const api = vi.hoisted(() => ({
  listServices: vi.fn(),
  listBarbers: vi.fn(),
  watchTakenSlots:
    vi.fn<
      (
        barberId: string,
        days: string[],
        onChange: (slots: Slot[]) => void,
        onError: (error: Error) => void,
      ) => () => void
    >(),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listServices: api.listServices,
  listBarbers: api.listBarbers,
}));
vi.mock('@/services/availabilityService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/availabilityService')>()),
  watchTakenSlots: api.watchTakenSlots,
}));

const { default: ScheduleStepPage } = await import('./ScheduleStepPage');

let emit: (slots: Slot[]) => void = () => undefined;

function renderStep() {
  const router = createMemoryRouter(
    [
      { path: '/reservar/servicio', element: <h1>Paso 1</h1> },
      { path: '/reservar/barbero', element: <h1>Paso 2</h1> },
      { path: '/reservar/horario', element: <ScheduleStepPage /> },
      { path: '/reservar/pago', element: <h1>Paso 4</h1> },
    ],
    { initialEntries: ['/reservar/horario'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const slot = (date: string, startTime: string): Slot => ({
  barberId: 'mateo',
  date,
  startTime,
  status: 'booked',
  heldUntil: null,
  appointmentId: 'x',
});

beforeEach(() => {
  // Lunes 23 nov 2026, 15:30 (solo se simula la fecha; los timers son reales).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 23, 15, 30));
  vi.clearAllMocks();
  sessionStorage.clear();
  useBooking.getState().reset();
  useBooking.setState({ serviceId: 'fade', barberId: 'mateo' });
  api.listServices.mockResolvedValue([service]);
  api.listBarbers.mockResolvedValue([barber]);
  api.watchTakenSlots.mockImplementation((_id, _days, onChange) => {
    emit = onChange;
    queueMicrotask(() => onChange([slot('2026-11-23', '17:00')]));
    return () => undefined;
  });
});

afterEach(() => vi.useRealTimers());

const continueButton = () => screen.getByRole('button', { name: /Continuar/ });

describe('Paso 3 · Selecciona día y hora', () => {
  it('muestra 5 días con cupos y deshabilita las horas de hoy que ya pasaron', async () => {
    renderStep();
    expect(await screen.findByRole('radio', { name: '16:00' })).toBeEnabled();
    expect(screen.getByText('Fade Signature · Mateo Silva')).toBeInTheDocument();
    expect(api.watchTakenSlots).toHaveBeenCalledWith(
      'mateo',
      ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'],
      expect.any(Function),
      expect.any(Function),
    );
    const days = screen.getByRole('list', { name: 'Día' }).querySelectorAll('button');
    expect(days).toHaveLength(5);
    // Hoy: 16–20 (5 bloques) menos 17:00 ocupado = 4 libres.
    expect(days[0]).toHaveTextContent('4 cupos');
    expect(days[0]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('radio', { name: '15:00 (ya pasó)' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /17:00/ })).toBeDisabled();
  });

  it('marca HOY, el estado de cada bloque y AHORA en el libre más cercano', async () => {
    renderStep();
    const now = await screen.findByRole('radio', { name: '16:00' });
    const days = screen.getByRole('list', { name: 'Día' }).querySelectorAll('button');
    expect(days[0]).toHaveTextContent('Hoy');
    expect(days[0]).toHaveAccessibleName(/^Hoy, /);
    expect(days[1]).not.toHaveTextContent('Hoy');
    expect(now).toHaveAccessibleDescription('Ahora');
    expect(now.closest('label')).toHaveTextContent('Disponible');
    expect(
      screen.getByRole('radio', { name: '17:00 (ocupado)' }).closest('label'),
    ).toHaveTextContent('Ocupado');
    await userEvent.click(screen.getByRole('button', { name: /24 de noviembre/ }));
    expect(screen.queryByText('Ahora')).not.toBeInTheDocument();
  });

  it('por defecto elige hoy y el horario libre más cercano', async () => {
    renderStep();
    expect(await screen.findByRole('radio', { name: '16:00' })).toBeChecked();
    expect(useBooking.getState()).toMatchObject({ date: '2026-11-23', startTime: '16:00' });
    expect(continueButton()).toBeEnabled();
  });

  it('si hoy no tiene horarios, hoy queda elegido sin horario', async () => {
    vi.setSystemTime(new Date(2026, 10, 22, 10, 0)); // domingo
    renderStep();
    const today = await screen.findByRole('button', { name: /domingo/ });
    expect(today).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('No quedan horarios para este día.')).toBeInTheDocument();
    expect(useBooking.getState().startTime).toBeNull();
    expect(continueButton()).toBeDisabled();
  });

  it('conserva una elección vigente de otro día (al volver del paso 4)', async () => {
    useBooking.setState({ date: '2026-11-25', startTime: '18:00' });
    renderStep();
    expect(await screen.findByRole('radio', { name: '18:00' })).toBeChecked();
    expect(screen.getByRole('button', { name: /25 de noviembre/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('"Reservar ahora" elige el bloque en curso de hoy y lleva al pago', async () => {
    const router = renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    // 15:30: el bloque de las 15:00 ya empezó: deshabilitado en la grilla, se toma con el botón.
    expect(screen.getByRole('radio', { name: '15:00 (ya pasó)' })).toBeDisabled();
    const now = screen.getByRole('region', { name: 'Reservar ahora' });
    expect(now).toHaveTextContent('bloque de las 15:00');
    await userEvent.click(within(now).getByRole('button', { name: /Reservar ahora/ }));
    expect(useBooking.getState()).toMatchObject({ date: '2026-11-23', startTime: '15:00' });
    expect(router.state.location.pathname).toBe('/reservar/pago');
  });

  it('sin "Reservar ahora" si el bloque en curso está ocupado', async () => {
    renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    act(() => emit([slot('2026-11-23', '15:00')]));
    expect(screen.queryByRole('region', { name: 'Reservar ahora' })).toBeNull();
  });

  it('elegir otro día y un bloque habilita Continuar y lleva al paso 4', async () => {
    const router = renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    await userEvent.click(screen.getByRole('button', { name: /24 de noviembre/ }));
    await userEvent.click(screen.getByText('14:00'));
    expect(useBooking.getState()).toMatchObject({ date: '2026-11-24', startTime: '14:00' });
    await userEvent.click(continueButton());
    expect(router.state.location.pathname).toBe('/reservar/pago');
  });

  it('si el bloque elegido se ocupa, se avisa y Continuar se deshabilita', async () => {
    useBooking.setState({ date: '2026-11-24', startTime: '15:00' });
    renderStep();
    expect(await screen.findByRole('radio', { name: '15:00' })).toBeChecked();
    expect(continueButton()).toBeEnabled();
    act(() => emit([slot('2026-11-24', '15:00')]));
    expect(screen.getByRole('status')).toHaveTextContent('ya no está disponible');
    expect(continueButton()).toBeDisabled();
  });

  it('el bloque retenido por la propia cita se ve libre', async () => {
    useBooking.setState({ date: '2026-11-24', startTime: '15:00', appointmentId: 'mia' });
    renderStep();
    await screen.findAllByRole('radio');
    const held = (appointmentId: string): Slot => ({
      ...slot('2026-11-24', '15:00'),
      status: 'held',
      heldUntil: new Date(2026, 10, 23, 15, 35),
      appointmentId,
    });
    act(() => emit([held('mia')]));
    expect(screen.getByRole('radio', { name: '15:00' })).toBeChecked();
    act(() => emit([held('otra')]));
    expect(screen.getByRole('radio', { name: /15:00/ })).toBeDisabled();
  });

  it('día sin cupos deshabilitado (domingo)', async () => {
    vi.setSystemTime(new Date(2026, 10, 26, 10, 0)); // jueves → incluye domingo 29
    renderStep();
    await screen.findAllByRole('radio');
    expect(screen.getByRole('button', { name: /domingo/ })).toBeDisabled();
  });

  it('sin barbero vuelve al paso 2', async () => {
    useBooking.setState({ barberId: null });
    renderStep();
    expect(await screen.findByText('Paso 2')).toBeInTheDocument();
  });

  it('sin servicio vuelve al paso 1', async () => {
    useBooking.getState().reset();
    renderStep();
    expect(await screen.findByText('Paso 1')).toBeInTheDocument();
  });

  it('error al leer horarios con Reintentar', async () => {
    api.watchTakenSlots.mockImplementationOnce((_id, _days, _onChange, onError) => {
      queueMicrotask(() => onError(new Error('red')));
      return () => undefined;
    });
    renderStep();
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('radio', { name: '16:00' })).toBeInTheDocument();
  });
});
