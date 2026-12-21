import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AdminCoupon, Barber, ServiceItem } from '@/types';

const api = vi.hoisted(() => ({
  listAdminCoupons: vi.fn(),
  saveAdminCoupon: vi.fn(),
  toggleAdminCoupon: vi.fn(),
}));

vi.mock('@/services/adminCouponsService', () => api);

const { AdminCouponsTab } = await import('./AdminCouponsTab');

const services: ServiceItem[] = [
  {
    id: 'corte',
    name: 'Corte Clásico',
    description: 'Corte',
    category: 'hair',
    basePrice: 50,
    baseDuration: 60,
    featured: false,
    order: 1,
    active: true,
  },
];

const barbers: Barber[] = [
  {
    id: 'marco',
    userId: null,
    name: 'Marco',
    rank: 'Master',
    bio: '',
    specialties: [],
    shift: 'afternoon',
    workDays: [1, 2, 3, 4, 5, 6],
    chairNumber: 1,
    rating: 5,
    ratingCount: 1,
    cutsCount: 10,
    active: true,
    offerings: {},
  },
];

const baseCoupon = (overrides: Partial<AdminCoupon> = {}): AdminCoupon => ({
  code: 'PRUEBA321',
  type: 'discount',
  label: '10 Bs de descuento',
  discountBs: 10,
  serviceIds: [],
  barberIds: [],
  validDays: [2, 6],
  validHours: ['13:00', '20:00'],
  maxUses: 1,
  maxUsesPerClient: 1,
  usedCount: 1,
  validFrom: '2026-12-21',
  validUntil: '2027-01-04',
  active: true,
  ...overrides,
});

function renderTab() {
  return render(
    <MemoryRouter>
      <AdminCouponsTab services={services} barbers={barbers} />
    </MemoryRouter>,
  );
}

describe('AdminCouponsTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra la barra de usos dinámica según maxUses', async () => {
    api.listAdminCoupons.mockResolvedValue([
      baseCoupon({ code: 'UNO1', maxUses: 1, usedCount: 1 }),
      baseCoupon({ code: 'TRES3', maxUses: 3, usedCount: 1 }),
      baseCoupon({ code: 'VEINTE20', maxUses: 20, usedCount: 5 }),
    ]);

    renderTab();
    expect(await screen.findByText('UNO1')).toBeInTheDocument();

    const uno = screen.getByTestId('coupon-progress-UNO1');
    expect(uno.children).toHaveLength(1);
    expect(uno.children[0]).toHaveClass('bg-primary');

    const tres = screen.getByTestId('coupon-progress-TRES3');
    expect(tres.children).toHaveLength(3);
    expect(tres.children[0]).toHaveClass('bg-primary');
    expect(tres.children[1]).toHaveClass('bg-surface-high');

    const veinte = screen.getByTestId('coupon-progress-VEINTE20');
    expect(veinte.firstElementChild).toHaveStyle({ width: '25%' });
  });

  it('permite crear un cupón y luego editarlo guardando los cambios', async () => {
    const created = baseCoupon({
      code: 'NUEVO10',
      label: 'Promo inicial',
      maxUses: 20,
      usedCount: 0,
    });
    const updated = { ...created, label: 'Promo editada', maxUses: 25 };

    api.listAdminCoupons
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([created])
      .mockResolvedValueOnce([updated]);
    api.saveAdminCoupon.mockResolvedValue({ code: 'NUEVO10' });

    renderTab();
    expect(await screen.findByText(/Aún no hay cupones creados/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Cupón' }));
    await userEvent.type(screen.getByLabelText('Código'), 'nuevo10');
    await userEvent.type(screen.getByLabelText(/Texto visible para el cliente/), 'Promo inicial');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar y activar cupón' }));

    expect(api.saveAdminCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'NUEVO10', label: 'Promo inicial', maxUses: 20 }),
    );
    expect(await screen.findByText('NUEVO10')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    const labelInput = screen.getByLabelText(/Texto visible para el cliente/);
    await userEvent.clear(labelInput);
    await userEvent.type(labelInput, 'Promo editada');
    await userEvent.click(screen.getByRole('button', { name: 'Aumentar límite' }));
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

    expect(api.saveAdminCoupon).toHaveBeenLastCalledWith(
      expect.objectContaining({ code: 'NUEVO10', label: 'Promo editada', maxUses: 25 }),
    );
    expect(await screen.findByText('Usos: 0 / 25')).toBeInTheDocument();
  });
});
