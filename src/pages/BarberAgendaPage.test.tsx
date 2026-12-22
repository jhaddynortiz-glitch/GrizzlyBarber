import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';
import type { Appointment, Barber, Slot } from '@/types';

const api = vi.hoisted(() => ({
  watch:
    vi.fn<
      (
        barberId: string,
        days: string[],
        onChange: (list: Appointment[]) => void,
        onError: (error: Error) => void,
      ) => () => void
    >(),
  watchSlots:
    vi.fn<
      (
        barberId: string,
        days: string[],
        onChange: (slots: Slot[]) => void,
        onError: (error: Error) => void,
      ) => () => void
    >(),
  listServices: vi.fn(() => Promise.resolve([])),
  complete: vi.fn(),
  file: vi.fn(),
  noShow: vi.fn(),
  listBarbers: vi.fn(),
  walkIn: vi.fn(),
  cancel: vi.fn(),
  review: vi.fn(),
  blockHour: vi.fn(() => Promise.resolve()),
  unblockHour: vi.fn(() => Promise.resolve()),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/agendaService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/agendaService')>()),
  watchBarberAppointments: api.watch,
  completeAppointment: api.complete,
  markNoShow: api.noShow,
  getClientFile: api.file,
  registerWalkIn: api.walkIn,
  cancelByBarber: api.cancel,
  reviewPayment: api.review,
}));
vi.mock('@/services/availabilityService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/availabilityService')>()),
  watchTakenSlots: api.watchSlots,
}));
vi.mock('@/services/barberProfileService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/barberProfileService')>()),
  blockHour: api.blockHour,
  unblockHour: api.unblockHour,
}));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listServices: api.listServices,
  listBarbers: api.listBarbers,
}));

const { default: BarberAgendaPage } = await import('./BarberAgendaPage');

const NOW = new Date(2026, 10, 24, 15, 30); // martes
let emit: (list: Appointment[]) => void = () => undefined;
let emitSlots: (slots: Slot[]) => void = () => undefined;

const barber = {
  id: 'mateo-silva',
  userId: 'u-barber',
  name: 'Mateo Silva',
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  chairNumber: 1,
  active: true,
  offerings: { fade: { price: 70, durationMinutes: 45, active: true } },
} as unknown as Barber;

const appt = (over: Partial<Appointment>): Appointment =>
  ({
    id: over.startTime ?? 'a',
    clientName: 'Juan Pérez',
    clientPhone: '+59170000000',
    barberId: 'mateo-silva',
    serviceName: 'Corte Completo',
    date: '2026-11-24',
    startTime: '17:00',
    durationMinutes: 45,
    price: 50,
    depositAmount: 10,
    depositStatus: 'paid',
    status: 'confirmed',
    paymentDeadline: null,
    ...over,
  }) as Appointment;

function renderAgenda() {
  const router = createMemoryRouter([{ path: '/barbero/agenda', element: <BarberAgendaPage /> }], {
    initialEntries: ['/barbero/agenda'],
  });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  api.watchSlots.mockImplementation((_id, _days, onChange) => {
    emitSlots = onChange;
    queueMicrotask(() => onChange([]));
    return () => undefined;
  });
  api.blockHour.mockResolvedValue(undefined);
  api.unblockHour.mockResolvedValue(undefined);
  useSession.setState({
    status: 'signed-in',
    user: { uid: 'u-barber', displayName: 'Mateo', email: null },
    role: 'barber',
  });
  api.listBarbers.mockResolvedValue([barber]);
  api.file.mockResolvedValue({
    name: 'Juan Pérez',
    phone: '+59171234567',
    memberCode: '#GZ-AB12',
    haircutProfile: { style: 'Fade medio', finish: 'Mate' },
    clientNote: null,
  });
  api.watch.mockImplementation((_id, _days, onChange) => {
    emit = onChange;
    queueMicrotask(() =>
      onChange([
        appt({ startTime: '17:00', firstVisit: true }),
        appt({ startTime: '14:00', status: 'completed', clientName: 'Ana' }),
        appt({
          startTime: '18:00',
          status: 'cancelled',
          depositStatus: 'refund_pending',
          clientName: 'Luis',
          cancellation: { reason: 'Imprevisto personal', hoursBefore: 5, cancelledAt: null },
        }),
      ]),
    );
    return () => undefined;
  });
});

afterEach(() => vi.useRealTimers());

