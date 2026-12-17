import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminBarber } from '@/services/adminBarbersService';

const api = vi.hoisted(() => ({
  listAdminBarbers: vi.fn(),
  previewRemoveBarber: vi.fn(),
  removeBarber: vi.fn(),
  lookupUserByEmail: vi.fn(),
  assignBarber: vi.fn(),
}));
vi.mock('@/services/adminBarbersService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...api,
}));
const cash = vi.hoisted(() => ({
  BarberCashView: vi.fn((props: { barberId: string }) => <p>Caja de prueba {props.barberId}</p>),
}));
const tabs = vi.hoisted(() => ({
  AdminBarberAgendaTab: vi.fn((props: { barberId: string }) => (
    <p>Agenda de prueba {props.barberId}</p>
  )),
  AdminBarberServicesTab: vi.fn((props: { barberId: string }) => (
    <p>Servicios de prueba {props.barberId}</p>
  )),
}));
vi.mock('@/components/cash/BarberCashView', () => cash);
vi.mock('@/components/admin/barbers/AdminBarberAgendaTab', () => ({
  AdminBarberAgendaTab: tabs.AdminBarberAgendaTab,
}));
vi.mock('@/components/admin/barbers/AdminBarberServicesTab', () => ({
  AdminBarberServicesTab: tabs.AdminBarberServicesTab,
}));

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
  api.lookupUserByEmail.mockResolvedValue({
    uid: 'u-marcos',
    email: 'marcos.barber@gmail.com',
    displayName: 'Marcos Alarcón',
    phone: '+59171904211',
    isBarber: false,
    isAdmin: false,
    roleLabel: 'Cliente',
  });
  api.assignBarber.mockResolvedValue({
    barberId: 'marcos-alarcon',
    name: 'Marcos Alarcón',
    chairNumber: 2,
  });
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

  it('"+ Agregar": busca cuenta por correo, sugiere sillón libre, valida ocupado y asigna', async () => {
    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: /Agregar/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Agregar barbero' });

    // Sillón libre sugerido: 1 (Luis) y 3 (Lucas) activos -> 2 libre (Damián 4 está inactivo)
    expect(within(sheet).getByText('Sillón #2')).toBeInTheDocument();
    const assignBtn = within(sheet).getByRole('button', { name: 'Asignar rol de barbero' });
    expect(assignBtn).toBeDisabled();

    await userEvent.type(
      within(sheet).getByLabelText(/Correo del usuario/),
      'marcos.barber@gmail.com',
    );
    await userEvent.click(within(sheet).getByRole('button', { name: 'Buscar' }));

    expect(api.lookupUserByEmail).toHaveBeenCalledWith('marcos.barber@gmail.com');
    expect(await within(sheet).findByText('Marcos Alarcón')).toBeInTheDocument();
    expect(within(sheet).getByText('+59171904211 · Rol actual: Cliente')).toBeInTheDocument();
    expect(within(sheet).getByText('Existe')).toBeInTheDocument();
    expect(assignBtn).toBeEnabled();

    // Si baja al sillón #1 (ocupado por Luis), avisa y bloquea
    await userEvent.click(
      within(sheet).getByRole('button', { name: 'Disminuir número de sillón' }),
    );
    expect(
      within(sheet).getByText('El sillón #1 ya está ocupado por un barbero activo.'),
    ).toBeInTheDocument();
    expect(assignBtn).toBeDisabled();

    // Vuelve al #2 libre y asigna
    await userEvent.click(within(sheet).getByRole('button', { name: 'Aumentar número de sillón' }));
    await userEvent.click(assignBtn);

    expect(api.assignBarber).toHaveBeenCalledWith('u-marcos', 2);
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Marcos Alarcón ahora es barbero (Sillón #2).',
    );
    expect(api.listAdminBarbers).toHaveBeenCalledTimes(2);
  });

  it('"+ Agregar": muestra error si no existe la cuenta o si ya es barbero', async () => {
    api.lookupUserByEmail
      .mockRejectedValueOnce(new Error('No existe una cuenta registrada con ese correo.'))
      .mockResolvedValueOnce({
        uid: 'u-luis',
        email: 'luis@grizzly.bo',
        displayName: 'Luis Gabriel',
        phone: '+59170000001',
        isBarber: true,
        isAdmin: false,
        roleLabel: 'Barbero',
      });

    renderAt();
    await userEvent.click(await screen.findByRole('button', { name: /Agregar/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Agregar barbero' });
    const emailInput = within(sheet).getByLabelText(/Correo del usuario/);

    await userEvent.type(emailInput, 'nadie@grizzly.bo');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Buscar' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'No existe una cuenta registrada con ese correo.',
    );

    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, 'luis@grizzly.bo');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Buscar' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Esta cuenta ya tiene el rol de barbero.',
    );
    expect(within(sheet).getByRole('button', { name: 'Asignar rol de barbero' })).toBeDisabled();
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
    expect(screen.getByText('Agenda de prueba luis')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Servicios' }));
    expect(screen.getByText('Servicios de prueba luis')).toBeInTheDocument();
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
