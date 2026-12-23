import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AdminClientDetail,
  AdminClientRow,
  AdminClientsPage as Page,
} from '@/services/adminClientsService';

const api = vi.hoisted(() => ({
  fetchAdminClients: vi.fn(),
  fetchAdminClient: vi.fn(),
  invalidateAdminClients: vi.fn(),
}));
vi.mock('@/services/adminClientsService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...api,
}));

const { AdminClientsError } = await import('@/services/adminClientsService');
const { default: AdminClientsPage, SEARCH_DELAY_MS } = await import('./AdminClientsPage');

const row = (over: Partial<AdminClientRow> & Pick<AdminClientRow, 'uid' | 'name'>) => ({
  memberCode: '#GZ-0412',
  phone: '+59171234567',
  cuts: 7,
  spent: 390,
  cancelled: 0,
  stamps: 2,
  rewards: 0,
  badge: 'stamps' as const,
  incomplete: false,
  ...over,
});

const page = (over: Partial<Page> = {}): Page => ({
  totals: { total: 486, newThisMonth: 38, returningPct: 64 },
  cutsRequired: 5,
  clients: [
    row({ uid: 'u1', name: 'Carlos Mendoza', rewards: 1, badge: 'rewards' }),
    row({ uid: 'u2', name: 'Andrés Flores', cancelled: 2, badge: 'cancelled', cuts: 2 }),
    row({
      uid: 'u3',
      name: 'Pedro Google',
      memberCode: null,
      phone: null,
      cuts: 0,
      spent: 0,
      badge: 'incomplete',
      incomplete: true,
    }),
  ],
  nextCursor: null,
  ...over,
});

const detail = (over: Partial<AdminClientDetail> = {}): AdminClientDetail => ({
  uid: 'u1',
  name: 'Carlos Mendoza',
  email: 'carlos@correo.com',
  phone: '+59171234567',
  memberCode: '#GZ-0412',
  provider: 'google',
  createdAt: '2026-10-03',
  incomplete: false,
  stats: { cuts: 7, spent: 390, cancelled: 0, lastVisit: '2026-12-12' },
  stamps: 2,
  cutsRequired: 5,
  rewards: 1,
  haircutProfile: { style: 'Mid Fade', beard: 'Perfilada' },
  appointmentsCount: 7,
  appointments: [
    {
      date: '2026-12-12',
      startTime: '10:00',
      serviceName: 'Gold Experience',
      barberName: 'Luis',
      price: 50,
      status: 'completed',
      stars: 5,
    },
  ],
  ...over,
});

