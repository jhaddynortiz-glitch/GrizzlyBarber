import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem } from '@/types';
import { trackFunnel } from '@/services/funnelService';

const service = (id: string, name: string): ServiceItem => ({
  id,
  name,
  description: '',
  category: 'hair',
  basePrice: 50,
  baseDuration: 45,
  featured: false,
  order: 1,
  active: true,
});

const offer = (price: number, durationMinutes = 45) => ({ price, durationMinutes, active: true });

const EVERY_DAY = Object.fromEntries(
  ['0', '1', '2', '3', '4', '5', '6'].map((d) => [d, { start: 14, end: 21 }]),
);

const barber = (over: Partial<Barber> & Pick<Barber, 'id' | 'name'>): Barber => ({
  userId: null,
  rank: 'Master Barber',
  bio: '',
  specialties: ['Taper Fade', 'Degradado'],
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  // Atiende todos los días de 14 a 21: la etiqueta no depende de la fecha (horario-por-dia D3).
  schedule: EVERY_DAY,
  chairNumber: 1,
  rating: 4.5,
  ratingCount: 3,
  cutsCount: 0,
  active: true,
  offerings: {},
  ...over,
});

const api = vi.hoisted(() => ({ listServices: vi.fn(), listBarbers: vi.fn() }));
const reviews = vi.hoisted(() => ({ listBarberReviews: vi.fn() }));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  ...api,
}));

vi.mock('@/services/reviewService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/reviewService')>()),
  ...reviews,
}));

const { default: BarberStepPage } = await import('./BarberStepPage');

function renderStep() {
  const router = createMemoryRouter(
    [
      { path: '/reservar/servicio', element: <h1>Paso 1</h1> },
      { path: '/reservar/barbero', element: <BarberStepPage /> },
      { path: '/reservar/horario', element: <h1>Paso 3</h1> },
    ],
    { initialEntries: ['/reservar/barbero'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const radio = (name: string) => screen.getByRole('radio', { name: new RegExp(name) });

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  useBooking.getState().reset();
  useBooking.setState({ serviceId: 'fade' });
  api.listServices.mockResolvedValue([service('fade', 'Fade Signature'), service('spa', 'Spa')]);
  api.listBarbers.mockResolvedValue([
    barber({ id: 'mateo', name: 'Mateo Silva', rating: 4.9, offerings: { fade: offer(70, 50) } }),
    barber({
      id: 'lucas',
      name: 'Lucas Navarro',
      shift: 'morning',
      // Descansa todos los días: la etiqueta no depende de la fecha (horario-por-dia D3).
      schedule: { '1': null },
      chairNumber: 2,
      ratingCount: 0,
      offerings: { fade: offer(60) },
    }),
    barber({ id: 'damian', name: 'Damián Costa', offerings: { spa: offer(90) } }),
  ]);
});

describe('Paso 2 · Selecciona a tu Barbero', () => {
  it('lista solo los barberos del servicio con su precio, duración, turno y rating', async () => {
    renderStep();
    expect(await screen.findAllByRole('radio')).toHaveLength(2);
    expect(screen.getByText('Para: Fade Signature')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
    const mateo = radio('Mateo Silva').closest('label')!;
    expect(within(mateo).getByText('70 Bs · 50 min')).toBeInTheDocument();
    expect(within(mateo).getByText('Hoy 14:00 – 21:00 · Sillón 1')).toBeInTheDocument();
    expect(within(mateo).getByText('4.9')).toBeInTheDocument();
    expect(within(mateo).getByText('Taper Fade')).toBeInTheDocument();
    const lucas = radio('Lucas Navarro').closest('label')!;
    expect(within(lucas).queryByText(/Calificación/)).not.toBeInTheDocument();
    expect(screen.queryByText('Damián Costa')).not.toBeInTheDocument();
    // Mejor rating primero; sin valoraciones al final.
    const names = screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value);
    expect(names).toEqual(['mateo', 'lucas']);
  });

  it('"Ver reseñas" abre las reseñas del barbero sin elegirlo (resenas-publicas)', async () => {
    reviews.listBarberReviews.mockResolvedValue([
      {
        id: 'r1',
        barberId: 'mateo',
        barberName: 'Mateo Silva',
        serviceName: 'Fade Signature',
        stars: 5,
        highlights: [],
        comment: 'Muy bueno',
        clientName: 'Juan P.',
        createdAt: null,
      },
    ]);
    renderStep();
    await screen.findAllByRole('radio');
    // Lucas no tiene valoraciones: sin botón.
    expect(screen.getAllByRole('button', { name: /Ver reseñas/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Ver reseñas (3)' }));
    const sheet = await screen.findByRole('dialog', { name: 'Reseñas de Mateo Silva' });
    expect(reviews.listBarberReviews).toHaveBeenCalledWith('mateo');
    expect(await within(sheet).findByText('“Muy bueno”')).toBeInTheDocument();
    expect(within(sheet).getByText('Juan P. · Fade Signature')).toBeInTheDocument();
    expect(useBooking.getState().barberId).not.toBe('mateo');
  });

  it('selección única; Continuar lleva al paso 3', async () => {
    const router = renderStep();
    const next = () => screen.getByRole('button', { name: /Continuar/ });
    await screen.findAllByRole('radio');
    expect(next()).toBeDisabled();
    await userEvent.click(screen.getByText('Lucas Navarro'));
    await userEvent.click(screen.getByText('Mateo Silva'));
    expect(radio('Mateo Silva')).toBeChecked();
    expect(radio('Lucas Navarro')).not.toBeChecked();
    expect(trackFunnel).not.toHaveBeenCalledWith('barber_chosen');
    await userEvent.click(next());
    expect(trackFunnel).toHaveBeenCalledWith('barber_chosen');
    expect(router.state.location.pathname).toBe('/reservar/horario');
  });

  it('cambiar de barbero descarta día y hora', async () => {
    useBooking.setState({ barberId: 'mateo', date: '2026-11-24', startTime: '15:00' });
    renderStep();
    expect(await screen.findByRole('radio', { name: /Mateo Silva/ })).toBeChecked();
    await userEvent.click(screen.getByText('Lucas Navarro'));
    expect(useBooking.getState()).toMatchObject({ barberId: 'lucas', date: null, startTime: null });
  });

  it('un barbero guardado que no ofrece el servicio no aparece elegido', async () => {
    useBooking.setState({ barberId: 'damian' });
    renderStep();
    await screen.findAllByRole('radio');
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();
  });

  it('sin servicio elegido vuelve al paso 1', async () => {
    useBooking.getState().reset();
    const router = renderStep();
    expect(await screen.findByText('Paso 1')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/reservar/servicio');
  });

  it('con un servicio que ya no está disponible vuelve al paso 1', async () => {
    useBooking.setState({ serviceId: 'no-existe' });
    renderStep();
    expect(await screen.findByText('Paso 1')).toBeInTheDocument();
  });

  it('error al cargar con Reintentar', async () => {
    api.listBarbers.mockRejectedValueOnce(new Error('red'));
    renderStep();
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByRole('radio')).toHaveLength(2);
  });
});
