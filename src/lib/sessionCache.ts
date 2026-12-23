/**
 * Caché en memoria de respuestas de Cloud Functions durante la sesión de la pestaña
 * (clientes-paginacion-y-contadores D6). No usa `localStorage`: guarda datos personales.
 *
 * - Cada respuesta vale `ttlMs`; después se vuelve a pedir.
 * - Dos pedidos iguales al mismo tiempo comparten una sola llamada.
 * - Un error no se guarda.
 * - `clear()` descarta todo, incluso lo que llegue de una llamada que ya estaba en curso.
 */
export interface SessionCache<T> {
  get(key: string, load: () => Promise<T>): Promise<T>;
  clear(): void;
}

const all = new Set<SessionCache<unknown>>();

export function createSessionCache<T>(
  ttlMs: number,
  now: () => number = () => Date.now(),
): SessionCache<T> {
  const entries = new Map<string, { at: number; value?: T; pending?: Promise<T> }>();
  let generation = 0;

  const cache: SessionCache<T> = {
    get(key, load) {
      const hit = entries.get(key);
      if (hit?.pending) return hit.pending;
      if (hit && now() - hit.at < ttlMs) return Promise.resolve(hit.value as T);

      const gen = generation;
      const pending = load().then(
        (value) => {
          if (gen === generation) entries.set(key, { at: now(), value });
          return value;
        },
        (error: unknown) => {
          if (gen === generation) entries.delete(key);
          throw error;
        },
      );
      entries.set(key, { at: now(), pending });
      return pending;
    },
    clear() {
      generation += 1;
      entries.clear();
    },
  };
  all.add(cache);
  return cache;
}

/** Vacía todos los cachés de sesión (al cerrar sesión). */
export function clearSessionCaches(): void {
  for (const cache of all) cache.clear();
}
