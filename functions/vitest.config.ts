import { defineConfig } from 'vitest/config';

// Configuración propia para no heredar la del frontend (jsdom, setup de React).
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
});
