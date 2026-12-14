import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RELOAD_MARK } from './chunkReload';
import { page } from './lazyPage';

const Dummy = () => null;
const chunkError = () =>
  new TypeError('Failed to fetch dynamically imported module: /assets/HomePage-old.js');

/** Resuelve `true` si la promesa sigue pendiente tras vaciar la cola de microtareas. */
async function isPending(promise: Promise<unknown>) {
  let settled = false;
  promise.then(
    () => (settled = true),
    () => (settled = true),
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  return !settled;
}

beforeEach(() => sessionStorage.clear());

describe('page', () => {
  it('devuelve el componente y borra la marca de recarga', async () => {
    sessionStorage.setItem(RELOAD_MARK, '1');
    const result = await page(() => Promise.resolve({ default: Dummy }))();
    expect(result.Component).toBe(Dummy);
    expect(sessionStorage.getItem(RELOAD_MARK)).toBeNull();
  });

  it('ante un error de carga de módulo recarga y no muestra el error', async () => {
    const recover = vi.fn(() => true);
    const loading = page(() => Promise.reject(chunkError()), recover)();
    expect(await isPending(loading)).toBe(true);
    expect(recover).toHaveBeenCalledOnce();
  });

  it('si ya recargó, relanza el error para la pantalla de error', async () => {
    const recover = vi.fn(() => false);
    await expect(page(() => Promise.reject(chunkError()), recover)()).rejects.toThrow(
      'Failed to fetch dynamically imported module',
    );
  });

  it('otro error se relanza sin recargar', async () => {
    const recover = vi.fn(() => true);
    await expect(page(() => Promise.reject(new Error('boom')), recover)()).rejects.toThrow('boom');
    expect(recover).not.toHaveBeenCalled();
  });
});
