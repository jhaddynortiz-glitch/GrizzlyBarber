import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '@/store/session';
import type { Appointment, Barber, Review, ServiceItem } from '@/types';
import { trackFunnel } from '@/services/funnelService';

const service = (over: Partial<ServiceItem>): ServiceItem => ({
  id: 'fade-signature',
  name: 'Fade Signature',
  description: 'Degradado de precisión',
  category: 'hair',
  basePrice: 50,
  baseDuration: 45,
  featured: true,
  order: 1,
  active: true,
  imageUrl: '/images/services/fade-signature.jpg',
  ...over,
});

const EVERY_DAY = Object.fromEntries(
  ['0', '1', '2', '3', '4', '5', '6'].map((d) => [d, { start: 14, end: 21 }]),
);

const barber = (over: Partial<Barber>): Barber => ({
  id: 'mateo-silva',
  userId: null,
  name: 'Mateo Silva',
  rank: 'Master Barber',
  bio: '8 años de técnica',
  specialties: ['Taper Fade', 'Navaja'],
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  // Atiende todos los días de 14 a 21: la etiqueta no depende de la fecha (horario-por-dia D3).
  schedule: EVERY_DAY,
  chairNumber: 1,
  rating: 4.9,
  ratingCount: 10,
  cutsCount: 0,
  active: true,
  imageUrl: '/images/barbers/mateo-silva.jpg',
  offerings: { 'fade-signature': { price: 60, durationMinutes: 45, active: true } },
  ...over,
});

const api = vi.hoisted(() => ({
  listServices: vi.fn<() => Promise<ServiceItem[]>>(),
  listBarbers: vi.fn<() => Promise<Barber[]>>(),
  nextAppointment: vi.fn<() => Promise<Appointment | null>>(),
  getProfile: vi.fn(),
  listRecentReviews: vi.fn(() => Promise.resolve([] as Review[])),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  listServices: api.listServices,
  listBarbers: api.listBarbers,
}));
vi.mock('@/services/appointmentService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/appointmentService')>()),
  nextAppointment: api.nextAppointment,
}));
vi.mock('@/services/userProfileService', () => ({ getProfile: api.getProfile }));
vi.mock('@/services/reviewService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/reviewService')>()),
  listRecentReviews: api.listRecentReviews,
}));

const { default: HomePage } = await import('./HomePage');

