import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminBookingRow, AdminBookingsPage as Page } from '@/services/adminBookingsService';

const api = vi.hoisted(() => ({
  fetchAdminBookings: vi.fn(),
  markRefundDone: vi.fn(),
  invalidateAdminBookings: vi.fn(),
}));
vi.mock('@/services/adminBookingsService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...api,
}));
const agenda = vi.hoisted(() => ({ reviewPayment: vi.fn() }));
vi.mock('@/services/agendaService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...agenda,
}));
vi.mock('@/services/bookingService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  receiptUrl: vi.fn(() => Promise.resolve('https://comprobante')),
}));

const { default: AdminBookingsPage, SEARCH_DELAY_MS } = await import('./AdminBookingsPage');

const row = (over: Partial<AdminBookingRow> & Pick<AdminBookingRow, 'id'>): AdminBookingRow => ({
  code: '#GB-K7P2Q',
  date: '2026-12-20',
  startTime: '10:00',
  serviceName: 'Corte clásico',
  price: 50,
  depositAmount: 10,
  depositStatus: 'paid',
  status: 'confirmed',
  clientName: 'Carlos Méndez',
  barberName: 'Luis Peña',
  source: 'booking',
  coupon: null,
  paymentReport: null,
  cancellation: null,
  ...over,
});

const review = row({
  id: 'r1',
  code: '#GB-REV01',
  clientName: 'Ana Ríos',
  status: 'payment_review',
  depositStatus: 'pending',
  paymentReport: { reference: 'OP-123', receiptPath: 'receipts/u1/r1', reportedAt: null },
  coupon: { code: 'PAR', label: '2 personas' },
});
const refund = row({
  id: 'f1',
  code: '#GB-DEV01',
  clientName: 'Jorge Paredes',
  status: 'cancelled',
  depositStatus: 'refund_pending',
  cancellation: { reason: 'Viaje', by: 'client', hoursBefore: 5, released: false },
});

const page = (over: Partial<Page> = {}): Page => ({
  items: [review, refund],
  nextCursor: null,
  counts: { paymentReview: 1, refundPending: 1 },
  ...over,
});

