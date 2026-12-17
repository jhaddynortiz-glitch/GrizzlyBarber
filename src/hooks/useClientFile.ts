import { useEffect, useState } from 'react';
import { getClientFile, type ClientFile } from '@/services/agendaService';

/** Carga la ficha del cliente de una cita (para el barbero). */
export function useClientFile(appointmentId: string, asAdmin = false) {
  const [state, setState] = useState<
    { id: string; file: ClientFile } | { id: string; error: string } | null
  >(null);
  useEffect(() => {
    let active = true;
    (asAdmin ? getClientFile(appointmentId, true) : getClientFile(appointmentId)).then(
      (file) => active && setState({ id: appointmentId, file }),
      (error: unknown) =>
        active &&
        setState({
          id: appointmentId,
          error: error instanceof Error ? error.message : 'No pudimos cargar la ficha.',
        }),
    );
    return () => {
      active = false;
    };
  }, [appointmentId, asAdmin]);
  return state?.id === appointmentId ? state : null;
}
