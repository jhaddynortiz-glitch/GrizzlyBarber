import { useCallback, useEffect, useState } from 'react';
import { listAdminBarbers, type AdminBarber } from '@/services/adminBarbersService';

export type AdminBarbersState =
  | { status: 'loading' }
  | { status: 'ready'; barbers: AdminBarber[] }
  | { status: 'error'; message: string };

/** Barberos del panel con recarga (gestion-barberos D1). */
export function useAdminBarbers() {
  const [state, setState] = useState<AdminBarbersState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    listAdminBarbers().then(
      (barbers) => live && setState({ status: 'ready', barbers }),
      (error: Error) => {
        console.error('Barberos: no se pudo cargar la lista', error);
        if (live) setState({ status: 'error', message: error.message });
      },
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  return { state, reload };
}