function renderAt(path = '/admin/reservas') {
  const router = createMemoryRouter([{ path: '/admin/reservas', element: <AdminBookingsPage /> }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  api.fetchAdminBookings.mockReset().mockResolvedValue(page());
  api.markRefundDone.mockReset().mockResolvedValue(undefined);
  api.invalidateAdminBookings.mockReset();
  agenda.reviewPayment.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe('Reservas del panel (reservas-y-cancelaciones)', () => {
  it('abre en Incidencias con su conteo y muestra las tarjetas', async () => {
    renderAt();
    const ana = await screen.findByRole('listitem', { name: /Cita #GB-REV01 de Ana Ríos/ });
    expect(api.fetchAdminBookings).toHaveBeenCalledWith({
      query: '',
      filter: 'incidents',
      cursor: '',
    });
    expect(screen.getByRole('button', { name: 'Incidencias (2)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(ana).getByText('Por verificar')).toBeInTheDocument();
    expect(within(ana).getByText('Barbero: Luis Peña')).toBeInTheDocument();
    expect(within(ana).getByText('Cupón PAR · 2 personas')).toBeInTheDocument();
    expect(within(ana).getByText('Adelanto por verificar · Bs 10')).toBeInTheDocument();
    expect(within(ana).getByText('OP-123')).toBeInTheDocument();
    expect(within(ana).getByRole('button', { name: /Ver comprobante/ })).toBeInTheDocument();

    const jorge = screen.getByRole('listitem', { name: /Jorge Paredes/ });
    expect(within(jorge).getByText('Cancelada')).toBeInTheDocument();
    expect(within(jorge).getByText('Devolución pendiente · Bs 10')).toBeInTheDocument();
    expect(
      within(jorge).getByText('Cancelada por el cliente · 5 h antes · Viaje'),
    ).toBeInTheDocument();
  });

  it('cambia de filtro y lo guarda en la URL', async () => {
    const user = userEvent.setup();
    const router = renderAt();
    await screen.findByText('Ana Ríos');
    await user.click(screen.getByRole('button', { name: 'Canceladas' }));
    expect(api.fetchAdminBookings).toHaveBeenLastCalledWith({
      query: '',
      filter: 'cancelled',
      cursor: '',
    });
    expect(router.state.location.search).toBe('?filtro=canceladas');
    await user.click(screen.getByRole('button', { name: 'No-show' }));
    expect(router.state.location.search).toBe('?filtro=no-show');
    await user.click(screen.getByRole('button', { name: /Incidencias/ }));
    expect(router.state.location.search).toBe('');
  });

  it('abre con el filtro de la URL', async () => {
    renderAt('/admin/reservas?filtro=todas');
    await screen.findByText('Ana Ríos');
    expect(api.fetchAdminBookings).toHaveBeenCalledWith({ query: '', filter: 'all', cursor: '' });
  });

  it('busca en el servidor después de la espera', async () => {
    const user = userEvent.setup();
    renderAt();
    await screen.findByText('Ana Ríos');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.type(screen.getByPlaceholderText('Buscar #GB-, cliente o barbero…'), 'gb-rev');
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS));
    expect(api.fetchAdminBookings).toHaveBeenLastCalledWith({
      query: 'gb-rev',
      filter: 'incidents',
      cursor: '',
    });
  });

  it('confirma el pago como admin y recarga', async () => {
    const user = userEvent.setup();
    renderAt();
    const ana = await screen.findByRole('listitem', { name: /Ana Ríos/ });
    api.fetchAdminBookings.mockResolvedValue(
      page({ items: [refund], counts: { paymentReview: 0, refundPending: 1 } }),
    );
    await user.click(within(ana).getByRole('button', { name: /Confirmar pago/ }));
    expect(agenda.reviewPayment).toHaveBeenCalledWith('r1', true, true);
    expect(await screen.findByRole('button', { name: 'Incidencias (1)' })).toBeInTheDocument();
    expect(api.invalidateAdminBookings).toHaveBeenCalled();
    expect(screen.queryByText('Ana Ríos')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Pago revisado.');
  });

  it('rechaza el pago como admin tras confirmar', async () => {
    const user = userEvent.setup();
    renderAt();
    const ana = await screen.findByRole('listitem', { name: /Ana Ríos/ });
    await user.click(within(ana).getByRole('button', { name: /Rechazar/ }));
    await user.click(within(ana).getByRole('button', { name: 'Sí, rechazar' }));
    expect(agenda.reviewPayment).toHaveBeenCalledWith('r1', false, true);
  });

  it('marca la devolución como hecha después de confirmar', async () => {
    const user = userEvent.setup();
    renderAt();
    const jorge = await screen.findByRole('listitem', { name: /Jorge Paredes/ });
    await user.click(within(jorge).getByRole('button', { name: /Marcar devolución como hecha/ }));
    const sheet = await screen.findByRole('dialog', { name: '¿Ya devolviste el adelanto?' });
    expect(sheet).toHaveTextContent('devolvió Bs 10 a Jorge Paredes');

    await user.click(within(sheet).getByRole('button', { name: 'Cancelar' }));
    expect(api.markRefundDone).not.toHaveBeenCalled();

    await user.click(within(jorge).getByRole('button', { name: /Marcar devolución como hecha/ }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Sí, marcar como devuelta',
      }),
    );
    expect(api.markRefundDone).toHaveBeenCalledWith('f1');
    expect(await screen.findByText('Devolución registrada.')).toBeInTheDocument();
    expect(api.fetchAdminBookings).toHaveBeenCalledTimes(2);
  });

  it('muestra el error de la devolución sin cerrar la hoja', async () => {
    api.markRefundDone.mockRejectedValue(new Error('Esta cita no tiene una devolución pendiente.'));
    const user = userEvent.setup();
    renderAt();
    const jorge = await screen.findByRole('listitem', { name: /Jorge Paredes/ });
    await user.click(within(jorge).getByRole('button', { name: /Marcar devolución como hecha/ }));
    const sheet = await screen.findByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: 'Sí, marcar como devuelta' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Esta cita no tiene una devolución pendiente.',
    );
  });

  it('Ver más agrega la página siguiente', async () => {
    api.fetchAdminBookings
      .mockResolvedValueOnce(page({ items: [review], nextCursor: 'r1' }))
      .mockResolvedValueOnce(page({ items: [refund], nextCursor: null }));
    const user = userEvent.setup();
    renderAt();
    await screen.findByText('Ana Ríos');
    await user.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText('Jorge Paredes')).toBeInTheDocument();
    expect(screen.getByText('Ana Ríos')).toBeInTheDocument();
    expect(api.fetchAdminBookings).toHaveBeenLastCalledWith({
      query: '',
      filter: 'incidents',
      cursor: 'r1',
    });
    expect(screen.queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });

  it('vacío sin incidencias', async () => {
    api.fetchAdminBookings.mockResolvedValueOnce(
      page({ items: [], counts: { paymentReview: 0, refundPending: 0 } }),
    );
    renderAt();
    expect(await screen.findByText('Sin incidencias pendientes.')).toBeInTheDocument();
  });

  it('error con Reintentar', async () => {
    api.fetchAdminBookings
      .mockRejectedValueOnce(new Error('No pudimos cargar las reservas. Intenta de nuevo.'))
      .mockResolvedValueOnce(page());
    const user = userEvent.setup();
    renderAt();
    expect(
      await screen.findByText('No pudimos cargar las reservas. Intenta de nuevo.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Reintentar/ }));
    expect(await screen.findByText('Ana Ríos')).toBeInTheDocument();
  });

  it('mientras carga muestra el esqueleto', () => {
    api.fetchAdminBookings.mockReturnValue(new Promise(() => {}));
    renderAt();
    expect(screen.getByLabelText('Cargando reservas')).toHaveAttribute('aria-busy', 'true');
  });

  it('Actualizar descarta lo guardado y vuelve a pedir la primera página', async () => {
    const user = userEvent.setup();
    renderAt();
    await screen.findByText('Ana Ríos');
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(api.invalidateAdminBookings).toHaveBeenCalledTimes(1);
    await screen.findByText('Ana Ríos');
    expect(api.fetchAdminBookings).toHaveBeenCalledTimes(2);
    expect(api.fetchAdminBookings).toHaveBeenLastCalledWith({
      query: '',
      filter: 'incidents',
      cursor: '',
    });
  });

  it('Ver más con la lista cambiada muestra el aviso y deja la lista', async () => {
    api.fetchAdminBookings
      .mockResolvedValueOnce(page({ items: [review], nextCursor: 'r1' }))
      .mockRejectedValueOnce(new Error('La lista cambió. Pulsa Actualizar.'));
    const user = userEvent.setup();
    renderAt();
    await screen.findByText('Ana Ríos');
    await user.click(screen.getByRole('button', { name: 'Ver más' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La lista cambió. Pulsa Actualizar.',
    );
    expect(screen.getByText('Ana Ríos')).toBeInTheDocument();
  });
});
