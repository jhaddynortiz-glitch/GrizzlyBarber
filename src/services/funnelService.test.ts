import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.unmock('@/services/funnelService');
const callable = vi.hoisted(() => vi.fn());
vi.mock('firebase/functions', () => ({ httpsCallable: vi.fn(() => callable) }));
vi.mock('@/config/functions', () => ({ functions: {} }));

const { funnelSessionId, trackFunnel } = await import('./funnelService');

beforeEach(() => {
  sessionStorage.clear();
  callable.mockReset().mockResolvedValue({ data: { counted: true } });
});

describe('funnelService', () => {
  it('el id de sesión es aleatorio y se mantiene en la pestaña', () => {
    const id = funnelSessionId();
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(funnelSessionId()).toBe(id);
    sessionStorage.clear();
    expect(funnelSessionId()).not.toBe(id);
  });

  it('envía el paso con la sesión y el servicio, sin datos personales', async () => {
    trackFunnel('service_view', 'gold');
    await vi.waitFor(() => expect(callable).toHaveBeenCalledOnce());
    expect(callable).toHaveBeenCalledWith({
      sessionId: funnelSessionId(),
      event: 'service_view',
      serviceId: 'gold',
    });
    trackFunnel('home_visit');
    await vi.waitFor(() => expect(callable).toHaveBeenCalledTimes(2));
    expect(callable.mock.calls[1][0]).toEqual({
      sessionId: funnelSessionId(),
      event: 'home_visit',
    });
  });

  it('un fallo no se propaga', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    callable.mockRejectedValue(new Error('offline'));
    expect(() => trackFunnel('slot_chosen')).not.toThrow();
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
  });
});
