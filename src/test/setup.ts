import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// El embudo no sale a la red en los tests; cada test puede revisar las llamadas.
vi.mock('@/services/funnelService', () => ({
  trackFunnel: vi.fn(),
  funnelSessionId: () => 'test-session',
}));

// jsdom no implementa ResizeObserver; algunas primitivas de Radix lo usan.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

afterEach(() => {
  cleanup();
});
