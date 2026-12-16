import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminBarber } from '@/services/adminBarbersService';

const api = vi.hoisted(() => ({
  listAdminBarbers: vi.fn(),
  previewRemoveBarber: vi.fn(),
  removeBarber: vi.fn(),
}));
vi.mock('@/services/adminBarbersService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...api,
}));
const cash = vi.hoisted(() => ({
  BarberCashView: vi.fn((props: { barberId: string }) => <p>Caja de prueba {props.barberId}</p>),
}));
vi.mock('@/components/cash/BarberCashView', () => cash);

const { default: AdminBarbersPage } = await import('./AdminBarbersPage');
const { default: AdminBarberDetailPage } = await import('./AdminBarberDetailPage');

const barber = (over: Partial<AdminBarber> & Pick<AdminBarber, 'id' | 'name'>): AdminBarber => ({
  chairNumber: 1,
  email: null,
  status: 'active',
  rating: 4.9,
  ratingCount: 10,
  monthCuts: 0,
  monthIncome: 0,
  ...over,
});
const barbers = [
  barber({
    id: 'luis',
    name: 'Luis Gabriel',
    email: 'luis@grizzly.bo',
    monthCuts: 118,
    monthIncome: 6840,
  }),
  barber({ id: 'lucas', name: 'Lucas Navarro', chairNumber: 3, status: 'paused' }),
  barber({
    id: 'damian',
    name: 'Damián Costa',
    chairNumber: 4,
    status: 'inactive',
    ratingCount: 0,
  }),
];

function renderAt(path = '/admin/barberos') {
  const router = createMemoryRouter(
    [
      { path: '/admin/barberos', element: <AdminBarbersPage /> },
      { path: '/admin/barberos/:barberId', element: <AdminBarberDetailPage /> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listAdminBarbers.mockResolvedValue(barbers);
  api.previewRemoveBarber.mockResolvedValue({ total: 2, moves: [{}, {}], conflicts: [] });
  api.removeBarber.mockResolvedValue({ removed: true, moved: 2 });
});

describe('Barberos del panel', () => {
  it('lista con conteo, estados, métricas del mes y filtros', async () => {
    renderAt();
    expect(await screen.findByText('2 activos · 1 inactivo')).toBeInTheDocument();
    const luis = screen.getByText('Luis Gabriel').closest('li')!;
    expect(luis).toHaveTextContent('Sillón #1 · luis@grizzly.bo');
    expect(luis).toHaveTextContent('Activo');
    expect(luis).toHaveTextContent('118 cortes');
    expect(luis).toHaveTextContent('6.840 Bs');
    expect(luis).toHaveTextContent('4.9');
    expect(screen.getByText('Lucas Navarro').closest('li')).toHaveTextContent('En pausa');
    expect(screen.getByText('Damián Costa').closest('li')).toHaveTextContent(
      'sin cuenta vinculada',
    );
    expect(screen.getByRole('button', { name: 'Quitar rol a Damián Costa' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Activos (2)' }));
    expect(screen.queryByText('Damián Costa')).not.toBeInTheDocument();
    expect(screen.getByText('Lucas Navarro')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Inactivos (1)' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('quitar rol: vista previa, confirmación y aviso con recarga', async () => {
    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar rol a Luis Gabriel' }));
    const sheet = await screen.findByRole('dialog', { name: 'Quitar rol de barbero' });
    expect(api.previewRemoveBarber).toHaveBeenCalledWith('luis');
    expect(
      await within(sheet).findByText(/Tiene 2 citas próximas: se reasignarán/),
    ).toBeInTheDocument();
    expect(sheet).toHaveTextContent('conserva el acceso admin si lo tiene');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Sí, quitar rol de barbero' }));
    expect(api.removeBarber).toHaveBeenCalledWith('luis');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Luis Gabriel ya no es barbero. Se reasignaron 2 citas.',
    );
    expect(api.listAdminBarbers).toHaveBeenCalledTimes(2);
  });

  it('quitar rol con citas sin barbero libre: las lista y no deja confirmar', async () => {
    api.previewRemoveBarber.mockResolvedValue({
      total: 1,
      moves: [],
      conflicts: [
        {
          appointmentId: 'a1',
          date: '2026-12-17',
          startTime: '15:00',
          clientName: 'Ana',
          serviceName: 'Corte',
        },
      ],
    });
    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar rol a Luis Gabriel' }));
    const sheet = await screen.findByRole('dialog');
    const alert = await within(sheet).findByRole('alert');
    expect(alert).toHaveTextContent('1 cita no tiene otro barbero libre');
    expect(alert).toHaveTextContent('15:00 · Ana · Corte');
    expect(within(sheet).getByRole('button', { name: 'Sí, quitar rol de barbero' })).toBeDisabled();
  });

  it('si al confirmar aparece un conflicto nuevo, lo muestra sin quitar el rol', async () => {
    api.removeBarber.mockResolvedValue({
      removed: false,
      conflicts: [
        {
          appointmentId: 'a2',
          date: '2026-12-18',
          startTime: '10:00',
          clientName: 'Leo',
          serviceName: 'Barba',
        },
      ],
    });
    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: 'Quitar rol a Luis Gabriel' }));
    const sheet = await screen.findByRole('dialog');
    await within(sheet).findByText(/se reasignarán/);
    await userEvent.click(within(sheet).getByRole('button', { name: 'Sí, quitar rol de barbero' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('10:00 · Leo · Barba');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('"+ Agregar" queda para su tarjeta', async () => {
    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: /Agregar/ }));
    expect(await screen.findByText('[admin] agregar-barbero')).toBeInTheDocument();
  });

  it('error con reintento', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    api.listAdminBarbers.mockRejectedValueOnce(new Error('No pudimos cargar a los barberos.'));
    renderAt();
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar a los barberos.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Luis Gabriel')).toBeInTheDocument();
  });
});

describe('Detalle del barbero', () => {
  it('"Ver detalle" abre cabecera y Métricas con su Caja', async () => {
    const router = renderAt();
    await userEvent.click(await screen.findByRole('link', { name: 'Ver detalle de Luis Gabriel' }));
    expect(router.state.location.pathname).toBe('/admin/barberos/luis');
    const header = await screen.findByRole('region', { name: 'Barbero' });
    expect(header).toHaveTextContent('Luis Gabriel');
    expect(header).toHaveTextContent('Sillón #1 · 4.9');
    expect(header).toHaveTextContent('luis@grizzly.bo');
    expect(screen.getByRole('tab', { name: 'Métricas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Caja de prueba luis')).toBeInTheDocument();
    expect(cash.BarberCashView.mock.calls.at(-1)?.[0]).toEqual({ barberId: 'luis' });
    await userEvent.click(screen.getByRole('tab', { name: 'Agenda' }));
    expect(screen.getByText('[admin] agenda-y-servicios-del-barbero')).toBeInTheDocument();
  });

  it('id inexistente', async () => {
    renderAt('/admin/barberos/nadie');
    expect(await screen.findByText('No encontramos a este barbero.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a Barberos' })).toHaveAttribute(
      'href',
      '/admin/barberos',
    );
  });
});
