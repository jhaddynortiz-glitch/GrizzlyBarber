import { describe, expect, it, vi } from 'vitest';
import { clearSessionCaches, createSessionCache } from './sessionCache';

const setup = () => {
  let t = 0;
  const cache = createSessionCache<string>(1000, () => t);
  return { cache, advance: (ms: number) => (t += ms) };
};

describe('createSessionCache', () => {
  it('reutiliza la respuesta mientras está vigente y la vuelve a pedir al vencer', async () => {
    const { cache, advance } = setup();
    const load = vi.fn(() => Promise.resolve('a'));
    expect(await cache.get('k', load)).toBe('a');
    advance(999);
    expect(await cache.get('k', load)).toBe('a');
    expect(load).toHaveBeenCalledTimes(1);
    advance(1);
    await cache.get('k', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('claves distintas piden por separado', async () => {
    const { cache } = setup();
    const load = vi.fn(() => Promise.resolve('x'));
    await cache.get('a', load);
    await cache.get('b', load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('dos pedidos simultáneos comparten una llamada', async () => {
    const { cache } = setup();
    const load = vi.fn(() => Promise.resolve('a'));
    const [x, y] = await Promise.all([cache.get('k', load), cache.get('k', load)]);
    expect([x, y]).toEqual(['a', 'a']);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('no guarda errores', async () => {
    const { cache } = setup();
    await expect(cache.get('k', () => Promise.reject(new Error('red')))).rejects.toThrow('red');
    expect(await cache.get('k', () => Promise.resolve('ok'))).toBe('ok');
  });

  it('clear invalida, también lo que llega de una llamada en curso', async () => {
    const { cache } = setup();
    let resolve!: (v: string) => void;
    const slow = cache.get('k', () => new Promise<string>((r) => (resolve = r)));
    cache.clear();
    resolve('viejo');
    expect(await slow).toBe('viejo');
    const load = vi.fn(() => Promise.resolve('nuevo'));
    expect(await cache.get('k', load)).toBe('nuevo');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('clearSessionCaches vacía todos los cachés', async () => {
    const { cache } = setup();
    const load = vi.fn(() => Promise.resolve('a'));
    await cache.get('k', load);
    clearSessionCaches();
    await cache.get('k', load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
