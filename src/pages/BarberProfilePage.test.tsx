import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';
import type { Appointment, Barber, ServiceItem, Slot } from '@/types';

const api = vi.hoisted(() => ({
  listServices: vi.fn(),
  listBarbers: vi.fn(),
  watchBarber: vi.fn(),
  watchAppts: vi.fn(),
  watchSlots: vi.fn(),
  blockHour: vi.fn(() => Promise.resolve()),
  unblockHour: vi.fn(() => Promise.resolve()),
  setDayInactive: vi.fn(() => Promise.resolve()),
  setExtraDay: vi.fn(() => Promise.resolve()),
  saveWeeklySchedule: vi.fn(() => Promise.resolve()),
  saveOffering: vi.fn(() => Promise.resolve()),
  createService: vi.fn(() => Promise.resolve({ serviceId: 'corte-mascarilla' })),
  uploadServiceImage: vi.fn(() => Promise.resolve('https://example.com/service.jpg')),
  uploadBarberImage: vi.fn(() => Promise.resolve('https://example.com/barber.jpg')),
  updateBarberProfile: vi.fn(() => Promise.resolve()),
  saveBlockRule: vi.fn(),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/config/functions', () => ({ functions: {} }));
vi.mock('@/services/adminCatalogService', () => ({
  uploadServiceImage: api.uploadServiceImage,
}));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listServices: api.listServices,
  listBarbers: api.listBarbers,
}));
vi.mock('@/services/agendaService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/agendaService')>()),
  watchBarberAppointments: api.watchAppts,
}));
vi.mock('@/services/availabilityService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/availabilityService')>()),
  watchTakenSlots: api.watchSlots,
}));
vi.mock('@/services/barberProfileService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/barberProfileService')>()),
  watchBarber: api.watchBarber,
  blockHour: api.blockHour,
  unblockHour: api.unblockHour,
  setDayInactive: api.setDayInactive,
  setExtraDay: api.setExtraDay,
  saveWeeklySchedule: api.saveWeeklySchedule,
  saveOffering: api.saveOffering,
  createService: api.createService,
  uploadBarberImage: api.uploadBarberImage,
  updateBarberProfile: api.updateBarberProfile,
}));

vi.mock('@/services/blockRules', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/blockRules')>()),
  saveBlockRule: api.saveBlockRule,
}));

const { default: BarberProfilePage } = await import('./BarberProfilePage');

const NOW = new Date(2026, 10, 24, 15, 30); // martes 24, 15:30
let emitSlots: (s: Slot[]) => void = () => undefined;

const service = (id: string, name: string): ServiceItem =>
  ({
    id,
    name,
    description: 'Desc',
    active: true,
    order: 1,
    basePrice: 50,
    baseDuration: 45,
  }) as ServiceItem;

const barber: Barber = {
  id: 'mateo-silva',
  userId: 'u-b',
  name: 'Mateo Silva',
  rank: 'Master Barber',
  bio: '',
  specialties: [],
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  chairNumber: 1,
  rating: 4.67,
  ratingCount: 3,
  cutsCount: 12,
  active: true,
  offerings: {
    fade: { price: 70, durationMinutes: 45, active: true },
    barba: { price: 40, durationMinutes: 45, active: false },
  },
};

