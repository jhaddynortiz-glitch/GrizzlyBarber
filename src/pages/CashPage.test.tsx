import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';
import type { Appointment, Barber } from '@/types';

const api = vi.hoisted(() => ({
  watch:
    vi.fn<
      (
        barberId: string,
        range: { from: string; to: string },
        onChange: (list: Appointment[]) => void,
        onError: (error: Error) => void,
      ) => () => void
    >(),
  listServices: vi.fn(() => Promise.resolve([])),
  listBarbers: vi.fn(),
  getShop: vi.fn(),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/cashService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/cashService')>()),
  watchBarberCash: api.watch,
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

const { default: CashPage } = await import('./CashPage');

const NOW = new Date(2026, 10, 24, 15, 30); // martes 24
const barber = { id: 'mateo', userId: 'u-b', name: 'Mateo', offerings: {} } as unknown as Barber;
const appt = (over: Partial<Appointment>) =>
  ({
    id: over.date ?? 'a',
    status: 'completed',
    date: '2026-11-24',
    serviceName: 'Fade',
    price: 100,
    depositAmount: 20,
    depositStatus: 'paid',
    balancePaymentMethod: 'qr',
    ...over,
  }) as Appointment;
let emit: (list: Appointment[]) => void = () => undefined;

function renderPage() {
  const router = createMemoryRouter([{ path: '/barbero/caja', element: <CashPage /> }], {
    initialEntries: ['/barbero/caja'],
  });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  useSession.setState({
    status: 'signed-in',
    user: { uid: 'u-b', displayName: 'Mateo', email: null },
    role: 'barber',
  });
  api.listBarbers.mockResolvedValue([barber]);
  api.getShop.mockResolvedValue({ name: 'G', address: 'x', city: 'LP', barberSharePercent: 60 });
  api.watch.mockImplementation((_id, _range, onChange) => {
    emit = onChange;
    queueMicrotask(() =>
      onChange([
        appt({ id: '1' }),
        appt({ id: '2', serviceName: 'Barba', price: 50, balancePaymentMethod: 'caja' }),
        appt({ id: '3', date: '2026-11-20', price: 80 }),
        appt({ id: '4', status: 'cancelled' }),
      ]),
    );
    return () => undefined;
  });
});
afterEach(() => vi.useRealTimers());

describe('Caja y cuentas', () => {
  it('semana actual: totales, métodos y detalle con neto', async () => {
    renderPage();
    expect(await screen.findByRole('region', { name: 'Total ganado' })).toHaveTextContent('150 Bs');
    expect(api.watch).toHaveBeenCalledWith(
      'mateo',
      { from: '2026-11-01', to: '2026-11-30' },
      expect.any(Function),
      expect.any(Function),
    );
    expect(screen.getByRole('region', { name: 'Total cortes' })).toHaveTextContent('2');
    // QR: 20 + 80 + 20 = 120; efectivo: 30.
    expect(screen.getByText('QR / Transferencia').closest('li')).toHaveTextContent(
      '80% del volumen',
    );
    expect(screen.getByText('Efectivo en Mano').closest('li')).toHaveTextContent('30 Bs');
    const row = screen.getByText(/2 cortes · Fade, Barba/).closest('li')!;
    expect(row).toHaveTextContent('+150 Bs');
    expect(row).toHaveTextContent('Neto 90 Bs');
    expect(screen.getByText('1 día activo')).toBeInTheDocument();
  });

  it('mes y día cambian el periodo', async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Total ganado' });
    await userEvent.click(screen.getByRole('radio', { name: 'Mes' }));
    expect(screen.getByRole('region', { name: 'Total ganado' })).toHaveTextContent('230 Bs');
    expect(screen.getByText('2 días activos')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Día' }));
    await userEvent.click(screen.getByRole('button', { name: /20 de noviembre/ }));
    expect(screen.getByRole('region', { name: 'Total ganado' })).toHaveTextContent('80 Bs');
    expect(screen.getByRole('button', { name: /20 de noviembre/ })).toHaveAccessibleName(
      /con cortes/,
    );
  });

  it('periodo sin cortes y mes siguiente deshabilitado', async () => {
    renderPage();
    await screen.findByRole('region', { name: 'Total ganado' });
    expect(screen.getByRole('button', { name: 'Mes siguiente' })).toBeDisabled();
    act(() => emit([]));
    expect(screen.getByText('Aún no tienes cortes cobrados en este periodo.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    expect(api.watch).toHaveBeenLastCalledWith(
      'mateo',
      // Semana del 1 de octubre: lunes 28 de septiembre.
      { from: '2026-09-28', to: '2026-10-31' },
      expect.any(Function),
      expect.any(Function),
    );
    expect(
      within(screen.getByRole('region', { name: 'Calendario' })).getByText(/Octubre 2026/),
    ).toBeInTheDocument();
  });
});
