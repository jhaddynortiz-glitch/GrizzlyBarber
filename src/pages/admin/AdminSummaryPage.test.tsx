import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminSummary } from '@/services/adminSummaryService';

const service = vi.hoisted(() => ({ getAdminSummary: vi.fn() }));
vi.mock('@/services/adminSummaryService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminSummary: service.getAdminSummary,
}));

const { default: AdminSummaryPage } = await import('./AdminSummaryPage');

const summary: AdminSummary = {
  period: { from: '2026-12-01', to: '2026-12-31' },
  previous: { from: '2026-11-01', to: '2026-11-30' },
  total: 1150,
  previousTotal: 1000,
  change: 15,
  cuts: 20,
  appCuts: 16,
  walkInCuts: 4,
  averageTicket: 58,
  qr: 690,
  cash: 460,
  qrPercent: 60,
  cashPercent: 40,
  cancelled: 3,
  noShows: 1,
  weeks: [
    { label: 'Sem 1', from: '2026-12-01', to: '2026-12-06', total: 300, cuts: 5 },
    { label: 'Sem 2', from: '2026-12-07', to: '2026-12-13', total: 850, cuts: 15 },
  ],
  bestWeek: 1,
  barbers: [
    {
      barberId: 'luis',
      name: 'Luis Gabriel',
      total: 700,
      percent: 61,
      cuts: 12,
      rating: 4.9,
      averagePrice: 58,
    },
    { barberId: 'ana', name: 'Ana', total: 0, percent: 0, cuts: 0, rating: 0, averagePrice: 0 },
  ],
  activeDates: ['2026-12-02', '2026-12-10'],
};

function renderAt(path = '/admin') {
  const router = createMemoryRouter([{ path: '/admin', element: <AdminSummaryPage /> }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 16, 10));
  service.getAdminSummary.mockReset().mockResolvedValue(summary);
});
afterEach(() => vi.useRealTimers());

describe('Resumen · Caja', () => {
  it('por defecto pide el mes actual y muestra la entrada en bruto', async () => {
    renderAt();
    const card = await screen.findByRole('region', { name: 'Entrada en bruto' });
    expect(service.getAdminSummary).toHaveBeenCalledWith({
      mode: 'month',
      anchor: '2026-12-16',
      month: '2026-12',
    });
    expect(screen.getByRole('tab', { name: 'Caja' })).toHaveAttribute('aria-selected', 'true');
    expect(card).toHaveTextContent('Entrada en bruto · Diciembre');
    expect(card).toHaveTextContent('+15% vs Nov');
    expect(card).toHaveTextContent('1.150 Bs');
    expect(card).toHaveTextContent('20 cortes cobrados · Promedio 58 Bs por cliente');
    expect(card).toHaveTextContent('QR (60%): 690 Bs');
    expect(card).toHaveTextContent('Efec. (40%): 460 Bs');
  });

  it('tarjetas, semanas y rendimiento por barbero', async () => {
    renderAt();
    expect(await screen.findByRole('region', { name: 'Cortes' })).toHaveTextContent(
      '2016 app · 4 local',
    );
    expect(screen.getByRole('region', { name: 'Canceladas' })).toHaveTextContent('31 no llegó');
    expect(screen.getByText('Mejor: Sem 2 (850 Bs)')).toBeInTheDocument();
    expect(screen.getByLabelText('Sem 2: 850 Bs, 15 cortes')).toBeInTheDocument();
    const barbers = screen.getByRole('region', { name: 'Rendimiento por barbero' });
    const rows = within(barbers).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Luis Gabriel700 Bs 61%');
    expect(rows[0]).toHaveTextContent('12 cortes · 4.9');
    expect(rows[1]).toHaveTextContent('sin valoraciones');
  });

  it('el periodo y el día elegido cambian la consulta; los días con cortes llevan marca', async () => {
    renderAt();
    await screen.findByRole('region', { name: 'Entrada en bruto' });
    expect(screen.getByRole('button', { name: /10 de diciembre, con cortes/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Semana' }));
    expect(service.getAdminSummary).toHaveBeenLastCalledWith({
      mode: 'week',
      anchor: '2026-12-16',
      month: '2026-12',
    });
    await userEvent.click(screen.getByRole('button', { name: /^jueves, 3 de diciembre/ }));
    expect(service.getAdminSummary).toHaveBeenLastCalledWith({
      mode: 'week',
      anchor: '2026-12-03',
      month: '2026-12',
    });
    expect(screen.getByRole('button', { name: /^sábado, 19 de diciembre/ })).toBeDisabled();
  });

  it('sin variación si el periodo anterior no tuvo ingresos; estado vacío', async () => {
    service.getAdminSummary.mockResolvedValue({
      ...summary,
      total: 0,
      cuts: 0,
      change: null,
      barbers: [],
    });
    renderAt();
    expect(await screen.findByText('Sin cortes cobrados en este periodo.')).toBeInTheDocument();
    expect(screen.queryByText(/vs Nov/)).not.toBeInTheDocument();
    expect(screen.getByText('No hay barberos activos.')).toBeInTheDocument();
  });

  it('error con reintento', async () => {
    service.getAdminSummary
      .mockRejectedValueOnce(new Error('No pudimos cargar el resumen. Intenta de nuevo.'))
      .mockResolvedValue(summary);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderAt();
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el resumen.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('region', { name: 'Entrada en bruto' })).toBeInTheDocument();
  });

  it('Conversión y Demanda quedan en construcción y cambian la URL', async () => {
    const router = renderAt();
    await userEvent.click(screen.getByRole('tab', { name: 'Conversión' }));
    expect(router.state.location.search).toBe('?tab=conversion');
    expect(screen.getByText('[admin] resumen-conversion')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Caja' }));
    expect(router.state.location.search).toBe('');
  });

  it('abre directo en Demanda con ?tab=demanda', () => {
    renderAt('/admin?tab=demanda');
    expect(screen.getByText('[admin] resumen-demanda')).toBeInTheDocument();
  });
});