function renderPage() {
  const router = createMemoryRouter([{ path: '/barbero/perfil', element: <BarberProfilePage /> }], {
    initialEntries: ['/barbero/perfil'],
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
  api.listServices.mockResolvedValue([
    service('fade', 'Fade Signature'),
    service('barba', 'Ritual de Barba'),
    service('spa', 'Spa Capilar'),
  ]);
  api.listBarbers.mockResolvedValue([barber]);
  api.watchBarber.mockImplementation((_id: string, onChange: (b: Barber) => void) => {
    queueMicrotask(() => onChange(barber));
    return () => undefined;
  });
  api.watchAppts.mockImplementation(
    (_id: string, _d: string[], onChange: (l: Appointment[]) => void) => {
      onChange([
        {
          id: 'c1',
          status: 'confirmed',
          clientName: 'Juan Pepe',
          date: '2026-11-24',
          startTime: '17:00',
        } as Appointment,
      ]);
      return () => undefined;
    },
  );
  api.watchSlots.mockImplementation((_id: string, _d: string[], onChange: (s: Slot[]) => void) => {
    emitSlots = onChange;
    onChange([]);
    return () => undefined;
  });
});

afterEach(() => vi.useRealTimers());

describe('Perfil del barbero (Figma 41:16709)', () => {
  it('encabezado, días con cupos y horas con sus estados', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Mateo Silva' })).toBeInTheDocument();
    expect(screen.getByText('4.67')).toBeInTheDocument();
    expect(screen.getByText('12 cortes realizados')).toBeInTheDocument();
    const days = within(screen.getByRole('list', { name: 'Día' })).getAllByRole('button');
    expect(days).toHaveLength(10);
    expect(days[0]).toHaveTextContent('Hoy');
    // Hoy 15:30: libres que no empezaron 16, 18, 19, 20 (17 tiene cita).
    expect(days[0]).toHaveTextContent('4 cupos');
    const hours = screen.getByRole('list', { name: 'Horas' });
    expect(within(hours).getByText('Cita: Juan Pepe')).toBeInTheDocument();
    expect(within(hours).getByText('Ahora')).toBeInTheDocument();
    expect(within(hours).getByRole('button', { name: /14:00/ })).toBeDisabled();
  });

  it('bloquea y desbloquea una hora', async () => {
    renderPage();
    const hours = await screen.findByRole('list', { name: 'Horas' });
    await userEvent.click(within(hours).getByRole('button', { name: /16:00/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Bloquear 16:00 solo este día' }));
    expect(api.blockHour).toHaveBeenCalledWith('mateo-silva', '2026-11-24', '16:00');
    act(() =>
      emitSlots([
        {
          barberId: 'mateo-silva',
          date: '2026-11-24',
          startTime: '16:00',
          status: 'blocked',
          heldUntil: null,
          appointmentId: '',
        },
      ]),
    );
    expect(within(hours).getByRole('button', { name: /16:00/ })).toHaveTextContent('Inactivo');
    await userEvent.click(screen.getByRole('button', { name: 'Desbloquear 16:00' }));
    expect(api.unblockHour).toHaveBeenCalledWith('mateo-silva', '2026-11-24', '16:00');
  });

  it('muestra el motivo al seleccionar una hora con cita activa', async () => {
    renderPage();
    const hours = await screen.findByRole('list', { name: 'Horas' });
    await userEvent.click(within(hours).getByRole('button', { name: /17:00/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(/cita activa/);
  });

  it('"Bloqueos recurrentes" abre la hoja y guarda un bloqueo recurrente', async () => {
    api.saveBlockRule.mockResolvedValue({ conflicts: 1 });
    renderPage();
    await screen.findByRole('list', { name: 'Horas' });
    await userEvent.click(screen.getByRole('button', { name: 'Bloqueos recurrentes' }));
    const sheet = await screen.findByRole('dialog', { name: 'Bloquear hora' });
    expect(within(sheet).getByRole('radio', { name: 'Almuerzo' })).toBeChecked();
    expect(within(sheet).getByRole('radio', { name: 'Médico' })).not.toBeChecked();
    expect(within(sheet).getByRole('button', { name: 'Domingo' })).toBeDisabled();
    expect(within(sheet).getByRole('button', { name: 'Sábado' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const save = within(sheet).getByRole('button', { name: /Guardar cambios/ });
    expect(save).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Sábado' }));
    await userEvent.click(within(sheet).getByRole('button', { name: '17:00' }));
    await userEvent.click(save);
    expect(api.saveBlockRule).toHaveBeenCalledWith({
      reason: 'Almuerzo',
      weekdays: [1, 2, 3, 4, 5],
      times: ['17:00'],
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Guardaste el bloqueo Almuerzo. Tienes 1 cita en esas horas; se mantienen.',
    );
  });

  it('horario por día: el domingo se habilita y las horas son las de los días elegidos', async () => {
    const weekly: Barber = {
      ...barber,
      blockRules: [],
      schedule: {
        '0': { start: 14, end: 19 },
        '1': { start: 10, end: 14 },
        '2': { start: 10, end: 20 },
      },
    };
    api.listBarbers.mockResolvedValue([weekly]);
    api.watchBarber.mockImplementation((_id: string, onChange: (b: Barber) => void) => {
      queueMicrotask(() => onChange(weekly));
      return () => undefined;
    });
    api.saveBlockRule.mockResolvedValue({ conflicts: 0 });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Bloqueos recurrentes' }));
    const sheet = await screen.findByRole('dialog', { name: 'Bloquear hora' });
    expect(within(sheet).getByRole('button', { name: 'Domingo' })).toBeEnabled();
    expect(within(sheet).getByRole('button', { name: 'Miércoles' })).toBeDisabled();
    const hours = within(sheet).getByRole('list', { name: 'Horas a bloquear' });
    // Lunes, martes y domingo elegidos: de 10:00 a 19:00.
    expect(within(hours).getAllByRole('button')).toHaveLength(10);
    await userEvent.click(within(sheet).getByRole('button', { name: 'Martes' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Domingo' }));
    // Solo lunes: de 10:00 a 13:00.
    expect(
      within(hours)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual([
      expect.stringContaining('10:00'),
      expect.stringContaining('11:00'),
      expect.stringContaining('12:00'),
      expect.stringContaining('13:00'),
    ]);
    await userEvent.click(within(sheet).getByRole('button', { name: '13:00' }));
    await userEvent.click(within(sheet).getByRole('button', { name: /Guardar cambios/ }));
    expect(api.saveBlockRule).toHaveBeenCalledWith({
      reason: 'Almuerzo',
      weekdays: [1],
      times: ['13:00'],
    });
  });

  it('día de descanso: desactivado por defecto y se habilita para una eventualidad', async () => {
    // Descansa los miércoles (25).
    const weekly: Barber = {
      ...barber,
      schedule: { '2': { start: 14, end: 21 }, '3': null, '4': { start: 14, end: 21 } },
    };
    let emitBarber: (b: Barber) => void = () => undefined;
    api.watchBarber.mockImplementation((_id: string, onChange: (b: Barber) => void) => {
      emitBarber = onChange;
      queueMicrotask(() => onChange(weekly));
      return () => undefined;
    });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /^Miércoles 25/ }));
    const work = screen.getByRole('switch', { name: 'Trabajar este día' });
    expect(work).not.toBeChecked();
    expect(screen.getByText('Descansas este día.')).toBeInTheDocument();
    expect(screen.getByText('No trabajas este día.')).toBeInTheDocument();

    await userEvent.click(work);
    const form = screen.getByRole('form', { name: 'Horario del día' });
    await userEvent.selectOptions(within(form).getByLabelText('Desde'), '10');
    await userEvent.selectOptions(within(form).getByLabelText('Hasta'), '18');
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar horario' }));
    expect(api.setExtraDay).toHaveBeenCalledWith('2026-11-25', { start: 10, end: 18 });
    expect(await screen.findByRole('status')).toHaveTextContent('Horario guardado: 10:00 a 18:00.');

    act(() => emitBarber({ ...weekly, extraDays: { '2026-11-25': { start: 10, end: 18 } } }));
    expect(screen.getByText('Horario especial solo este día: 10:00 a 18:00.')).toBeInTheDocument();
    const hours = screen.getByRole('list', { name: 'Horas' });
    expect(within(hours).getAllByRole('button')).toHaveLength(8);
    expect(screen.getByRole('button', { name: /^Miércoles 25, 8 cupos/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('switch', { name: 'Trabajar este día' }));
    expect(api.setExtraDay).toHaveBeenLastCalledWith('2026-11-25', null);
  });

  it('día laboral: permite ampliar, recortar con aviso de cita y volver al horario habitual', async () => {
    renderPage();
    await screen.findByRole('list', { name: 'Horas' });
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar horario' }));
    const form = screen.getByRole('form', { name: 'Horario del día' });
    // Recorta a 14:00–16:00 dejando fuera la cita de 17:00 · Juan Pepe
    await userEvent.selectOptions(within(form).getByLabelText('Desde'), '14');
    await userEvent.selectOptions(within(form).getByLabelText('Hasta'), '16');
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar horario' }));
    expect(screen.getByRole('alert')).toHaveTextContent('17:00 · Juan Pepe');
    expect(api.setExtraDay).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Guardar igual' }));
    expect(api.setExtraDay).toHaveBeenCalledWith('2026-11-24', { start: 14, end: 16 });
  });

  it('Mi horario semanal: marca día en descanso, avisa si hay cita futura y guarda', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Mi horario semanal' }));
    const sheet = await screen.findByRole('dialog', { name: 'Mi horario semanal' });
    // Martes tiene cita a las 17:00 · Juan Pepe; lo pasamos a Descansa
    const tuesdaySwitch = within(sheet).getByRole('switch', { name: 'Martes' });
    await userEvent.click(tuesdaySwitch);
    expect(tuesdaySwitch).not.toBeChecked();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar horario semanal' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent(/reserva activa futura/);
    expect(api.saveWeeklySchedule).not.toHaveBeenCalled();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar igual' }));
    expect(api.saveWeeklySchedule).toHaveBeenCalledWith(
      expect.objectContaining({ '2': null }),
      undefined,
    );
  });

  it('motivo propio y horas ocupadas por otro motivo', async () => {
    api.saveBlockRule.mockResolvedValue({ conflicts: 0 });
    api.watchBarber.mockImplementation((_id: string, onChange: (b: Barber) => void) => {
      queueMicrotask(() =>
        onChange({
          ...barber,
          blockRules: [{ reason: 'Almuerzo', weekdays: [1, 2], times: ['14:00', '16:00'] }],
        }),
      );
      return () => undefined;
    });
    renderPage();
    const hours = await screen.findByRole('list', { name: 'Horas' });
    // Martes 24: la hora bloqueada muestra su motivo y no se desbloquea desde la grilla.
    await userEvent.click(within(hours).getByRole('button', { name: /16:00/ }));
    expect(within(hours).getByRole('button', { name: /16:00/ })).toHaveTextContent('Almuerzo');
    expect(screen.getByRole('button', { name: 'Bloquear 16:00 solo este día' })).toBeDisabled();
    expect(screen.getByText(/Bloqueada por Almuerzo/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Soltar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Bloqueos recurrentes' }));
    const sheet = await screen.findByRole('dialog', { name: 'Bloquear hora' });
    await userEvent.click(within(sheet).getByRole('button', { name: /Añadir/ }));
    await userEvent.type(within(sheet).getByLabelText(/Nuevo motivo/), 'Gimnasio');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Agregar' }));
    expect(within(sheet).getByRole('radio', { name: 'Gimnasio' })).toBeChecked();
    expect(
      within(sheet).getByRole('button', { name: '14:00, bloqueada para Almuerzo' }),
    ).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('button', { name: '19:00' }));
    await userEvent.click(within(sheet).getByRole('button', { name: /Guardar cambios/ }));
    expect(api.saveBlockRule).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'Gimnasio', times: ['19:00'] }),
    );
  });

  it('con todos los servicios ofrecidos, "Agregar servicio" sigue activo y permite crear uno nuevo', async () => {
    api.listServices.mockResolvedValue([
      service('fade', 'Fade Signature'),
      service('barba', 'Ritual de Barba'),
    ]);
    renderPage();
    const addButton = await screen.findByRole('button', { name: /Agregar servicio/ });
    expect(addButton).toBeEnabled();
    await userEvent.click(addButton);

    const sheet = await screen.findByRole('dialog', { name: 'Agregar servicio' });
    await userEvent.type(within(sheet).getByLabelText(/Nombre del servicio/), 'Corte + Mascarilla');
    await userEvent.type(
      within(sheet).getByLabelText(/Descripción corta/),
      'Corte personalizado con mascarilla facial.',
    );
    await userEvent.type(within(sheet).getByLabelText(/Precio/), '85');
    await userEvent.click(within(sheet).getByRole('radio', { name: '30 min' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Crear y activar servicio' }));
    expect(api.createService).toHaveBeenCalledWith({
      name: 'Corte + Mascarilla',
      description: 'Corte personalizado con mascarilla facial.',
      price: 85,
      durationMinutes: 30,
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Servicio creado y activado en tu perfil.',
    );
  });

  it('muestra error del servidor si el nombre del servicio nuevo está duplicado', async () => {
    api.createService.mockRejectedValueOnce(new Error('Ya existe un servicio con ese nombre.'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /Agregar servicio/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Agregar servicio' });
    await userEvent.type(within(sheet).getByLabelText(/Nombre del servicio/), 'Fade Signature');
    await userEvent.type(
      within(sheet).getByLabelText(/Descripción corta/),
      'Descripción de prueba.',
    );
    await userEvent.type(within(sheet).getByLabelText(/Precio/), '70');
    await userEvent.click(within(sheet).getByRole('radio', { name: '60 min' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Crear y activar servicio' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Ya existe un servicio con ese nombre.',
    );
  });

  it('día con cita: avisa antes de marcarlo inactivo', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('switch', { name: 'Trabajar este día' }));
    expect(screen.getByRole('alert')).toHaveTextContent('17:00 · Juan Pepe');
    expect(api.setDayInactive).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar igual' }));
    expect(api.setDayInactive).toHaveBeenCalledWith('mateo-silva', '2026-11-24', true);
  });

  it('mis servicios: pausar, editar y agregar', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Pausar Fade Signature' }));
    expect(api.saveOffering).toHaveBeenCalledWith({
      serviceId: 'fade',
      price: 70,
      durationMinutes: 45,
      active: false,
    });
    expect(screen.getByRole('button', { name: 'Ofrecer Ritual de Barba' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Editar Fade Signature' }));
    const sheet = await screen.findByRole('dialog', { name: 'Editar servicio' });
    const price = within(sheet).getByLabelText(/Precio/);
    await userEvent.clear(price);
    await userEvent.type(price, '0');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar servicio' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('mayor a 0');
    await userEvent.clear(price);
    await userEvent.type(price, '80');
    await userEvent.click(within(sheet).getByRole('radio', { name: '60 min' }));
    await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar servicio' }));
    expect(api.saveOffering).toHaveBeenLastCalledWith({
      serviceId: 'fade',
      price: 80,
      durationMinutes: 60,
      active: true,
    });

    // Un servicio del catálogo no activado todavía aparece desactivado en "Mis servicios" para activarlo con 1 toque.
    expect(screen.getByRole('button', { name: 'Ofrecer Spa Capilar' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Ofrecer Spa Capilar' }));
    expect(api.saveOffering).toHaveBeenLastCalledWith({
      serviceId: 'spa',
      price: 50,
      durationMinutes: 45,
      active: true,
    });
  });

  it('muestra loader al activar o pausar un servicio y restaura el estado si falla', async () => {
    let rejectCall!: (reason?: unknown) => void;
    api.saveOffering.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectCall = reject;
        }),
    );

    renderPage();
    const toggle = await screen.findByRole('button', { name: 'Pausar Fade Signature' });
    await userEvent.click(toggle);

    expect(toggle).toBeDisabled();
    expect(toggle).toHaveAttribute('aria-busy', 'true');

    rejectCall(new Error('Error al guardar el servicio.'));

    expect(await screen.findByRole('alert')).toHaveTextContent('Error al guardar el servicio.');
    expect(toggle).not.toBeDisabled();
    expect(toggle).toHaveAttribute('aria-busy', 'false');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('permite adjuntar una foto opcional al crear un servicio nuevo', async () => {
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    try {
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: /Agregar servicio/ }));
      const sheet = await screen.findByRole('dialog', { name: 'Agregar servicio' });

      const file = new File(['img'], 'corte.jpg', { type: 'image/jpeg' });
      const fileInput = within(sheet).getByLabelText('Foto del servicio');
      await userEvent.upload(fileInput, file);

      await userEvent.type(within(sheet).getByLabelText(/Nombre del servicio/), 'Corte VIP');
      await userEvent.type(
        within(sheet).getByLabelText(/Descripción corta/),
        'Corte completo con foto.',
      );
      await userEvent.type(within(sheet).getByLabelText(/Precio/), '90');
      await userEvent.click(
        within(sheet).getByRole('button', { name: 'Crear y activar servicio' }),
      );

      expect(api.uploadServiceImage).toHaveBeenCalledTimes(1);
      expect(api.createService).toHaveBeenCalledWith({
        name: 'Corte VIP',
        description: 'Corte completo con foto.',
        price: 90,
        durationMinutes: 60,
        imageUrl: 'https://example.com/service.jpg',
      });
    } finally {
      createUrl.mockRestore();
      revokeUrl.mockRestore();
    }
  });

  it('permite editar el perfil público del barbero con foto', async () => {
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:barber');
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    try {
      renderPage();
      await userEvent.click(await screen.findByRole('button', { name: 'Editar perfil' }));
      const sheet = await screen.findByRole('dialog', { name: 'Editar perfil' });

      const nameInput = within(sheet).getByLabelText(/Nombre público/);
      await userEvent.clear(nameInput);
      await userEvent.type(nameInput, 'Mateo Pro');

      const file = new File(['img'], 'mateo.jpg', { type: 'image/jpeg' });
      await userEvent.upload(within(sheet).getByLabelText('Foto de perfil'), file);
      await userEvent.click(within(sheet).getByRole('button', { name: 'Guardar perfil' }));

      expect(api.uploadBarberImage).toHaveBeenCalledWith('mateo-silva', file);
      expect(api.updateBarberProfile).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Mateo Pro',
          imageUrl: 'https://example.com/barber.jpg',
        }),
      );
      expect(await screen.findByRole('status')).toHaveTextContent('Perfil actualizado.');
    } finally {
      createUrl.mockRestore();
      revokeUrl.mockRestore();
    }
  });
});
