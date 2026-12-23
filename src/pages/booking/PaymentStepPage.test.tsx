import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import { useSession } from '@/store/session';
import type { Appointment } from '@/types';

const api = vi.hoisted(() => ({
  createBooking: vi.fn(),
  watchAppointment: vi.fn(),
  simulatePayment: vi.fn(() => Promise.resolve()),
  simulateExpiry: vi.fn(() => Promise.resolve()),
  reportPayment: vi.fn(() => Promise.resolve()),
  releaseHold: vi.fn(() => Promise.resolve()),
  getShop: vi.fn(),
}));
vi.mock('@/services/shopService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/shopService')>()),
  getShop: api.getShop,
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('qrcode', () => ({
  default: { toDataURL: vi.fn(() => Promise.resolve('data:image/png;base64,QR')) },
}));
vi.mock('@/services/bookingService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/bookingService')>()),
  ...api,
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
  paymentDeadline: new Date(NOW.getTime() + 10 * 60_000),
  payment: {
    orderId: 'mock_cita-1',
    provider: 'mock',
    qrPayload: 'GRIZZLY-MOCK|mock_cita-1|10.00 BOB',
    qrImage: null,
    amount: 10,
    deadline: new Date(NOW.getTime() + 10 * 60_000),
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
      { path: '/perfil', element: <h1>Perfil</h1> },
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
  api.getShop.mockResolvedValue({
    name: 'Grizzly',
    address: 'x',
    city: 'La Paz',
    barberSharePercent: 70,
    depositAmount: 10,
    paymentAccount: {
      bank: 'BNB (Banco Nacional de Bolivia)',
      holder: 'Pardo Fernandez Luis Gabriel',
      accountNumber: '1504370069',
      concept: 'RESERVA GRIZZLY BARBER',
      validUntil: '2027-11-29',
      qrImageUrl: '/images/payments/qr-bnb.png',
    },
  });
  useSession.setState({
    status: 'signed-in',
    user: { uid: 'u1', displayName: 'Juan', email: null },
    role: 'client',
  });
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
    expect(screen.getByRole('timer')).toHaveTextContent('10:00');
    expect(await screen.findByAltText('Código QR para pagar el adelanto')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar Código QR/ })).toBeEnabled();
  });

  it('con cupón para 2 personas lo envía y el resumen muestra el rango (cupones-y-promociones)', async () => {
    const coupon = {
      code: 'GRIZZLY2X70',
      type: 'pair' as const,
      label: '2 personas por 70 Bs',
      price: 70,
    };
    useBooking.setState({ coupon });
    api.watchAppointment.mockImplementation((_id: string, onChange: typeof emit) => {
      emit = onChange;
      queueMicrotask(() => onChange(appointment({ price: 70, coupon, extraSlots: ['17:00'] })));
      return () => undefined;
    });
    renderStep();
    expect(await screen.findByText('Mar 24 Nov · 16:00 – 18:00')).toBeInTheDocument();
    expect(api.createBooking).toHaveBeenCalledWith({
      serviceId: 'fade',
      barberId: 'mateo',
      date: '2026-11-24',
      startTime: '16:00',
      couponCode: 'GRIZZLY2X70',
    });
    expect(screen.getByText('2 personas')).toBeInTheDocument();
    expect(screen.getByText('Bs 70')).toBeInTheDocument();
  });

  it('QR de la cita (modo Automático): Detectando desde el inicio, sin botones de pago', async () => {
    renderStep();
    expect(await screen.findByText('Detectando transferencia…')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Bs 10');
    expect(screen.queryByRole('button', { name: /Ya realicé la transferencia/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ya pagué/ })).toBeNull();
  });

  it('QR del banco: muestra su imagen y no las acciones de simulación', async () => {
    api.createBooking.mockResolvedValue({ appointmentId: 'cita-1' });
    renderStep();
    await act(async () => {});
    act(() =>
      emit(
        appointment({
          payment: {
            orderId: 'bank_cita-1',
            provider: 'baneco',
            qrPayload: 'QR-BANCO',
            qrImage: 'data:image/png;base64,iVBORbanco',
            amount: 10,
            deadline: new Date(NOW.getTime() + 10 * 60_000),
          },
        }),
      ),
    );
    expect(await screen.findByText('Detectando transferencia…')).toBeInTheDocument();
    // QR del banco (integracion-api-banco-economico-qr): se muestra la imagen que entrega.
    expect(screen.getByAltText('Código QR para pagar el adelanto')).toHaveAttribute(
      'src',
      'data:image/png;base64,iVBORbanco',
    );
    expect(screen.queryByRole('button', { name: 'Simular pago recibido' })).toBeNull();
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

  it('QR estático: muestra el QR del banco, los datos y "Ya pagué" informa el pago', async () => {
    api.createBooking.mockResolvedValue({ appointmentId: 'cita-1' });
    const router = renderStep();
    await act(async () => {});
    act(() =>
      emit(
        appointment({
          payment: {
            orderId: 'qr_cita-1',
            provider: 'static_qr',
            qrPayload: '',
            qrImage: null,
            amount: 10,
            deadline: new Date(NOW.getTime() + 10 * 60_000),
          },
          paymentDeadline: new Date(NOW.getTime() + 10 * 60_000),
        }),
      ),
    );
    expect(await screen.findByAltText('Código QR para pagar el adelanto')).toHaveAttribute(
      'src',
      '/images/payments/qr-bnb.png',
    );
    const data = screen.getByLabelText('Datos para el pago');
    expect(data).toHaveTextContent('1504370069');
    expect(data).toHaveTextContent('RESERVA GRIZZLY BARBER');
    expect(screen.queryByRole('region', { name: 'Pago simulado' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /Ya pagué/ }));
    await userEvent.type(screen.getByLabelText(/N.º de operación/), 'OP-123');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar y esperar verificación' }));
    expect(api.reportPayment).toHaveBeenCalledWith({
      uid: 'u1',
      appointmentId: 'cita-1',
      reference: 'OP-123',
      receipt: null,
    });
    act(() => emit(appointment({ status: 'payment_review' })));
    expect(router.state.location.pathname).toBe('/reservar/confirmado');
  });

  it('sin horario elegido vuelve al paso 3', async () => {
    useBooking.setState({ startTime: null });
    renderStep();
    expect(await screen.findByText('Paso 3')).toBeInTheDocument();
    expect(api.createBooking).not.toHaveBeenCalled();
  });

  describe('salir del paso con el horario retenido (liberar-horario-al-salir-del-pago)', () => {
    const leaveSheet = () => screen.queryByRole('dialog', { name: '¿Salir del pago?' });

    it('cambiar de ruta muestra el aviso y no navega', async () => {
      const router = renderStep();
      await screen.findByText('Corte Completo');
      await act(() => router.navigate('/perfil'));
      expect(leaveSheet()).toBeInTheDocument();
      expect(
        screen.getByText('Si sales de este paso, perderás el horario reservado.'),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/reservar/pago');
    });

    it('la flecha atrás también muestra el aviso', async () => {
      const router = createMemoryRouter(
        [
          { path: '/reservar/horario', element: <h1>Paso 3</h1> },
          { path: '/reservar/pago', element: <PaymentStepPage /> },
        ],
        { initialEntries: ['/reservar/horario', '/reservar/pago'], initialIndex: 1 },
      );
      render(<RouterProvider router={router} />);
      await screen.findByText('Corte Completo');
      await act(() => router.navigate(-1));
      expect(leaveSheet()).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/reservar/pago');
    });

    it('"Quedarme" cierra el aviso sin liberar', async () => {
      const router = renderStep();
      await screen.findByText('Corte Completo');
      await act(() => router.navigate('/perfil'));
      await userEvent.click(screen.getByRole('button', { name: 'Quedarme' }));
      expect(leaveSheet()).toBeNull();
      expect(api.releaseHold).not.toHaveBeenCalled();
      expect(router.state.location.pathname).toBe('/reservar/pago');
      expect(useBooking.getState().appointmentId).toBe('cita-1');
    });

    it('"Salir y liberar horario" libera y luego navega a la ruta elegida', async () => {
      const router = renderStep();
      await screen.findByText('Corte Completo');
      await act(() => router.navigate('/perfil'));
      await userEvent.click(screen.getByRole('button', { name: 'Salir y liberar horario' }));
      expect(api.releaseHold).toHaveBeenCalledWith('cita-1');
      expect(await screen.findByText('Perfil')).toBeInTheDocument();
      expect(useBooking.getState()).toMatchObject({
        startTime: null,
        appointmentId: null,
        serviceId: 'fade',
        barberId: 'mateo',
      });
    });

    it('si falla la liberación se queda en el paso con un mensaje', async () => {
      api.releaseHold.mockRejectedValueOnce(new Error('red'));
      const router = renderStep();
      await screen.findByText('Corte Completo');
      await act(() => router.navigate('/perfil'));
      await userEvent.click(screen.getByRole('button', { name: 'Salir y liberar horario' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos liberar el horario');
      expect(router.state.location.pathname).toBe('/reservar/pago');
    });

    it('con el pago informado no muestra el aviso', async () => {
      const router = renderStep();
      await screen.findByText('Corte Completo');
      act(() =>
        emit(
          appointment({
            paymentReport: { reference: 'OP-1', receiptPath: null, reportedAt: null },
          }),
        ),
      );
      await act(() => router.navigate('/perfil'));
      expect(leaveSheet()).toBeNull();
      expect(screen.getByText('Perfil')).toBeInTheDocument();
      expect(api.releaseHold).not.toHaveBeenCalled();
    });

    it('con la cita vencida no muestra el aviso', async () => {
      const router = renderStep();
      await screen.findByText('Corte Completo');
      act(() => emit(appointment({ status: 'expired' })));
      await act(() => router.navigate('/perfil'));
      expect(leaveSheet()).toBeNull();
      expect(screen.getByText('Perfil')).toBeInTheDocument();
    });

    it('recargar avisa solo con el horario retenido; cambiar de app no libera', async () => {
      renderStep();
      await screen.findByText('Corte Completo');
      const unload = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unload);
      expect(unload.defaultPrevented).toBe(true);

      document.dispatchEvent(new Event('visibilitychange'));
      expect(api.releaseHold).not.toHaveBeenCalled();
      expect(leaveSheet()).toBeNull();

      act(() => emit(appointment({ status: 'expired' })));
      const later = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(later);
      expect(later.defaultPrevented).toBe(false);
    });
  });
});
