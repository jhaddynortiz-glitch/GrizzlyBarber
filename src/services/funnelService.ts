/**
 * Pasos del embudo de la web (AD6; resumen-conversion D2–D3). Se envían a `trackFunnelEvent`
 * sin esperar la respuesta: un fallo nunca frena la reserva. Sin datos personales: solo un id de
 * sesión aleatorio por pestaña, que no se vincula a la cuenta.
 */
export type FunnelEvent =
  'home_visit' | 'service_view' | 'service_chosen' | 'barber_chosen' | 'slot_chosen';

const SESSION_KEY = 'gb-funnel-session';

/** Id de sesión de esta pestaña (se crea la primera vez). */
export function funnelSessionId(storage: Storage = sessionStorage): string {
  let id = storage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    storage.setItem(SESSION_KEY, id);
  }
  return id;
}

/** Informa un paso. `serviceId` solo para `service_view`. */
export function trackFunnel(event: FunnelEvent, serviceId?: string): void {
  void (async () => {
    try {
      const [{ httpsCallable }, { functions }] = await Promise.all([
        import('firebase/functions'),
        import('@/config/functions'),
      ]);
      await httpsCallable(
        functions,
        'trackFunnelEvent',
      )({
        sessionId: funnelSessionId(),
        event,
        ...(serviceId ? { serviceId } : {}),
      });
    } catch (error) {
      console.warn('Embudo: no se pudo registrar el paso', event, error);
    }
  })();
}
