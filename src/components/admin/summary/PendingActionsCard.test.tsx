import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ fetchIncidentCounts: vi.fn() }));
vi.mock('@/services/adminBookingsService', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...api,
}));
const { PendingActionsCard } = await import('./PendingActionsCard');

const renderCard = () =>
  render(
    <MemoryRouter>
      <PendingActionsCard />
    </MemoryRouter>,
  );

beforeEach(() => api.fetchIncidentCounts.mockReset());

describe('PendingActionsCard', () => {
  it('muestra cuántas incidencias hay y enlaza a Reservas', async () => {
    api.fetchIncidentCounts.mockResolvedValue({ paymentReview: 2, refundPending: 1 });
    renderCard();
    expect(await screen.findByText('2 pagos QR por verificar')).toBeInTheDocument();
    expect(screen.getByText('1 devolución pendiente')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver en Reservas/ })).toHaveAttribute(
      'href',
      '/admin/reservas',
    );
  });

  it('sin incidencias lo dice y no enlaza', async () => {
    api.fetchIncidentCounts.mockResolvedValue({ paymentReview: 0, refundPending: 0 });
    renderCard();
    expect(await screen.findByText('Sin acciones pendientes.')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('si falla lo avisa sin romper el Resumen', async () => {
    api.fetchIncidentCounts
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue({ paymentReview: 0, refundPending: 0 });
    renderCard();
    expect(
      await screen.findByText('No pudimos cargar las acciones pendientes.'),
    ).toBeInTheDocument();
  });
});
