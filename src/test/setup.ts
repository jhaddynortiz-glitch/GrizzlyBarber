import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { clearSessionCaches } from '@/lib/sessionCache';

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

// Los cachés de sesión (catálogo, panel) viven en memoria del módulo: cada test empieza vacío.
afterEach(() => {
  cleanup();
  clearSessionCaches();
});
