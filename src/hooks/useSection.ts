/** Carga asíncrona con estado `loading | error | ready` y reintento (inicio-cliente D2). */
import { useCallback, useEffect, useState } from 'react';

export type Section<T> =
  { status: 'loading' } | { status: 'error'; retry: () => void } | { status: 'ready'; data: T };

/** Ejecuta `load` al montar o cuando cambia `key`; `null` = sección no aplica. */
export function useSection<T>(key: string | null, load: () => Promise<T>): Section<T> | null {
  const [state, setState] = useState<{ key: string | null; attempt: number; section: Section<T> }>({
    key,
    attempt: 0,
    section: { status: 'loading' },
  });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (key === null) return;
    let active = true;
    load().then(
      (data) => active && setState({ key, attempt, section: { status: 'ready', data } }),
      () => active && setState({ key, attempt, section: { status: 'error', retry } }),
    );
    return () => {
      active = false;
    };
    // `load` depende solo de `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, retry]);

  if (key === null) return null;
  // Mientras el efecto aún no corrió para una clave nueva, se muestra "cargando".
  return state.key === key && state.attempt === attempt ? state.section : { status: 'loading' };
}
