import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';
import type { Appointment } from '@/types';

const api = vi.hoisted(() => ({
  watch:
    vi.fn<
      (
        uid: string,
        to: unknown,
        onChange: (list: Appointment[]) => void,
        onError: (error: Error) => void,
      ) => () => void
    >(),
  getShop: vi.fn(),
  cancelAppointment: vi.fn(),
  rateAppointment: vi.fn(),
  history: vi.fn(),
  getAppt: vi.fn(),
  listServices: vi.fn(() => Promise.resolve([])),
  listBarbers: vi.fn(),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/appointmentService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/appointmentService')>()),
  watchClientConfirmed: api.watch,
  listClientHistory: api.history,
  getClientAppointment: api.getAppt,
}));
vi.mock('@/services/bookingService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/bookingService')>()),
  cancelAppointment: api.cancelAppointment,
  rateAppointment: api.rateAppointment,
}));
vi.mock('@/services/shopService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/shopService')>()),
  getShop: api.getShop,
}));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listServices: api.listServices,
  listBarbers: api.listBarbers,
}));

const { default: AppointmentsPage } = await import('./AppointmentsPage');

const NOW = new Date(2026, 10, 24, 12, 0);
let emit: (list: Appointment[]) => void = () => undefined;

const appt = (over: Partial<Appointment>): Appointment =>
  ({
    id: 'a',
    code: '#GB-7KQ2M',
    barberId: 'mateo',
    barberName: 'Mateo Silva',
    serviceId: 'fade',
    serviceName: 'Corte Completo',
    date: '2026-11-24',
    startTime: '15:00',
    durationMinutes: 45,
    price: 50,
    depositAmount: 10,
    status: 'confirmed',
    ...over,
  }) as Appointment;