function renderHome() {
  const router = createMemoryRouter(
    [
      { path: '/', element: <HomePage /> },
      { path: '/reservar', element: <h1>Reservar</h1> },
      { path: '/citas', element: <h1>Mis citas</h1> },
    ],
    { initialEntries: ['/'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const appointment = {
  id: 'a1',
  serviceName: 'Corte Completo',
  barberName: 'Mateo Silva',
  price: 70,
  date: '2099-10-22',
  startTime: '17:30',
  durationMinutes: 50,
  status: 'confirmed',
} as Appointment;

beforeEach(() => {
  vi.clearAllMocks();
  useSession.setState({ status: 'signed-out', user: null, role: null });
  api.listServices.mockResolvedValue([
    service({ includes: ['Lavado express', 'Toalla caliente'] }),
    service({ id: 'corte-express', name: 'Corte Express', featured: false, imageUrl: undefined }),
  ]);
  api.listBarbers.mockResolvedValue([
    barber({
      offerings: {
        'fade-signature': { price: 60, durationMinutes: 45, active: true },
        'corte-express': { price: 40, durationMinutes: 45, active: true },
      },
    }),
    barber({
      id: 'lucas',
      name: 'Lucas Navarro',
      shift: 'morning',
      // Descansa todos los días: la etiqueta no depende de la fecha (horario-por-dia D3).
      schedule: { '1': null },
      chairNumber: 2,
      ratingCount: 0,
    }),
  ]);
  api.nextAppointment.mockResolvedValue(null);
  api.getProfile.mockResolvedValue({ loyalty: { stamps: 3, totalCompletedCuts: 3 } });
});

const signIn = () =>
  useSession.getState().signIn({ uid: 'u1', displayName: 'Juan', email: null }, 'client');

describe('HomePage', () => {
  it('visitante: ve hero, servicios, barberos y CTA, sin turno ni sellos', async () => {
    renderHome();
    expect(
      screen.getByRole('heading', { level: 1, name: /El arte del corte/ }),
    ).toBeInTheDocument();
    const fade = await screen.findByRole('link', { name: 'Sumar Fade Signature' });
    expect(fade).toHaveAttribute('href', '/reservar?servicio=fade-signature');
    expect(trackFunnel).toHaveBeenCalledWith('home_visit');
    expect(screen.getByText('TOP')).toBeInTheDocument();
    expect(screen.getAllByText('Cabello').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Incluye: Lavado express · Toalla caliente/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Elegir a Mateo Silva' })).toHaveAttribute(
      'href',
      '/reservar?barbero=mateo-silva',
    );
    expect(screen.getByText('Hoy 14:00 – 21:00 · Sillón 1')).toBeInTheDocument();
    expect(screen.getByText('Hoy descansa · Sillón 2')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Agenda tu cita/ })).toHaveAttribute(
      'href',
      '/reservar',
    );
    expect(screen.queryByText('Tu Próximo Turno Confirmado')).not.toBeInTheDocument();
    expect(screen.queryByText('Tarjeta Grizzly')).not.toBeInTheDocument();
    expect(api.nextAppointment).not.toHaveBeenCalled();
    expect(api.getProfile).not.toHaveBeenCalled();
  });

  it('muestra el precio "desde" y el rating solo si hay valoraciones', async () => {
    renderHome();
    const row = (await screen.findByRole('heading', { name: 'Corte Express' })).closest('li')!;
    expect(within(row).getByText('40')).toBeInTheDocument();
    expect(screen.getAllByText(/Calificación/)).toHaveLength(1);
  });

  it('cliente con turno: tarjeta con datos y "Ver detalles" a Mis Citas', async () => {
    api.nextAppointment.mockResolvedValue(appointment);
    signIn();
    renderHome();
    expect(await screen.findByText('Corte Completo')).toBeInTheDocument();
    expect(screen.getByText('Barbero: Mateo Silva')).toBeInTheDocument();
    expect(screen.getByText('70 Bs')).toBeInTheDocument();
    expect(screen.getByText('17:30 - 18:20')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver detalles' })).toHaveAttribute('href', '/citas');
    expect(api.nextAppointment).toHaveBeenCalledWith('u1');
    expect(
      await screen.findByText('3 de 5 cortes · te faltan 2 para tu servicio gratis'),
    ).toBeInTheDocument();
  });

  it('cliente sin turno ni sellos: sin sección de turno y 0 de 5', async () => {
    api.getProfile.mockResolvedValue({});
    signIn();
    renderHome();
    expect(
      await screen.findByText('0 de 5 cortes · te faltan 5 para tu servicio gratis'),
    ).toBeInTheDocument();
    expect(api.nextAppointment).toHaveBeenCalled();
    expect(screen.queryByText('Tu Próximo Turno Confirmado')).not.toBeInTheDocument();
    expect(screen.queryByText('No tienes turnos próximos.')).not.toBeInTheDocument();
  });

  it('reseñas: promedio general y las más recientes con nombre abreviado (resenas-publicas)', async () => {
    api.listRecentReviews.mockResolvedValueOnce([
      {
        id: 'r1',
        barberId: 'mateo-silva',
        barberName: 'Mateo Silva',
        serviceName: 'Fade Signature',
        stars: 5,
        highlights: [],
        comment: 'Excelente corte',
        clientName: 'Juan P.',
        createdAt: new Date(),
      },
      {
        id: 'r2',
        barberId: 'mateo-silva',
        barberName: 'Mateo Silva',
        serviceName: 'Barba',
        stars: 4,
        highlights: ['Puntualidad'],
        comment: '',
        clientName: 'Rosa',
        createdAt: null,
      },
    ]);
    renderHome();
    const section = await screen.findByRole('region', { name: /Lo que dicen nuestros clientes/ });
    expect(within(section).getAllByRole('article')).toHaveLength(2);
    expect(within(section).getByText('“Excelente corte”')).toBeInTheDocument();
    expect(within(section).getByText('Juan P. · con Mateo · Fade Signature')).toBeInTheDocument();
    expect(within(section).getByText('Puntualidad')).toBeInTheDocument();
    expect(within(section).getByText('hoy')).toBeInTheDocument();
  });

  it('sin reseñas no muestra la sección', async () => {
    renderHome();
    await screen.findByText('Hoy 14:00 – 21:00 · Sillón 1');
    expect(api.listRecentReviews).toHaveBeenCalled();
    expect(screen.queryByText('Lo que dicen nuestros clientes')).toBeNull();
  });

  it('si falla el catálogo muestra Reintentar y el resto sigue visible', async () => {
    api.listServices.mockRejectedValueOnce(new Error('red'));
    renderHome();
    const alerts = await screen.findAllByRole('alert');
    expect(alerts[0]).toHaveTextContent('No pudimos cargar los servicios.');
    expect(screen.getByRole('link', { name: /Agenda tu cita/ })).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole('button', { name: 'Reintentar' })[0]);
    expect(await screen.findByRole('link', { name: 'Sumar Fade Signature' })).toBeInTheDocument();
    expect(api.listServices).toHaveBeenCalledTimes(2);
  });

  it('si falla el próximo turno, la sección no aparece y la carta igual se muestra', async () => {
    api.nextAppointment.mockRejectedValueOnce(new Error('red'));
    signIn();
    renderHome();
    expect(await screen.findByRole('link', { name: 'Sumar Fade Signature' })).toBeInTheDocument();
    expect(screen.queryByText('Tu Próximo Turno Confirmado')).not.toBeInTheDocument();
  });
});
