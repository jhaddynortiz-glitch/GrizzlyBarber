import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminConversion } from '@/services/adminConversionService';
import type { AdminDemand } from '@/services/adminDemandService';
import type { AdminSummary } from '@/services/adminSummaryService';

const service = vi.hoisted(() => ({
  getAdminSummary: vi.fn(),
  getAdminConversion: vi.fn(),
  getAdminDemand: vi.fn(),
}));
vi.mock('@/services/adminSummaryService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminSummary: service.getAdminSummary,
}));
vi.mock('@/services/adminDemandService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminDemand: service.getAdminDemand,
}));
vi.mock('@/services/adminConversionService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getAdminConversion: service.getAdminConversion,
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

const conversion: AdminConversion = {
  period: { from: '2026-12-01', to: '2026-12-31' },
  visits: 2840,
  confirmed: 337,
  per100: 12,
  bookingRate: 11.9,
  funnel: [
    { label: 'Visitan la web', count: 2840, percent: 100, dropped: 0 },
    { label: 'Eligen servicio', count: 610, percent: 21, dropped: 2230 },
    { label: 'Eligen barbero', count: 495, percent: 81, dropped: 115 },
    { label: 'Eligen día y hora', count: 398, percent: 80, dropped: 97 },
    { label: 'Confirmadas', count: 337, percent: 85, dropped: 61 },
  ],
  qr: { attempts: 398, confirmed: 337, unpaid: 47, expired: 14 },
  services: [{ serviceId: 'gold', name: 'Gold Experience', views: 290, booked: 155, percent: 53 }],
  cancellations: {
    total: 21,
    percentOfAppointments: 6.8,
    byClient: 18,
    byBarber: 3,
    reasons: [
      { reason: 'Imprevisto personal', count: 9, percent: 43 },
      { reason: 'Imprevisto laboral', count: 12, percent: 57 },
    ],
  },
};

const cell = (percent: number | null) => ({
  available: percent === null ? 0 : 10,
  occupied: percent === null ? 0 : percent / 10,
  percent,
});
const demand: AdminDemand = {
  period: { from: '2026-12-01', to: '2026-12-16' },
  occupancy: {
    // Fila 09:00: L 20 %, M 50 %, X 90 %, J–D sin turnos; el resto, sin turnos.
    grid: Array.from({ length: 12 }, (_, r) =>
      Array.from({ length: 7 }, (_, c) => cell(r === 0 ? ([20, 50, 90][c] ?? null) : null)),
    ),
    weekdays: [1, 2, 3, 4, 5, 6, 0].map((weekday, i) => ({
      weekday,
      available: i < 3 ? 10 : 0,
      occupied: [2, 5, 9][i] ?? 0,
      free: [8, 5, 1][i] ?? 0,
      percent: [20, 50, 90][i] ?? null,
    })),
    available: 30,
  },
  slow: { weekdays: [1], hours: ['09:00'] },
  retention: {
    total: 20,
    recurring: 15,
    lapsed: 3,
    newClients: 2,
    frequencyDays: 26,
    almostReward: 4,
    cutsRequired: 5,
  },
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
  service.getAdminConversion.mockReset().mockResolvedValue(conversion);
  service.getAdminDemand.mockReset().mockResolvedValue(demand);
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

  it('Caja no pide la conversión; la pestaña Conversión cambia la URL y la pide', async () => {
    const router = renderAt();
    await screen.findByRole('region', { name: 'Entrada en bruto' });
    expect(service.getAdminConversion).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('tab', { name: 'Conversión' }));
    expect(router.state.location.search).toBe('?tab=conversion');
    expect(service.getAdminConversion).toHaveBeenCalledWith({
      mode: 'month',
      anchor: '2026-12-16',
      month: '2026-12',
    });
    await userEvent.click(screen.getByRole('tab', { name: 'Caja' }));
    expect(router.state.location.search).toBe('');
  });

  it('Conversión: tarjeta, embudo, pagos QR, servicios y cancelaciones', async () => {
    renderAt('/admin?tab=conversion');
    const card = await screen.findByRole('region', { name: 'Conversión de la web' });
    expect(card).toHaveTextContent('11,9% reserva');
    expect(card).toHaveTextContent('De cada 100 visitas, 12 reservan');
    expect(card).toHaveTextContent('2.840 visitas al Inicio → 337 citas confirmadas este mes');

    const funnel = screen.getByRole('region', { name: 'Embudo de conversión' });
    expect(within(funnel).getAllByRole('listitem')).toHaveLength(5);
    expect(funnel).toHaveTextContent('21% eligen servicio · 79% solo miran');
    expect(funnel).toHaveTextContent('85% pagan QR · 61 abandonan');
    expect(funnel).toHaveTextContent('337 (85%)5. Confirmadas');
  });

  it('si un paso queda en 0, no se inventa la caída del siguiente', async () => {
    service.getAdminConversion.mockResolvedValue({
      ...conversion,
      visits: 5,
      funnel: [
        { label: 'Visitan la web', count: 5, percent: 100, dropped: 0 },
        { label: 'Eligen servicio', count: 0, percent: 0, dropped: 5 },
        { label: 'Eligen barbero', count: 0, percent: 0, dropped: 0 },
        { label: 'Eligen día y hora', count: 0, percent: 0, dropped: 0 },
        { label: 'Confirmadas', count: 0, percent: 0, dropped: 0 },
      ],
    });
    renderAt('/admin?tab=conversion');
    const funnel = await screen.findByRole('region', { name: 'Embudo de conversión' });
    expect(funnel).toHaveTextContent('0% eligen servicio · 100% solo miran');
    expect(funnel).not.toHaveTextContent('sin cupo');
    expect(funnel).not.toHaveTextContent('pagan QR');

    expect(screen.getByText('398 intentos')).toBeInTheDocument();
    expect(screen.getByLabelText('Sin pagar: 47 (12%)')).toBeInTheDocument();
    expect(screen.getByText('155 / 290 (53%)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Crear cupón gancho/ })).toHaveAttribute(
      'href',
      '/admin/negocio?tab=cupones',
    );

    const cancel = screen.getByRole('region', { name: 'Motivos de cancelación' });
    expect(cancel).toHaveTextContent('6,8% de las citas');
    expect(cancel).toHaveTextContent('Imprevisto personal43% (9)');
    expect(cancel).toHaveTextContent('Canceló cliente: 18 (86%)');
    expect(cancel).toHaveTextContent('Barbero: 3 (14%)');
  });

  it('Conversión sin visitas ni datos: estados vacíos', async () => {
    service.getAdminConversion.mockResolvedValue({
      ...conversion,
      visits: 0,
      confirmed: 0,
      services: [],
      cancellations: { ...conversion.cancellations, total: 0, reasons: [] },
    });
    renderAt('/admin?tab=conversion');
    expect(
      await screen.findByText('Todavía no hay visitas medidas en este periodo.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/reserva$/)).not.toBeInTheDocument();
    expect(screen.getByText('Aún no hay servicios vistos en este periodo.')).toBeInTheDocument();
    const funnel = screen.getByRole('region', { name: 'Embudo de conversión' });
    expect(funnel).toHaveTextContent('Sin visitas medidas en este periodo.');
    expect(funnel).not.toHaveTextContent('%');
    expect(screen.getByText('Sin cancelaciones en este periodo.')).toBeInTheDocument();
  });

  it('Conversión con error y reintento', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.getAdminConversion
      .mockRejectedValueOnce(new Error('No pudimos cargar la conversión. Intenta de nuevo.'))
      .mockResolvedValue(conversion);
    renderAt('/admin?tab=conversion');
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar la conversión.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('region', { name: 'Conversión de la web' })).toBeInTheDocument();
  });

  it('Demanda: grilla con niveles, cupos, cupón con horas flojas y retención', async () => {
    renderAt('/admin?tab=demanda');
    const grid = await screen.findByRole('region', { name: /Ocupación por hora/ });
    expect(service.getAdminDemand).toHaveBeenCalledWith({
      mode: 'month',
      anchor: '2026-12-16',
      month: '2026-12',
    });
    expect(within(grid).getByLabelText('lunes 09:00: 20%')).toHaveClass('text-error');
    expect(within(grid).getByLabelText('martes 09:00: 50%')).toHaveClass('text-primary');
    expect(within(grid).getByLabelText('miércoles 09:00: 90%')).toHaveClass('text-success');
    expect(within(grid).getByLabelText('domingo 09:00: sin turnos')).toHaveTextContent('—');

    expect(screen.getByLabelText('L: 20% ocupado, 8 libres')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Crear cupón para horas flojas/ })).toHaveAttribute(
      'href',
      '/admin/negocio?tab=cupones&dias=1&horas=09:00',
    );

    const retention = screen.getByRole('region', { name: 'Retención de clientes' });
    expect(retention).toHaveTextContent('20 en total');
    expect(retention).toHaveTextContent('75%recurrentes');
    expect(retention).toHaveTextContent('Nuevos este mes2 (10%)');
    expect(retention).toHaveTextContent('Frecuencia prom.: cada 26 días');
    expect(retention).toHaveTextContent('4/5 sellos: 4');
  });

  it('Demanda sin turnos ni clientes y sin horas flojas', async () => {
    service.getAdminDemand.mockResolvedValue({
      ...demand,
      occupancy: { ...demand.occupancy, available: 0 },
      retention: { ...demand.retention, total: 0, frequencyDays: null },
    });
    renderAt('/admin?tab=demanda');
    expect(
      await screen.findByText('No hubo turnos disponibles en este periodo.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Todavía no hay clientes con cortes completados.')).toBeInTheDocument();
    expect(screen.getByText(/sin datos/)).toBeInTheDocument();
  });

  it('Demanda con error y reintento', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    service.getAdminDemand
      .mockRejectedValueOnce(new Error('No pudimos cargar la demanda. Intenta de nuevo.'))
      .mockResolvedValue(demand);
    renderAt('/admin?tab=demanda');
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar la demanda.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('region', { name: /Ocupación por hora/ })).toBeInTheDocument();
  });
});
