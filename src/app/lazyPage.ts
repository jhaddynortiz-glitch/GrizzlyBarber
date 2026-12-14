import type { ComponentType } from 'react';
import { clearReloadMark, isChunkLoadError, reloadOnce } from './chunkReload';

type PageModule = { default: ComponentType };

/**
 * Carga diferida de una página (layout-y-navegacion D1), con recuperación tras un despliegue
 * (recuperar-error-de-version-tras-deploy D2): si el archivo de la versión anterior ya no existe,
 * recarga una vez; si vuelve a fallar, o es otro error, lo muestra el `errorElement` de la raíz.
 */
export const page =
  (load: () => Promise<PageModule>, recover: () => boolean = reloadOnce) =>
  async (): Promise<{ Component: ComponentType }> => {
    try {
      const { default: Component } = await load();
      clearReloadMark();
      return { Component };
    } catch (error) {
      // Mientras la página se recarga, no se muestra la pantalla de error.
      if (isChunkLoadError(error) && recover()) return new Promise(() => {});
      throw error;
    }
  };