function renderAt(path = '/citas') {
  const router = createMemoryRouter(
    [
      { path: '/citas', element: <AppointmentsPage /> },
      { path: '/reservar', element: <h1>Reservar</h1> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  useSession.setState({
    status: 'signed-in',
    user: { uid: 'u1', displayName: 'Juan', email: null },
    role: 'client',
  });
  api.listBarbers.mockResolvedValue([
    {
      id: 'mateo',
      rank: 'Master Barber',
      chairNumber: 2,
      ratingCount: 0,
      offerings: {},
    },
  ]);
  api.history.mockResolvedValue({ items: [], next: null });
  api.getAppt.mockResolvedValue(null);
  api.getShop.mockResolvedValue({
    name: 'Grizzly',
    address: 'Calle J. Gutiérrez Guerra',
    city: 'La Paz',
  });
  api.watch.mockImplementation((_uid, _to, onChange) => {
    emit = onChange;
    queueMicrotask(() =>
      onChange(
        [
          appt({ id: 'later', serviceName: 'Fade Signature', date: '2026-11-27' }),
          appt({ id: 'soon' }),
          appt({ id: 'gone', status: 'cancelled' }),
        ].filter((a) => a.status === 'confirmed'),
      ),
    );
    return () => undefined;
  });
});

afterEach(() => vi.useRealTimers());

describe('Mis Citas · Completadas', () => {
  const completed = () => {
    api.history.mockResolvedValue({
      next: null,
      items: [
        appt({
          id: 'sin',
          status: 'completed',
          serviceName: 'Fade Signature',
          date: '2026-11-20',
        }),
        appt({
          id: 'con',
          status: 'completed',
          date: '2026-11-10',
          rating: { stars: 4, highlights: ['Puntualidad'], comment: 'Muy bien' },
        }),
      ],
    });
  };

  it('lista completadas con su valoración o "Valorar corte"', async () => {
    completed();
    renderAt('/citas?tab=completadas');
    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByRole('button', { name: 'Valorar corte' })).toBeInTheDocument();
    expect(within(cards[1]).getByRole('img', { name: '4 de 5 estrellas' })).toBeInTheDocument();
    expect(within(cards[1]).getByText('Puntualidad')).toBeInTheDocument();
    expect(
      within(cards[1]).queryByRole('button', { name: 'Valorar corte' }),
    ).not.toBeInTheDocument();
  });

  it('valora con estrellas obligatorias, destacados y comentario', async () => {
    completed();
    api.rateAppointment.mockResolvedValue(undefined);
    renderAt('/citas?tab=completadas');
    const cards = await screen.findAllByRole('article');
    await userEvent.click(within(cards[0]).getByRole('button', { name: 'Valorar corte' }));
    const sheet = await screen.findByRole('dialog', { name: 'Valora tu corte' });
    const send = within(sheet).getByRole('button', { name: 'Enviar valoración' });
    expect(send).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('radio', { name: '5 estrellas' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Corte preciso' }));
    await userEvent.type(within(sheet).getByLabelText(/Comentario/), ' Excelente ');
    expect(within(sheet).getByText('11/300')).toBeInTheDocument();
    await userEvent.click(send);
    expect(api.rateAppointment).toHaveBeenCalledWith('sin', {
      stars: 5,
      highlights: ['Corte preciso'],
      comment: 'Excelente',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('¡Gracias por tu valoración!');
  });

  it('tras valorar relee solo esa cita y muestra sus estrellas sin recargar la lista', async () => {
    completed();
    api.rateAppointment.mockResolvedValue(undefined);
    api.getAppt.mockResolvedValue(
      appt({
        id: 'sin',
        status: 'completed',
        serviceName: 'Fade Signature',
        date: '2026-11-20',
        rating: { stars: 5, highlights: [], comment: '' },
      }),
    );
    renderAt('/citas?tab=completadas');
    const cards = await screen.findAllByRole('article');
    await userEvent.click(within(cards[0]).getByRole('button', { name: 'Valorar corte' }));
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('radio', { name: '5 estrellas' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Enviar valoración' }));
    expect(await screen.findByRole('img', { name: '5 de 5 estrellas' })).toBeInTheDocument();
    expect(api.getAppt).toHaveBeenCalledWith('sin', expect.any(Function));
    expect(api.history).toHaveBeenCalledTimes(1);
  });

  it('muestra el error del servidor', async () => {
    completed();
    api.rateAppointment.mockRejectedValue(new Error('Esta cita ya fue valorada.'));
    renderAt('/citas?tab=completadas');
    const cards = await screen.findAllByRole('article');
    await userEvent.click(within(cards[0]).getByRole('button', { name: 'Valorar corte' }));
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('radio', { name: '3 estrellas' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Enviar valoración' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('ya fue valorada');
  });

  it('sin completadas: vacío', async () => {
    api.history.mockResolvedValue({ items: [], next: null });
    renderAt('/citas?tab=completadas');
    expect(await screen.findByText('Aún no tienes cortes completados.')).toBeInTheDocument();
  });
});

describe('Mis Citas · historial paginado (mis-citas-paginado-y-cache D1)', () => {
  const page = (from: number, n: number) =>
    Array.from({ length: n }, (_, i) =>
      appt({ id: `c${from + i}`, status: 'completed', serviceName: `Corte ${from + i}` }),
    );

  it('primera página con Ver más; agrega la siguiente y al final ya no muestra Ver más', async () => {
    api.history
      .mockResolvedValueOnce({ items: page(0, 10), next: 'cursor-1' })
      .mockResolvedValueOnce({ items: page(10, 3), next: null });
    renderAt('/citas?tab=completadas');
    expect(await screen.findAllByRole('article')).toHaveLength(10);
    expect(api.history).toHaveBeenCalledWith('u1', 'completed', expect.any(Function));
    await userEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText('Corte 12')).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(13);
    expect(api.history).toHaveBeenLastCalledWith(
      'u1',
      'completed',
      expect.any(Function),
      'cursor-1',
    );
    expect(screen.queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });

  it('si falla Ver más conserva lo cargado, avisa y permite reintentar', async () => {
    api.history
      .mockResolvedValueOnce({ items: page(0, 10), next: 'cursor-1' })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ items: page(10, 1), next: null });
    renderAt('/citas?tab=canceladas');
    await screen.findAllByRole('article');
    await userEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar más citas');
    expect(screen.getAllByRole('article')).toHaveLength(10);
    await userEvent.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText('Corte 10')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(api.history).toHaveBeenNthCalledWith(
      2,
      'u1',
      'cancelled',
      expect.any(Function),
      'cursor-1',
    );
  });

  it('error en la primera página con Reintentar', async () => {
    api.history
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValueOnce({ items: page(0, 1), next: null });
    renderAt('/citas?tab=completadas');
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByRole('article')).toHaveLength(1);
  });
});

describe('Mis Citas · Canceladas', () => {
  it('lista canceladas con motivo, anticipación y adelanto; expiradas sin cobro', async () => {
    api.history.mockResolvedValue({
      next: null,
      items: [
        appt({
          id: 'can',
          status: 'cancelled',
          depositStatus: 'refund_pending',
          cancellation: {
            reason: 'Imprevisto laboral',
            hoursBefore: 72,
            cancelledAt: new Date(2026, 10, 23),
          },
        }),
        appt({
          id: 'exp',
          status: 'expired',
          depositStatus: 'pending',
          code: null,
          date: '2026-11-20',
        }),
      ],
    });
    renderAt('/citas?tab=canceladas');
    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('Cancelada')).toBeInTheDocument();
    expect(within(cards[0]).getByText('Imprevisto laboral')).toBeInTheDocument();
    expect(within(cards[0]).getByText(/72 h de anticipación/)).toBeInTheDocument();
    expect(within(cards[0]).getByText('Devolución en proceso · Bs 10')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Tiempo agotado')).toBeInTheDocument();
    expect(within(cards[1]).getByText('Sin cobro')).toBeInTheDocument();
  });

  it('sin canceladas: estado vacío', async () => {
    api.history.mockResolvedValue({ items: [], next: null });
    renderAt('/citas?tab=canceladas');
    expect(await screen.findByText('No tienes citas canceladas.')).toBeInTheDocument();
  });
});

describe('Mis Citas · Cancelar', () => {
  it('más de 2 h: avisa devolución, exige motivo y cancela', async () => {
    api.cancelAppointment.mockResolvedValue({ depositStatus: 'refund_pending', hoursBefore: 72 });
    renderAt();
    const cards = await screen.findAllByRole('article');
    await userEvent.click(within(cards[1]).getByRole('button', { name: 'Cancelar cita' }));
    const sheet = await screen.findByRole('dialog', { name: '¿Cancelar tu cita?' });
    expect(within(sheet).getByText(/te devolveremos Bs 10/)).toBeInTheDocument();
    const confirm = within(sheet).getByRole('button', { name: 'Confirmar cancelación' });
    expect(confirm).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Imprevisto laboral' }));
    await userEvent.click(confirm);
    expect(api.cancelAppointment).toHaveBeenCalledWith('later', 'Imprevisto laboral');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Cita cancelada. Te devolveremos Bs 10 de tu adelanto.',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('2 h o menos: advierte que pierde el adelanto', async () => {
    renderAt();
    const cards = await screen.findAllByRole('article');
    vi.setSystemTime(new Date(2026, 10, 24, 13, 30)); // la cita de hoy es a las 15:00
    await userEvent.click(within(cards[0]).getByRole('button', { name: 'Cancelar cita' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(/perderás tu adelanto de Bs 10/)).toBeInTheDocument();
  });

  it('muestra el error del servidor dentro de la hoja', async () => {
    api.cancelAppointment.mockRejectedValue(new Error('La cita ya empezó; no se puede cancelar.'));
    renderAt();
    const cards = await screen.findAllByRole('article');
    await userEvent.click(within(cards[1]).getByRole('button', { name: 'Cancelar cita' }));
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Llegaré tarde' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirmar cancelación' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('ya empezó');
  });
});

describe('Mis Citas · Próximas', () => {
  it('lista las confirmadas por fecha con cuenta regresiva, desglose y cancelar deshabilitado', async () => {
    renderAt();
    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveAccessibleName(/Corte Completo/);
    expect(within(cards[0]).getByText('Hoy en 3 h')).toBeInTheDocument();
    expect(within(cards[1]).getByText('En 3 días')).toBeInTheDocument();
    expect(within(cards[0]).getByText('Bs 40')).toBeInTheDocument();
    expect(within(cards[0]).getByText('− Bs 10')).toBeInTheDocument();
    expect(await within(cards[0]).findByText(/Sillón 2/)).toBeInTheDocument();
    expect(await within(cards[0]).findByRole('link', { name: /Ver mapa/ })).toBeInTheDocument();
    expect(within(cards[0]).getByRole('button', { name: 'Cancelar cita' })).toBeEnabled();
    expect(api.watch.mock.calls[0][0]).toBe('u1');
  });

  it('una cita cuya hora ya pasó sigue en Próximas, sin Cancelar, esperando al barbero', async () => {
    renderAt();
    await screen.findAllByRole('article');
    act(() =>
      emit([appt({ id: 'ayer', date: '2026-11-23' }), appt({ id: 'ahora', startTime: '11:30' })]),
    );
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('Esperando cierre del barbero')).toBeInTheDocument();
    expect(within(cards[1]).getByText('En curso')).toBeInTheDocument();
    for (const card of cards) {
      expect(within(card).queryByRole('button', { name: 'Cancelar cita' })).toBeNull();
      expect(within(card).getByText(/tu barbero la cerrará al terminar/)).toBeInTheDocument();
    }
  });

  it('pago por verificar: sin Cancelar, con aviso de verificación', async () => {
    renderAt();
    await screen.findAllByRole('article');
    act(() => emit([appt({ id: 'rev', status: 'payment_review', depositStatus: 'pending' })]));
    const card = screen.getByRole('article');
    expect(within(card).getByText('Pago por verificar')).toBeInTheDocument();
    expect(within(card).getByText(/está verificando tu pago/)).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: 'Cancelar cita' })).toBeNull();
  });

  it('sin citas: estado vacío con Reservar', async () => {
    renderAt();
    await screen.findAllByRole('article');
    act(() => emit([]));
    expect(screen.getByText('No tienes citas próximas.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reservar' })).toHaveAttribute('href', '/reservar');
  });

  it('la pestaña vive en la URL', async () => {
    const router = renderAt('/citas?tab=canceladas');
    expect(screen.getByRole('tab', { name: 'Canceladas' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Próximas' }));
    expect(router.state.location.search).toBe('');
    expect(await screen.findAllByRole('article')).toHaveLength(2);
  });

  it('error con Reintentar', async () => {
    api.watch.mockImplementationOnce((_uid, _to, _onChange, onError) => {
      queueMicrotask(() => onError(new Error('red')));
      return () => undefined;
    });
    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByRole('article')).toHaveLength(2);
  });
});
