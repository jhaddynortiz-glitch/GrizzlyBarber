import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_BUSINESS_CONFIG, type BusinessConfigPayload } from '@/services/adminConfigService';
import { BusinessSettingsTab } from './BusinessSettingsTab';

const mocks = vi.hoisted(() => ({
  loadBusinessConfig: vi.fn(),
  saveBusinessConfig: vi.fn(),
  uploadQrBnbImage: vi.fn(),
}));

vi.mock('@/services/adminConfigService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/adminConfigService')>();
  return {
    ...actual,
    loadBusinessConfig: mocks.loadBusinessConfig,
    saveBusinessConfig: mocks.saveBusinessConfig,
    uploadQrBnbImage: mocks.uploadQrBnbImage,
  };
});

describe('BusinessSettingsTab', () => {
  beforeEach(() => {
    mocks.loadBusinessConfig.mockReset();
    mocks.saveBusinessConfig.mockReset();
    mocks.uploadQrBnbImage.mockReset();
    mocks.loadBusinessConfig.mockResolvedValue(DEFAULT_BUSINESS_CONFIG);
    mocks.saveBusinessConfig.mockImplementation((payload: BusinessConfigPayload) =>
      Promise.resolve(payload),
    );
  });

  it('carga los bloques de configuración y permite cambiar ventana a 14 días y guardar', async () => {
    const user = userEvent.setup();
    render(<BusinessSettingsTab />);

    expect(await screen.findByText('PAGOS QR Y RESERVAS')).toBeInTheDocument();
    expect(screen.getByText('VENTANA DE RESERVAS')).toBeInTheDocument();
    expect(screen.getByText('TARJETA GRIZZLY')).toBeInTheDocument();
    expect(screen.getByText('REPARTO BARBERO / SALÓN')).toBeInTheDocument();
    expect(screen.getByText('UBICACIÓN Y HORARIO')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '14 días' }));
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));

    await waitFor(() => {
      expect(mocks.saveBusinessConfig).toHaveBeenCalledTimes(1);
    });
    const [saved] = mocks.saveBusinessConfig.mock.calls[0] as [BusinessConfigPayload];
    expect(saved.shop.bookingDays).toBe(14);
    expect(
      await screen.findByText(/Configuración guardada\. Aplica a las próximas reservas/i),
    ).toBeInTheDocument();
  });

  it('elige el flujo de verificación QR y lo guarda', async () => {
    const user = userEvent.setup();
    render(<BusinessSettingsTab />);

    const manual = await screen.findByRole('button', { name: 'Manual · Comprobante' });
    const auto = screen.getByRole('button', { name: 'Automático · API' });
    expect(manual).toHaveAttribute('aria-pressed', 'true');
    await user.click(auto);
    expect(auto).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));

    await waitFor(() => expect(mocks.saveBusinessConfig).toHaveBeenCalledTimes(1));
    const [saved] = mocks.saveBusinessConfig.mock.calls[0] as [BusinessConfigPayload];
    expect(saved.shop.qrVerificationMode).toBe('auto');
  });

  it('muestra el rechazo del servidor si el cobro automático no está disponible', async () => {
    const user = userEvent.setup();
    mocks.saveBusinessConfig.mockRejectedValue(
      new Error('El cobro automático todavía no está disponible.'),
    );
    render(<BusinessSettingsTab />);

    await user.click(await screen.findByRole('button', { name: 'Automático · API' }));
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));
    expect(
      await screen.findByText('El cobro automático todavía no está disponible.'),
    ).toBeInTheDocument();
  });
});