beforeEach(() => {
  api.fetchAdminClients.mockReset().mockResolvedValue(page());
  api.fetchAdminClient.mockReset().mockResolvedValue(detail());
  api.invalidateAdminClients.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('Usuarios del panel (usuarios-clientes)', () => {
  it('muestra totales, tarjetas con insignia y línea de resumen', async () => {
    render(<AdminClientsPage />);
    expect(await screen.findByText('486')).toBeInTheDocument();
    expect(screen.getByText('+38')).toBeInTheDocument();
    expect(screen.getByText('64%')).toBeInTheDocument();

    const carlos = screen.getByText('Carlos Mendoza').closest('li')!;
    expect(within(carlos).getByText('1 gratis')).toBeInTheDocument();
    expect(within(carlos).getByText('7 cortes · 390 Bs · 2/5 sellos')).toBeInTheDocument();

    const andres = screen.getByText('Andrés Flores').closest('li')!;
    expect(within(andres).getByText('2 canc.')).toBeInTheDocument();
    expect(within(andres).getByText('2 cortes · 390 Bs · 2 cancel.')).toBeInTheDocument();

    const pedro = screen.getByText('Pedro Google').closest('li')!;
    expect(within(pedro).getByText('Perfil incompleto')).toBeInTheDocument();
    expect(api.fetchAdminClients).toHaveBeenCalledWith({ query: '', filter: 'all', cursor: '' });
  });

  it('Vuelven sin cortes muestra "—"', async () => {
    api.fetchAdminClients.mockResolvedValue(
      page({ totals: { total: 3, newThisMonth: 3, returningPct: null } }),
    );
    render(<AdminClientsPage />);
    await screen.findByText('3', { selector: 'p' });
    const vuelven = screen.getByText('Vuelven').parentElement!;
    expect(within(vuelven).getByText('—')).toBeInTheDocument();
  });

  it('busca en el servidor después de la espera y combina con el filtro', async () => {
    const user = userEvent.setup();
    render(<AdminClientsPage />);
    await screen.findByText('Carlos Mendoza');

    await user.click(screen.getByRole('button', { name: 'Frecuentes' }));
    expect(api.fetchAdminClients).toHaveBeenLastCalledWith({
      query: '',
      filter: 'frequent',
      cursor: '',
    });

    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.type(screen.getByPlaceholderText('Buscar nombre, correo, +591 o #GZ…'), 'gz-0412');
    await act(() => vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS));
    expect(api.fetchAdminClients).toHaveBeenLastCalledWith({
      query: 'gz-0412',
      filter: 'frequent',
      cursor: '',
    });
  });

  it('vacío y error con Reintentar', async () => {
    api.fetchAdminClients.mockResolvedValueOnce(page({ clients: [] }));
    const { unmount } = render(<AdminClientsPage />);
    expect(await screen.findByText('No hay clientes que coincidan.')).toBeInTheDocument();
    unmount();

    api.fetchAdminClients.mockRejectedValueOnce(new Error('Falla de red'));
    render(<AdminClientsPage />);
    expect(await screen.findByText('Falla de red')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Reintentar/ }));
    expect(await screen.findByText('Carlos Mendoza')).toBeInTheDocument();
  });

  it('"Ver más" agrega la página siguiente', async () => {
    api.fetchAdminClients
      .mockResolvedValueOnce(page({ nextCursor: 'u3' }))
      .mockResolvedValueOnce(page({ clients: [row({ uid: 'u9', name: 'Zoe Paz' })] }));
    render(<AdminClientsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
    expect(await screen.findByText('Zoe Paz')).toBeInTheDocument();
    expect(screen.getByText('Carlos Mendoza')).toBeInTheDocument();
    expect(api.fetchAdminClients).toHaveBeenLastCalledWith({
      query: '',
      filter: 'all',
      cursor: 'u3',
    });
    expect(screen.queryByRole('button', { name: 'Ver más' })).not.toBeInTheDocument();
  });

  it('Actualizar descarta el caché y vuelve a pedir la primera página', async () => {
    render(<AdminClientsPage />);
    await screen.findByText('Carlos Mendoza');
    api.fetchAdminClients.mockResolvedValueOnce(
      page({ clients: [row({ uid: 'u7', name: 'Lía Rojas' })] }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(api.invalidateAdminClients).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Lía Rojas')).toBeInTheDocument();
    expect(api.fetchAdminClients).toHaveBeenCalledTimes(2);
    expect(api.fetchAdminClients).toHaveBeenLastCalledWith({
      query: '',
      filter: 'all',
      cursor: '',
    });
  });
});

describe('Ficha del cliente', () => {
  it('abre la ficha con contacto, métricas, tarjeta, ficha técnica y citas, y se cierra', async () => {
    const user = userEvent.setup();
    render(<AdminClientsPage />);
    await user.click(await screen.findByRole('button', { name: 'Ver ficha de Carlos Mendoza' }));

    const sheet = await screen.findByRole('dialog');
    expect(
      await within(sheet).findByText('#GZ-0412 · Google · Desde Oct 2026'),
    ).toBeInTheDocument();
    expect(within(sheet).getByText('carlos@correo.com')).toBeInTheDocument();
    expect(within(sheet).getByText('Tarjeta Grizzly (2/5 sellos)')).toBeInTheDocument();
    expect(within(sheet).getByText('1 gratis')).toBeInTheDocument();
    expect(within(sheet).getByText('Estilo: Mid Fade · Barba: Perfilada')).toBeInTheDocument();
    expect(within(sheet).getByText('Últimas citas (7)')).toBeInTheDocument();
    expect(within(sheet).getByText('12 Dic · Gold Experience · Luis')).toBeInTheDocument();
    expect(within(sheet).getByText('50 Bs · Completada')).toBeInTheDocument();
    expect(within(sheet).getByLabelText('5 estrellas')).toBeInTheDocument();
    expect(api.fetchAdminClient).toHaveBeenCalledWith('u1');

    await user.click(within(sheet).getByRole('button', { name: 'Cerrar ficha' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Carlos Mendoza')).toBeInTheDocument();
  });

  it('perfil incompleto: aviso, sin tarjeta ni ficha técnica', async () => {
    api.fetchAdminClient.mockResolvedValue(
      detail({
        name: 'Pedro Google',
        memberCode: null,
        phone: null,
        incomplete: true,
        stats: { cuts: 0, spent: 0, cancelled: 0, lastVisit: null },
        haircutProfile: {},
        appointmentsCount: 0,
        appointments: [],
      }),
    );
    render(<AdminClientsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ver ficha de Pedro Google' }));
    const sheet = await screen.findByRole('dialog');
    expect(await within(sheet).findByText('Todavía no completó su perfil.')).toBeInTheDocument();
    expect(within(sheet).queryByLabelText('Tarjeta Grizzly')).not.toBeInTheDocument();
    expect(within(sheet).queryByText('Ficha técnica de corte')).not.toBeInTheDocument();
    expect(within(sheet).getByText('Todavía no tiene citas.')).toBeInTheDocument();
  });

  it('sin ficha técnica, no encontrado y error', async () => {
    api.fetchAdminClient
      .mockResolvedValueOnce(detail({ haircutProfile: {} }))
      .mockRejectedValueOnce(new AdminClientsError('No encontramos a este cliente.', true))
      .mockRejectedValueOnce(new Error('No pudimos cargar la ficha.'));
    const user = userEvent.setup();
    render(<AdminClientsPage />);
    const open = async (name: string) => {
      await user.click(await screen.findByRole('button', { name: `Ver ficha de ${name}` }));
      return screen.findByRole('dialog');
    };

    let sheet = await open('Carlos Mendoza');
    expect(await within(sheet).findByText('Sin ficha técnica')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Cerrar ficha' }));

    sheet = await open('Andrés Flores');
    expect(await within(sheet).findByText('No encontramos a este cliente.')).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Cerrar ficha' }));

    sheet = await open('Pedro Google');
    expect(await within(sheet).findByText('No pudimos cargar la ficha.')).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Reintentar/ })).toBeInTheDocument();
  });
});
