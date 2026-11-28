/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  // Tests unitarios (Vitest) · ver openspec/changes/calidad-lint-format-test/design.md D4
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    globals: false,
    css: false,
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    // La primera importación del SDK de Firebase puede tardar >5 s en equipos lentos (Windows).
    // Hilos en lugar de procesos: en Windows crear un proceso por archivo tarda ~20 s cada uno.
    pool: 'threads',
    testTimeout: 20_000,
    // Los tests no dependen del modo de pruebas del .env local (VITE_ALLOW_PAST_BOOKINGS).
    env: { VITE_ALLOW_PAST_BOOKINGS: 'false' },
    hookTimeout: 20_000,
  },
});
