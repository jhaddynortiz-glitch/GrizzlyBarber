/**
 * Retorno seguro desde las pantallas legales (/terminos y /privacidad) a la ruta de origen.
 * Diseño: openspec/changes/correcciones-navegacion-y-ui-terminos-privacidad/design.md D1
 */
import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

export interface LegalOriginState {
  from?: string;
}

/** Valida que `state.from` sea una ruta interna de la app (empieza con `/` y no con `//`). */
export function resolveSafeOrigin(state: unknown): string | null {
  if (!state || typeof state !== 'object') return null;
  const from = (state as LegalOriginState).from;
  if (typeof from !== 'string') return null;
  const trimmed = from.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

/**
 * Devuelve una acción para regresar desde /terminos o /privacidad:
 * 1) Si hay un `state.from` interno válido, navega allí.
 * 2) Si hay historial SPA (`history.state.idx > 0`), ejecuta `navigate(-1)`.
 * 3) Caso contrario (acceso directo sin historial), navega al Inicio (`/`).
 */
export function useLegalBack() {
  const navigate = useNavigate();
  const location = useLocation();

  return useCallback(() => {
    const origin = resolveSafeOrigin(location.state);
    if (origin) {
      void navigate(origin);
      return;
    }
    const idx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof idx === 'number' && idx > 0) {
      void navigate(-1);
      return;
    }
    void navigate('/');
  }, [location.state, navigate]);
}
