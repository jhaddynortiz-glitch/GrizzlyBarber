import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem, Slot } from '@/types';
import { trackFunnel } from '@/services/funnelService';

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
const coupons = vi.hoisted(() => ({ checkCoupon: vi.fn() }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/bookingService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/bookingService')>()),
  checkCoupon: coupons.checkCoupon,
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
  it('muestra 10 días con cupos y deshabilita las horas de hoy que ya pasaron', async () => {
    renderStep();
    expect(await screen.findByRole('radio', { name: '16:00' })).toBeEnabled();
    expect(screen.getByText('Fade Signature · Mateo Silva')).toBeInTheDocument();
    expect(api.watchTakenSlots).toHaveBeenCalledWith(
      'mateo',
      [
        '2026-11-23',
        '2026-11-24',
        '2026-11-25',
        '2026-11-26',
        '2026-11-27',
        '2026-11-28',
        '2026-11-29',
        '2026-11-30',
        '2026-12-01',
        '2026-12-02',
      ],
      expect.any(Function),
      expect.any(Function),
    );
    const days = screen.getByRole('list', { name: 'Día' }).querySelectorAll('button');
    expect(days).toHaveLength(10);
    // Hoy: 16–20 (5 bloques) menos 17:00 ocupado = 4 libres.
    expect(days[0]).toHaveTextContent('4 cupos');
    expect(days[0]).toHaveAttribute('aria-pressed', 'true');
    // Día 10 (2 de diciembre): seleccionable; día 11 (3 de diciembre): no existe.
    expect(screen.getByRole('button', { name: /2 de diciembre/ })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /3 de diciembre/ })).toBeNull();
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
    const today = await screen.findByRole('button', { name: /^Hoy, domingo/ });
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

  it('"Reservar ahora" elige el bloque en curso hasta el minuto 14:59 y desaparece a las :15', async () => {
    // 15:14:59 en Bolivia (UTC−4) = 19:14:59 UTC: el bloque de las 15:00 aún permite "Reservar ahora".
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 23, 19, 14, 59)));
    const router = renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    expect(screen.getByRole('radio', { name: '15:00 (ya pasó)' })).toBeDisabled();
    const now = screen.getByRole('region', { name: 'Reservar ahora' });
    expect(now).toHaveTextContent('bloque de las 15:00');
    await userEvent.click(within(now).getByRole('button', { name: /Reservar ahora/ }));
    expect(useBooking.getState()).toMatchObject({ date: '2026-11-23', startTime: '15:00' });
    expect(router.state.location.pathname).toBe('/reservar/pago');
  });

  it('sin "Reservar ahora" a partir del minuto 15:00 ni si está ocupado', async () => {
    // 15:15:00 en Bolivia (UTC−4) = 19:15:00 UTC: el corte de 15 minutos ya venció.
    vi.setSystemTime(new Date(Date.UTC(2026, 10, 23, 19, 15, 0)));
    renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    expect(screen.queryByRole('region', { name: 'Reservar ahora' })).toBeNull();
  });

  it('elegir otro día y un bloque habilita Continuar y lleva al paso 4', async () => {
    const router = renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    await userEvent.click(screen.getByRole('button', { name: /24 de noviembre/ }));
    await userEvent.click(screen.getByText('14:00'));
    expect(useBooking.getState()).toMatchObject({ date: '2026-11-24', startTime: '14:00' });
    await userEvent.click(continueButton());
    expect(trackFunnel).toHaveBeenCalledWith('slot_chosen');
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

  it('cupón para 2 personas: solo horas con la siguiente libre (cupones-y-promociones)', async () => {
    coupons.checkCoupon.mockResolvedValue({
      code: 'GRIZZLY2X70',
      type: 'pair',
      label: '2 personas por 70 Bs',
      price: 70,
    });
    useBooking.setState({ date: '2026-11-24', startTime: '15:00' });
    renderStep();
    await screen.findByRole('radio', { name: '15:00' });
    // Martes 24: 16:00 ocupado → 15:00 ya no sirve para 2 personas; 20:00 es la última.
    act(() => emit([slot('2026-11-24', '16:00')]));
    await userEvent.type(screen.getByLabelText(/¿Tienes un cupón\?/), 'grizzly2x70');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(coupons.checkCoupon).toHaveBeenCalledWith('GRIZZLY2X70', 'fade');
    const applied = await screen.findByRole('region', { name: 'Cupón aplicado' });
    expect(applied).toHaveTextContent('GRIZZLY2X70 · 2 personas por 70 Bs');
    expect(useBooking.getState().coupon).toMatchObject({ code: 'GRIZZLY2X70' });
    expect(screen.getByRole('radio', { name: '15:00 (ocupado)' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '20:00 (ocupado)' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('la hora siguiente a las 15:00');
    expect(continueButton()).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: '17:00' }));
    expect(applied).toHaveTextContent('17:00 – 19:00 · 2 personas · Bs 70 en total');
    expect(continueButton()).toBeEnabled();
    await userEvent.click(screen.getByRole('button', { name: 'Quitar cupón' }));
    expect(useBooking.getState().coupon).toBeNull();
    expect(screen.getByRole('radio', { name: '20:00' })).toBeEnabled();
  });

  it('cupón inválido: muestra el motivo del servidor', async () => {
    coupons.checkCoupon.mockRejectedValue(new Error('Ese cupón venció.'));
    renderStep();
    await screen.findByRole('radio', { name: '16:00' });
    await userEvent.type(screen.getByLabelText(/¿Tienes un cupón\?/), 'VIEJO');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ese cupón venció.');
    expect(useBooking.getState().coupon).toBeNull();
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

  it('muestra aviso de 10 días cuando no hay horarios libres en toda la ventana', async () => {
    api.listBarbers.mockResolvedValue([{ ...barber, workDays: [] }]);
    renderStep();
    expect(await screen.findByText(/en los próximos 10 días/)).toBeInTheDocument();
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
