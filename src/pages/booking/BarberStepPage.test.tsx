import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem } from '@/types';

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

const barber = (over: Partial<Barber> & Pick<Barber, 'id' | 'name'>): Barber => ({
  userId: null,
  rank: 'Master Barber',
  bio: '',
  specialties: ['Taper Fade', 'Degradado'],
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  chairNumber: 1,
  rating: 4.5,
  ratingCount: 3,
  cutsCount: 0,
  active: true,
  offerings: {},
  ...over,
});

const api = vi.hoisted(() => ({ listServices: vi.fn(), listBarbers: vi.fn() }));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  ...api,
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
    expect(within(mateo).getByText('Turno tarde · Sillón 1')).toBeInTheDocument();
    expect(within(mateo).getByText('4.9')).toBeInTheDocument();
    expect(within(mateo).getByText('Taper Fade')).toBeInTheDocument();
    const lucas = radio('Lucas Navarro').closest('label')!;
    expect(within(lucas).queryByText(/Calificación/)).not.toBeInTheDocument();
    expect(screen.queryByText('Damián Costa')).not.toBeInTheDocument();
    // Mejor rating primero; sin valoraciones al final.
    const names = screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value);
    expect(names).toEqual(['mateo', 'lucas']);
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
    await userEvent.click(next());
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
