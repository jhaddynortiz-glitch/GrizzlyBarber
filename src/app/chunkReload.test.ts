import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearReloadMark, isChunkLoadError, RELOAD_MARK, reloadOnce } from './chunkReload';

function memoryStorage() {
  const data = new Map<string, string>();
  const store = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  return { store, storage: () => store, data };
}

describe('isChunkLoadError', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://x.web.app/assets/HomePage-abc.js',
    'error loading dynamically imported module: https://x.web.app/assets/a.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/index-abc.css',
  ])('detecta "%s"', (message) => {
    expect(isChunkLoadError(new Error(message))).toBe(true);
    expect(isChunkLoadError(new TypeError(message))).toBe(true);
  });

  it('rechaza otros errores', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError({ status: 404 })).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});

describe('reloadOnce', () => {
  let mem: ReturnType<typeof memoryStorage>;
  beforeEach(() => {
    mem = memoryStorage();
  });

  it('recarga la primera vez y deja la marca', () => {
    const reload = vi.fn();
    expect(reloadOnce(mem.storage, reload)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(mem.data.has(RELOAD_MARK)).toBe(true);
  });

  it('no recarga otra vez si la marca existe (sin bucle)', () => {
    const reload = vi.fn();
    reloadOnce(mem.storage, reload);
    expect(reloadOnce(mem.storage, reload)).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('tras borrar la marca puede volver a recargar', () => {
    const reload = vi.fn();
    reloadOnce(mem.storage, reload);
    clearReloadMark(mem.storage);
    expect(reloadOnce(mem.storage, reload)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('sin sessionStorage no recarga', () => {
    const reload = vi.fn();
    const broken = () => {
      throw new Error('SecurityError');
    };
    expect(reloadOnce(broken, reload)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(() => clearReloadMark(broken)).not.toThrow();
  });
});
