/**
 * Recuperación tras publicar una versión nueva (recuperar-error-de-version-tras-deploy D1).
 * Una pestaña abierta con la versión anterior pide archivos JS que ya no existen: se recarga
 * la página una sola vez para tomar la versión nueva, con una marca que evita bucles.
 */

export const RELOAD_MARK = 'grizzly:chunk-reload';

type MarkStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Mensajes de error de carga de módulo según navegador (Chrome, Firefox, Safari y Vite). */
const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /unable to preload css/i,
];

/** `true` si el error es de carga de un archivo JS/CSS diferido. */
export function isChunkLoadError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : undefined;
  return !!message && CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

const browserStorage = (): MarkStorage => window.sessionStorage;
const browserReload = () => window.location.reload();

/**
 * Recarga la página si no se recargó ya por este motivo. Devuelve `true` si recarga.
 * Si `sessionStorage` no está disponible, no recarga: mejor la pantalla de error que un bucle.
 */
export function reloadOnce(
  storage: () => MarkStorage = browserStorage,
  reload: () => void = browserReload,
): boolean {
  try {
    const store = storage();
    if (store.getItem(RELOAD_MARK)) return false;
    store.setItem(RELOAD_MARK, String(Date.now()));
  } catch {
    return false;
  }
  reload();
  return true;
}

/** Borra la marca: una carga correcta permite recuperar un fallo posterior. */
export function clearReloadMark(storage: () => MarkStorage = browserStorage): void {
  try {
    storage().removeItem(RELOAD_MARK);
  } catch {
    // Sin sessionStorage no hay marca que borrar.
  }
}
