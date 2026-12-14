import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShopInfo } from '@/types';

const getShop = vi.fn<() => Promise<ShopInfo | null>>();
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('@/services/shopService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/shopService')>()),
  getShop: () => getShop(),
}));
const { LocationSection } = await import('./LocationSection');

const h = { start: 9, end: 21 };
const SHOP: ShopInfo = {
  name: 'Grizzly Barber',
  address: 'Calle J. Gutiérrez Guerra',
  city: 'La Paz',
  barberSharePercent: 70,
  depositAmount: 10,
  paymentAccount: null,
  location: { lat: -16.5, lng: -68.12 },
  openingHours: { '0': null, '1': h, '2': h, '3': h, '4': h, '5': h, '6': h },
};
const MONDAY = new Date('2026-12-14T15:00:00Z');
const SUNDAY = new Date('2026-12-13T15:00:00Z');

describe('Nuestra ubicación (inicio-ubicacion)', () => {
  beforeEach(() => getShop.mockReset());

  it('muestra los datos de la barbería, el horario y "Abierto hoy"', async () => {
    getShop.mockResolvedValue(SHOP);
    render(<LocationSection now={MONDAY} />);
    expect(await screen.findByRole('region', { name: /Nuestra ubicación/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Grizzly Barber' })).toBeInTheDocument();
    expect(screen.getByText('Calle J. Gutiérrez Guerra')).toBeInTheDocument();
    expect(screen.getByText('Lun a Sáb · 09:00 – 21:00')).toBeInTheDocument();
    expect(screen.getByText('Abierto hoy')).toBeInTheDocument();
    expect(screen.getByTitle('Mapa de Grizzly Barber')).toHaveAttribute('loading', 'lazy');
  });

  it('"Cómo llegar" abre Google Maps con las coordenadas en otra pestaña', async () => {
    getShop.mockResolvedValue(SHOP);
    render(<LocationSection now={MONDAY} />);
    const link = await screen.findByRole('link', { name: /Cómo llegar en Google Maps/ });
    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=-16.5%2C-68.12',
    );
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('los botones + y − cambian el zoom del mapa dentro de sus límites', async () => {
    getShop.mockResolvedValue(SHOP);
    render(<LocationSection now={MONDAY} />);
    const map = await screen.findByTitle('Mapa de Grizzly Barber');
    expect(map.getAttribute('src')).toContain('&z=17&');

    await userEvent.click(screen.getByRole('button', { name: 'Acercar mapa' }));
    expect(map.getAttribute('src')).toContain('&z=18&');

    const zoomOut = screen.getByRole('button', { name: 'Alejar mapa' });
    for (let i = 0; i < 10; i++) await userEvent.click(zoomOut);
    expect(map.getAttribute('src')).toContain('&z=12&');
    expect(zoomOut).toBeDisabled();
  });

  it('el domingo muestra "Cerrado hoy"', async () => {
    getShop.mockResolvedValue(SHOP);
    render(<LocationSection now={SUNDAY} />);
    expect(await screen.findByText('Cerrado hoy')).toBeInTheDocument();
  });

  it('sin horario de atención no muestra horario ni estado', async () => {
    getShop.mockResolvedValue({ ...SHOP, openingHours: null });
    render(<LocationSection now={MONDAY} />);
    await screen.findByRole('region', { name: /Nuestra ubicación/ });
    expect(screen.queryByText(/Abierto hoy|Cerrado hoy/)).not.toBeInTheDocument();
  });

  it('sin datos de la barbería no muestra la sección', async () => {
    getShop.mockResolvedValue(null);
    const { container } = render(<LocationSection now={MONDAY} />);
    expect(screen.getByTestId('location-loading')).toBeInTheDocument();
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it('si falla la lectura no muestra la sección', async () => {
    getShop.mockRejectedValueOnce(new Error('offline'));
    const { container } = render(<LocationSection now={MONDAY} />);
    expect(screen.getByTestId('location-loading')).toBeInTheDocument();
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
  });
});