describe('Agenda del barbero', () => {
  it('lee solo sus citas de los 10 días y muestra la jornada', async () => {
    renderAgenda();
    expect(await screen.findByRole('tab', { name: 'Todos 3' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(api.watch.mock.calls[0][0]).toBe('mateo-silva');
    expect(api.watch.mock.calls[0][1]).toHaveLength(17);
    expect(screen.getByRole('tab', { name: 'Pendientes 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Finalizado 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Cancelados 1' })).toBeInTheDocument();
    // 7 bloques de la tarde: 14 (finalizada), 17 (pendiente) y 5 libres (la cancelada libera el 18).
    expect(screen.getAllByText('Libre')).toHaveLength(5);
    const pending = screen.getByRole('article', { name: /17:00 Juan Pérez/ });
    expect(within(pending).getByText('1ª vez')).toBeInTheDocument();
    expect(within(pending).getByText('Saldo Bs 40')).toBeInTheDocument();
    expect(within(pending).getByRole('link', { name: /\+591 70000000/ })).toHaveAttribute(
      'href',
      'tel:+59170000000',
    );
    expect(within(pending).getByRole('button', { name: 'Finalizar y cobrar' })).toBeDisabled();
  });

  it('"Todos" muestra también las canceladas en su hora', async () => {
    renderAgenda();
    const card = await screen.findByRole('article', { name: /18:00 Luis/ });
    expect(within(card).getByText('Cancelado')).toBeInTheDocument();
    const row = card.closest('li')!;
    expect(row).toHaveTextContent(/^18:00/);
  });

  it('las pestañas usan el mismo formato con la hora a la izquierda', async () => {
    renderAgenda();
    await userEvent.click(await screen.findByRole('tab', { name: 'Pendientes 1' }));
    const panel = screen.getByRole('tabpanel');
    const row = within(panel).getByRole('article').closest('li')!;
    expect(row).toHaveTextContent(/^17:00/);
  });

  it('filtra por pestaña', async () => {
    renderAgenda();
    await userEvent.click(await screen.findByRole('tab', { name: 'Cancelados 1' }));
    const card = screen.getByRole('article');
    expect(within(card).getByText('Imprevisto personal')).toBeInTheDocument();
    expect(within(card).getByText('Devolución en proceso · Bs 10')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Finalizado 1' }));
    expect(
      within(screen.getByRole('article')).getByRole('button', { name: 'Ver ficha' }),
    ).toBeEnabled();
  });

  it('se actualiza en vivo y muestra bloques en pago', async () => {
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() =>
      emit([
        appt({
          startTime: '19:00',
          status: 'awaiting_payment',
          paymentDeadline: new Date(NOW.getTime() + 60_000),
        }),
      ]),
    );
    expect(screen.getByText(/Reservando/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Todos 0' })).toBeInTheDocument();
  });

  it('cambia de día', async () => {
    renderAgenda();
    await userEvent.click(await screen.findByRole('button', { name: /25 de noviembre/ }));
    expect(screen.getByRole('tab', { name: 'Todos 0' })).toBeInTheDocument();
    expect(screen.getAllByText('Libre')).toHaveLength(7);
  });

  it('antes de la hora "Finalizar y cobrar" está deshabilitado con la hora', async () => {
    renderAgenda();
    const card = await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    expect(within(card).getByRole('button', { name: 'Finalizar y cobrar' })).toBeDisabled();
    expect(within(card).getByText('Disponible desde las 17:00.')).toBeInTheDocument();
  });

  it('cobra el saldo con método obligatorio y avisa', async () => {
    api.complete.mockResolvedValue({ stamps: 1, rewardEarned: false });
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() => emit([appt({ startTime: '15:00', clientNote: 'Poco arriba' })]));
    const card = screen.getByRole('article', { name: /15:00 Juan Pérez/ });
    await userEvent.click(within(card).getByRole('button', { name: 'Finalizar y cobrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Cobro de turno' });
    expect(within(sheet).getByText('Bs 40')).toBeInTheDocument();
    expect(within(sheet).getByText('Poco arriba')).toBeInTheDocument();
    expect(await within(sheet).findByText('Fade medio')).toBeInTheDocument();
    const confirm = within(sheet).getByRole('button', { name: 'Confirmar cobro' });
    expect(confirm).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Pagar en caja' }));
    await userEvent.click(confirm);
    expect(api.complete).toHaveBeenCalledWith('15:00', 'caja');
    expect(await screen.findByRole('status')).toHaveTextContent('suma un corte');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cobrar antes de tiempo libera el bloque: aviso, la cita queda y el bloque admite walk-in', async () => {
    api.complete.mockResolvedValue({ stamps: 1, rewardEarned: false, released: true });
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() => emit([appt({ startTime: '15:00' })]));
    const card = screen.getByRole('article', { name: /15:00 Juan Pérez/ });
    await userEvent.click(within(card).getByRole('button', { name: 'Finalizar y cobrar' }));
    const sheet = await screen.findByRole('dialog', { name: 'Cobro de turno' });
    await userEvent.click(within(sheet).getByRole('radio', { name: 'QR / Banco' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirmar cobro' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'quedó libre para un nuevo cliente',
    );
    act(() => emit([appt({ startTime: '15:00', status: 'completed', slotReleased: true })]));
    expect(screen.getByRole('article', { name: /15:00 Juan Pérez/ })).toHaveTextContent(
      'Finalizado',
    );
    expect(
      screen.getByRole('button', { name: 'Registrar walk-in a las 15:00' }),
    ).toBeInTheDocument();
  });

  it('"Ver ficha" de una finalizada muestra la calificación del cliente', async () => {
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() =>
      emit([
        appt({
          startTime: '14:00',
          status: 'completed',
          rating: { stars: 4, highlights: ['Puntualidad'], comment: 'Muy buen corte' },
        }),
        appt({ startTime: '16:00', status: 'completed', clientName: 'Ana' }),
      ]),
    );
    const rated = screen.getByRole('article', { name: /14:00 Juan Pérez/ });
    await userEvent.click(within(rated).getByRole('button', { name: 'Ver ficha' }));
    let sheet = await screen.findByRole('dialog', { name: 'Ficha del cliente' });
    const rating = within(sheet).getByRole('region', { name: 'Calificación del cliente' });
    expect(within(rating).getByRole('img', { name: '4 de 5 estrellas' })).toBeInTheDocument();
    expect(within(rating).getByText('Puntualidad')).toBeInTheDocument();
    expect(within(rating).getByText(/Muy buen corte/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    const pending = screen.getByRole('article', { name: /16:00 Ana/ });
    await userEvent.click(within(pending).getByRole('button', { name: 'Ver ficha' }));
    sheet = await screen.findByRole('dialog', { name: 'Ficha del cliente' });
    expect(within(sheet).getByText('El cliente aún no calificó este corte.')).toBeInTheDocument();
  });

  it('marca "no se presentó" con confirmación', async () => {
    api.noShow.mockResolvedValue(undefined);
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() => emit([appt({ startTime: '15:00' })]));
    await userEvent.click(screen.getByRole('button', { name: 'Finalizar y cobrar' }));
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('button', { name: 'El cliente no se presentó' }));
    expect(within(sheet).getByText(/Pierde su adelanto de Bs 10/)).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Sí, no se presentó' }));
    expect(api.noShow).toHaveBeenCalledWith('15:00');
    expect(await screen.findByRole('status')).toHaveTextContent('No se presentó');
  });

  it('muestra el error del servidor en la hoja', async () => {
    api.complete.mockRejectedValue(new Error('Esta cita ya no está pendiente.'));
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() => emit([appt({ startTime: '15:00' })]));
    await userEvent.click(screen.getByRole('button', { name: 'Finalizar y cobrar' }));
    const sheet = await screen.findByRole('dialog');
    await userEvent.click(within(sheet).getByRole('radio', { name: 'QR / Banco' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirmar cobro' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('ya no está pendiente');
  });

  it('"Ver ficha" muestra la ficha técnica del cliente', async () => {
    renderAgenda();
    const card = await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    await userEvent.click(within(card).getByRole('button', { name: 'Ver ficha' }));
    const sheet = await screen.findByRole('dialog', { name: 'Ficha del cliente' });
    expect(await within(sheet).findByText('Fade medio')).toBeInTheDocument();
    expect(within(sheet).getByText('#GZ-AB12')).toBeInTheDocument();
    expect(within(sheet).getByText('Juan Pérez')).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: /\+591 71234567/ })).toHaveAttribute(
      'href',
      'tel:+59171234567',
    );
    expect(api.file).toHaveBeenCalledWith('17:00');
  });

  it('registra un walk-in en un bloque libre de hoy', async () => {
    api.listServices.mockResolvedValue([
      { id: 'fade', name: 'Fade', active: true },
      { id: 'barba', name: 'Barba', active: true },
    ] as never);
    api.walkIn.mockResolvedValue({ appointmentId: 'w1', linked: true });
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    // 14:00 terminó; 15:00 sigue en curso y admite walk-in.
    expect(screen.queryByRole('button', { name: /walk-in a las 14:00/ })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Registrar walk-in a las 15:00' }));
    const sheet = await screen.findByRole('dialog', { name: 'Registrar walk-in' });
    // Solo los servicios que ofrece; con uno solo queda elegido.
    expect(within(sheet).getByRole('radio', { name: /Fade/ })).toBeChecked();
    expect(within(sheet).queryByRole('radio', { name: /Barba/ })).toBeNull();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Registrar walk-in' }));
    expect(within(sheet).getByText('Escribe entre 3 y 60 caracteres.')).toBeInTheDocument();
    expect(api.walkIn).not.toHaveBeenCalled();
    await userEvent.type(within(sheet).getByLabelText(/Nombre del cliente/), 'Carlos Rojas');
    await userEvent.type(within(sheet).getByLabelText(/celular/), '71234567');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Registrar walk-in' }));
    expect(api.walkIn).toHaveBeenCalledWith({
      date: '2026-11-24',
      startTime: '15:00',
      serviceId: 'fade',
      clientName: 'Carlos Rojas',
      phone: '+59171234567',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Walk-in registrado');
  });

  it('la cita walk-in se marca y no tiene adelanto', async () => {
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() =>
      emit([
        appt({ startTime: '16:00', source: 'walk_in', depositStatus: 'waived', depositAmount: 0 }),
      ]),
    );
    const card = await screen.findByRole('article', { name: /16:00/ });
    expect(within(card).getByText('Walk-in')).toBeInTheDocument();
    expect(within(card).getByText('Sin adelanto')).toBeInTheDocument();
  });

  it('cancela una cita pendiente confirmando la devolución en físico', async () => {
    api.cancel.mockResolvedValue({ refundedAmount: 10 });
    renderAgenda();
    const card = await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    await userEvent.click(within(card).getByRole('button', { name: 'Cancelar cita' }));
    const sheet = await screen.findByRole('dialog', { name: 'Cancelar cita' });
    const confirm = within(sheet).getByRole('button', { name: 'Confirmar cancelación' });
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Salud' }));
    expect(confirm).toBeDisabled();
    expect(within(sheet).getByText(/Devuélveselo en físico/)).toBeInTheDocument();
    await userEvent.click(
      within(sheet).getByRole('checkbox', { name: /Devolveré el adelanto de Bs 10/ }),
    );
    await userEvent.click(confirm);
    expect(api.cancel).toHaveBeenCalledWith({
      appointmentId: '17:00',
      reason: 'Salud',
      depositReturned: true,
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Recuerda devolver Bs 10');
  });

  it('walk-in sin adelanto: se cancela sin confirmar devolución', async () => {
    api.cancel.mockResolvedValue({ refundedAmount: 0 });
    renderAgenda();
    await screen.findByRole('tab', { name: 'Todos 3' });
    act(() =>
      emit([
        appt({ startTime: '16:00', source: 'walk_in', depositStatus: 'waived', depositAmount: 0 }),
      ]),
    );
    const card = await screen.findByRole('article', { name: /16:00/ });
    await userEvent.click(within(card).getByRole('button', { name: 'Cancelar cita' }));
    const sheet = await screen.findByRole('dialog', { name: 'Cancelar cita' });
    expect(
      within(sheet).getByText('Esta cita no tiene adelanto que devolver.'),
    ).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Cierre de la barbería' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Confirmar cancelación' }));
    expect(await screen.findByRole('status')).toHaveTextContent('El horario quedó libre');
  });

  it('pago por verificar: aviso, referencia y Confirmar / Rechazar', async () => {
    api.review.mockResolvedValue(undefined);
    renderAgenda();
    await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    act(() =>
      emit([
        appt({
          startTime: '19:00',
          status: 'payment_review',
          depositStatus: 'pending',
          clientName: 'Rosa',
          paymentReport: { reference: 'OP-77', receiptPath: null, reportedAt: null },
        }),
      ]),
    );
    expect(screen.getByText('Tienes 1 pago por verificar.')).toBeInTheDocument();
    const card = screen.getByRole('article', { name: /19:00 Rosa/ });
    expect(within(card).getByText('Por verificar')).toBeInTheDocument();
    const panel = within(card).getByRole('region', { name: 'Pago por verificar' });
    expect(panel).toHaveTextContent('OP-77');
    expect(panel).toHaveTextContent('Sin foto del comprobante.');
    await userEvent.click(within(panel).getByRole('button', { name: 'Confirmar pago' }));
    expect(api.review).toHaveBeenCalledWith('19:00', true);
    await userEvent.click(within(panel).getByRole('button', { name: 'Rechazar' }));
    await userEvent.click(within(panel).getByRole('button', { name: 'Sí, rechazar' }));
    expect(api.review).toHaveBeenCalledWith('19:00', false);
  });

  it('cita para 2 personas: nota del cupón y bloque siguiente "Continúa" (cupones)', async () => {
    renderAgenda();
    await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    act(() =>
      emit([
        appt({
          startTime: '19:00',
          clientName: 'Rosa',
          price: 70,
          coupon: { code: 'GRIZZLY2X70', type: 'pair', label: '2 personas', price: 70 },
          extraSlots: ['20:00'],
        }),
      ]),
    );
    const card = screen.getByRole('article', { name: /19:00 Rosa/ });
    expect(within(card).getByText(/2 personas · 19:00 – 21:00/)).toBeInTheDocument();
    expect(screen.getByText('Continúa: Rosa (2 personas)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Registrar walk-in a las 20:00' })).toBeNull();
  });

  it('bloquea y desbloquea un horario de un día futuro y muestra error si falla', async () => {
    renderAgenda();
    await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    // Seleccionar mañana (miércoles 25)
    await userEvent.click(screen.getByRole('button', { name: /25 de noviembre/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Bloquear las 16:00' }));
    expect(api.blockHour).toHaveBeenCalledWith('mateo-silva', '2026-11-25', '16:00');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Bloqueaste las 16:00 del 2026-11-25.',
    );
    act(() =>
      emitSlots([
        {
          barberId: 'mateo-silva',
          date: '2026-11-25',
          startTime: '16:00',
          status: 'blocked',
          heldUntil: null,
          appointmentId: '',
        },
      ]),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Desbloquear las 16:00' }));
    expect(api.unblockHour).toHaveBeenCalledWith('mateo-silva', '2026-11-25', '16:00');

    api.blockHour.mockRejectedValueOnce(
      new Error('Ese horario ya tiene una cita activa; no se puede bloquear.'),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Bloquear las 18:00' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/cita activa/);
  });

  it('cuenta sin barbero vinculado', async () => {
    api.listBarbers.mockResolvedValue([]);
    renderAgenda();
    expect(await screen.findByText('Tu cuenta no está vinculada a un barbero')).toBeInTheDocument();
  });

  it('muestra 7 días anteriores con Hoy seleccionado y permite buscar un rango de fechas', async () => {
    renderAgenda();
    await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    // Inicia en Hoy (24 de noviembre) pero incluye 7 días anteriores (desde el 17).
    expect(screen.getByRole('button', { name: /Hoy, martes, 24 de noviembre/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /17 de noviembre/ })).toBeInTheDocument();

    // Al seleccionar ayer (23 de noviembre), no ofrece Bloquear ni Walk-in.
    await userEvent.click(screen.getByRole('button', { name: /23 de noviembre/ }));
    expect(screen.queryByRole('button', { name: /Bloquear las/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Registrar walk-in/ })).toBeNull();

    // Buscar rango personalizado.
    await userEvent.click(screen.getByRole('button', { name: /Buscar fechas/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Últimos 7 días' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ver rango' }));
    expect(await screen.findByText(/Mostrando del/)).toBeInTheDocument();
    expect(api.watch).toHaveBeenLastCalledWith(
      'mateo-silva',
      expect.arrayContaining(['2026-11-17', '2026-11-23']),
      expect.any(Function),
      expect.any(Function),
    );
  });

  it('muestra aviso no invasivo de citas pasadas sin finalizar y permite navegar entre días', async () => {
    renderAgenda();
    await screen.findByRole('article', { name: /17:00 Juan Pérez/ });
    act(() =>
      emit([
        appt({ id: 'ayer-1', date: '2026-11-22', startTime: '15:00', clientName: 'Carlos' }),
        appt({ id: 'ayer-2', date: '2026-11-23', startTime: '16:00', clientName: 'Luis' }),
        appt({ id: 'hoy-1', date: '2026-11-24', startTime: '17:00' }),
      ]),
    );

    expect(
      await screen.findByText('Tienes 2 citas de días anteriores sin finalizar.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /22 de noviembre/ })).toHaveTextContent('1 pend.');

    await userEvent.click(screen.getByRole('button', { name: 'Revisar' }));
    expect(screen.getByRole('button', { name: /22 de noviembre/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Pendientes 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('article', { name: /15:00 Carlos/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByRole('button', { name: /23 de noviembre/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('article', { name: /16:00 Luis/ })).toBeInTheDocument();
  });
});
