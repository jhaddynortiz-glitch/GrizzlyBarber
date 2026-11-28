import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Appointment } from '@/types';

const api = vi.hoisted(() => ({
  createBooking: vi.fn(),
  watchAppointment: vi.fn(),
  simulatePayment: vi.fn(() => Promise.resolve()),
  simulateExpiry: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,QR')) },
}));
vi.mock('@/services/bookingService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/bookingService')>()),
  ...api,
  PAYMENT_SIMULATION: true,
}));

const { BookingRequestError } = await import('@/services/bookingService');
const { default: PaymentStepPage } = await import('./PaymentStepPage');

const NOW = new Date(2026, 10, 23, 15, 0, 0);
let emit: (appointment: Appointment | null) => void = () => undefined;

const appointment = (over: Partial<Appointment> = {}): Appointment => ({
  id: 'cita-1',
  code: null,
  clientId: 'u1',
  clientName: 'Juan',
  clientPhone: '+59170000000',
  barberId: 'mateo',
  barberName: 'Mateo Silva',
  serviceId: 'fade',
  serviceName: 'Corte Completo',
  date: '2026-11-24',
  startTime: '16:00',
  price: 50,
  durationMinutes: 45,
  depositAmount: 10,
  depositStatus: 'pending',
  status: 'awaiting_payment',
  paymentDeadline: new Date(NOW.getTime() + 5 * 60_000),
  payment: {
    orderId: 'mock_cita-1',
    qrPayload: 'GRIZZLY-MOCK|mock_cita-1|10.00 BOB',
    amount: 10,
    deadline: new Date(NOW.getTime() + 5 * 60_000),
  },
  createdAt: null,
  updatedAt: null,
  ...over,
});

function renderStep() {
  const router = createMemoryRouter(
    [
      { path: '/reservar/horario', element: <h1>Paso 3</h1> },
      { path: '/reservar/pago', element: <PaymentStepPage /> },
      { path: '/reservar/confirmado', element: <h1>Confirmado</h1> },
    ],
    { initialEntries: ['/reservar/pago'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  sessionStorage.clear();
  useBooking.getState().reset();
  useBooking.setState({
    serviceId: 'fade',
    barberId: 'mateo',
    date: '2026-11-24',
    startTime: '16:00',
  });
  api.createBooking.mockResolvedValue({
    appointmentId: 'cita-1',
    amount: 10,
    qrPayload: 'x',
    deadline: '',
  });
  api.watchAppointment.mockImplementation((_id: string, onChange: typeof emit) => {
    emit = onChange;
    queueMicrotask(() => onChange(appointment()));
    return () => undefined;
  });
});

afterEach(() => vi.useRealTimers());

describe('Paso 4 · Pago del adelanto', () => {
  it('crea la cita una vez y muestra resumen, QR, temporizador y acciones', async () => {
    renderStep();
    expect(await screen.findByText('Corte Completo')).toBeInTheDocument();
    expect(api.createBooking).toHaveBeenCalledTimes(1);
    expect(api.createBooking).toHaveBeenCalledWith({
      serviceId: 'fade',
      barberId: 'mateo',
      date: '2026-11-24',
      startTime: '16:00',
    });
    expect(useBooking.getState().appointmentId).toBe('cita-1');
    expect(screen.getByText('Bs 50')).toBeInTheDocument();
    expect(screen.getByText('Bs 10')).toBeInTheDocument();
    expect(screen.getByText('Mar 24 Nov · 16:00')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('05:00');
    expect(await screen.findByAltText('Código QR para pagar el adelanto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar Código QR/ })).toBeEnabled();
  });

  it('"Ya realicé la transferencia" muestra Detectando con el monto real', async () => {
    renderStep();
    await userEvent.click(
      await screen.findByRole('button', { name: /Ya realicé la transferencia/ }),
    );
    expect(screen.getByRole('status')).toHaveTextContent('Detectando transferencia');
    expect(screen.getByRole('status')).toHaveTextContent('Bs 10');
  });

  it('retoma la cita guardada sin crear otra (recarga)', async () => {
    useBooking.setState({ appointmentId: 'cita-1' });
    renderStep();
    expect(await screen.findByText('Corte Completo')).toBeInTheDocument();
    expect(api.createBooking).not.toHaveBeenCalled();
  });

  it('cita confirmada lleva al pase', async () => {
    const router = renderStep();
    await screen.findByText('Corte Completo');
    act(() => emit(appointment({ status: 'confirmed', code: '#GB-ABCDE' })));
    expect(await screen.findByText('Confirmado')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?cita=cita-1');
  });

  it('cita vencida ofrece elegir otro horario', async () => {
    const router = renderStep();
    await screen.findByText('Corte Completo');
    act(() => emit(appointment({ status: 'expired' })));
    expect(screen.getByText('Se acabó el tiempo')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Elegir otro horario' }));
    expect(router.state.location.pathname).toBe('/reservar/horario');
    expect(useBooking.getState()).toMatchObject({ date: null, appointmentId: null });
  });

  it('horario ocupado al crear vuelve al paso 3', async () => {
    api.createBooking.mockRejectedValueOnce(new BookingRequestError('slot-taken', 'ocupado'));
    renderStep();
    expect(await screen.findByText('Paso 3')).toBeInTheDocument();
  });

  it('error del servidor permite reintentar', async () => {
    api.createBooking.mockRejectedValueOnce(
      new BookingRequestError('unavailable', 'No pudimos reservar tu horario. Intenta de nuevo.'),
    );
    renderStep();
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Corte Completo')).toBeInTheDocument();
    expect(api.createBooking).toHaveBeenCalledTimes(2);
  });

  it('panel de simulación llama a las acciones con la cita', async () => {
    renderStep();
    await userEvent.click(await screen.findByRole('button', { name: 'Simular pago recibido' }));
    expect(api.simulatePayment).toHaveBeenCalledWith('cita-1');
    await userEvent.click(screen.getByRole('button', { name: 'Simular vencimiento' }));
    expect(api.simulateExpiry).toHaveBeenCalledWith('cita-1');
  });

  it('sin horario elegido vuelve al paso 3', async () => {
    useBooking.setState({ startTime: null });
    renderStep();
    expect(await screen.findByText('Paso 3')).toBeInTheDocument();
    expect(api.createBooking).not.toHaveBeenCalled();
  });
});
