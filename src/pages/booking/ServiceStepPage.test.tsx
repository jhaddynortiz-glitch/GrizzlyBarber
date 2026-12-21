import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useBooking } from '@/store/booking';
import type { Barber, ServiceItem } from '@/types';
import { trackFunnel } from '@/services/funnelService';

const service = (id: string, name: string, order: number): ServiceItem => ({
  id,
  name,
  description: `Descripción de ${name}`,
  category: 'hair',
  basePrice: 50,
  baseDuration: 45,
  featured: false,
  order,
  active: true,
});

const offer = (price: number) => ({ price, durationMinutes: 45, active: true });

const barber = (id: string, name: string, offerings: Barber['offerings']): Barber => ({
  id,
  userId: null,
  name,
  rank: 'Master Barber',
  bio: '',
  specialties: [],
  shift: 'afternoon',
  workDays: [1, 2, 3, 4, 5, 6],
  chairNumber: 1,
  rating: 0,
  ratingCount: 0,
  cutsCount: 0,
  active: true,
  offerings,
});

const api = vi.hoisted(() => ({ listServices: vi.fn(), listBarbers: vi.fn() }));
const coupons = vi.hoisted(() => ({ checkCoupon: vi.fn() }));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/services/catalogService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/catalogService')>()),
  ...api,
}));
vi.mock('@/services/bookingService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/bookingService')>()),
  ...coupons,
}));

const { default: ServiceStepPage } = await import('./ServiceStepPage');
const { default: BookingPage } = await import('../BookingPage');

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/reservar', element: <BookingPage /> },
      { path: '/reservar/servicio', element: <ServiceStepPage /> },
      { path: '/reservar/barbero', element: <h1>Paso 2</h1> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

const continueButton = () => screen.getByRole('button', { name: /Continuar/ });
const option = (name: string) => screen.getByRole('radio', { name: new RegExp(name) });

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  useBooking.getState().reset();
  api.listServices.mockResolvedValue([
    service('corte', 'Corte Completo', 1),
    service('barba', 'Ritual de Barba', 2),
    service('spa', 'Spa Capilar', 3),
  ]);
  api.listBarbers.mockResolvedValue([
    barber('mateo', 'Mateo Silva', { corte: offer(70), barba: offer(55) }),
    barber('lucas', 'Lucas Navarro', { corte: offer(60), spa: offer(90) }),
  ]);
});

describe('Paso 1 · Selecciona el Servicio', () => {
  it('lista los servicios con precio desde y Continuar deshabilitado', async () => {
    renderAt('/reservar/servicio');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(await screen.findAllByRole('radio')).toHaveLength(3);
    const corte = option('Corte Completo').closest('label')!;
    expect(within(corte).getByText('60 Bs')).toBeInTheDocument();
    expect(within(corte).getByText(/desde/)).toBeInTheDocument();
    expect(continueButton()).toBeDisabled();
  });

  it('selección única y Continuar lleva al paso 2', async () => {
    const router = renderAt('/reservar/servicio');
    await userEvent.click(await screen.findByText('Corte Completo'));
    await userEvent.click(screen.getByText('Spa Capilar'));
    expect(option('Spa Capilar')).toBeChecked();
    expect(option('Corte Completo')).not.toBeChecked();
    expect(useBooking.getState().serviceId).toBe('spa');
    expect(trackFunnel).toHaveBeenCalledWith('service_view', 'spa');
    expect(trackFunnel).not.toHaveBeenCalledWith('service_chosen');
    await userEvent.click(continueButton());
    expect(trackFunnel).toHaveBeenCalledWith('service_chosen');
    expect(router.state.location.pathname).toBe('/reservar/barbero');
  });

  it('el servicio elegido muestra lo que incluye, su categoría y badge TOP si está destacado', async () => {
    api.listServices.mockResolvedValue([
      {
        ...service('corte', 'Corte Completo', 1),
        category: 'combo',
        featured: true,
        includes: ['Corte clásico o moderno', 'Black Mask'],
      },
      service('barba', 'Ritual de Barba', 2),
    ]);
    renderAt('/reservar/servicio');
    await screen.findAllByRole('radio');
    expect(screen.queryByText('Incluye')).toBeNull();
    const corteBefore = option('Corte Completo').closest('label')!;
    expect(within(corteBefore).getByText('Combo')).toBeInTheDocument();
    expect(within(corteBefore).getByText('TOP')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Corte Completo'));
    const corte = option('Corte Completo').closest('label')!;
    expect(within(corte).getByText('Incluye')).toBeInTheDocument();
    expect(within(corte).getByText('Black Mask')).toBeInTheDocument();
  });

  it('/reservar redirige al paso 1 y preselecciona el servicio del Inicio', async () => {
    const router = renderAt('/reservar?servicio=barba');
    expect(await screen.findByRole('radio', { name: /Ritual de Barba/ })).toBeChecked();
    expect(router.state.location.pathname).toBe('/reservar/servicio');
    expect(router.state.location.search).toBe('');
    expect(continueButton()).toBeEnabled();
  });

  it('con barbero del Inicio muestra solo sus servicios con su precio y permite ver todos', async () => {
    renderAt('/reservar/servicio?barbero=mateo');
    expect(await screen.findByText('Mateo Silva')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(
      within(option('Corte Completo').closest('label')!).getByText('70 Bs'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/desde/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByText('Ritual de Barba'));
    expect(useBooking.getState()).toMatchObject({ serviceId: 'barba', barberId: 'mateo' });

    await userEvent.click(screen.getByRole('button', { name: 'Ver todos' }));
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(useBooking.getState()).toMatchObject({ barberId: 'mateo', barberLocked: false });

    await userEvent.click(screen.getByText('Spa Capilar'));
    expect(useBooking.getState()).toMatchObject({ serviceId: 'spa', barberId: null });
  });

  it('ignora ids inválidos', async () => {
    renderAt('/reservar/servicio?servicio=no-existe&barbero=nadie');
    expect(await screen.findAllByRole('radio')).toHaveLength(3);
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();
    expect(useBooking.getState().barberId).toBeNull();
  });

  it('conserva la selección guardada (recarga)', async () => {
    useBooking.setState({ serviceId: 'corte' });
    renderAt('/reservar/servicio');
    expect(await screen.findByRole('radio', { name: /Corte Completo/ })).toBeChecked();
  });

  it('error al cargar con Reintentar', async () => {
    api.listServices.mockRejectedValueOnce(new Error('red'));
    renderAt('/reservar/servicio');
    await userEvent.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findAllByRole('radio')).toHaveLength(3);
  });

  it('cupón en paso 1 muestra banner, deshabilita servicios excluidos y muestra error si es inválido', async () => {
    coupons.checkCoupon.mockResolvedValueOnce({
      code: 'CORTE20',
      type: 'discount',
      label: '20 Bs de descuento',
      discountBs: 20,
      serviceIds: ['corte'],
    });
    renderAt('/reservar/servicio');
    await screen.findAllByRole('radio');
    await userEvent.type(screen.getByLabelText(/¿Tienes un cupón\?/), 'corte20');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(coupons.checkCoupon).toHaveBeenCalledWith('CORTE20');
    const banner = await screen.findByRole('region', { name: 'Cupón aplicado' });
    expect(banner).toHaveTextContent('CORTE20');
    expect(banner).toHaveTextContent('20 Bs de descuento');
    expect(option('Ritual de Barba')).toBeDisabled();
    expect(option('Corte Completo')).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Quitar' }));
    expect(option('Ritual de Barba')).toBeEnabled();

    coupons.checkCoupon.mockRejectedValueOnce(new Error('Ese cupón venció.'));
    await userEvent.type(screen.getByLabelText(/¿Tienes un cupón\?/), 'VIEJO');
    await userEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ese cupón venció.');
  });
});
