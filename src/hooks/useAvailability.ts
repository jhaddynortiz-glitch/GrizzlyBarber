/**
 * Disponibilidad en vivo de un barbero para los días reservables (`BOOKING_DAYS`, reservar-dia-y-hora D3).
 * Reloj de 1 minuto: los bloques de hoy desaparecen al empezar y las retenciones vencen.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNow } from './useNow';
import {
  BOOKING_DAYS,
  bookingDays,
  watchTakenSlots,
  weekAvailability,
} from '@/services/availabilityService';
import type { DayAvailability } from '@/services/availabilityService';
import { getShop } from '@/services/shopService';
import type { Barber, Slot } from '@/types';
import type { Section } from './useSection';

type SlotsState =
  { key: string; status: 'ready'; slots: Slot[] } | { key: string; status: 'error' };

/** `ownAppointmentId`: la retención de la propia cita pendiente se muestra libre (pago-qr D8). */
export function useAvailability(
  barber: Barber | null,
  ownAppointmentId: string | null = null,
): Section<DayAvailability[]> {
  const now = useNow(60_000);
  const [daysCount, setDaysCount] = useState(BOOKING_DAYS);
  useEffect(() => {
    let active = true;
    getShop()
      .then((shop) => {
        if (active && shop?.bookingDays) setDaysCount(shop.bookingDays);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const days = bookingDays(now, daysCount);
  const daysKey = days.join(',');
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const key = barber ? `${barber.id}|${daysKey}|${attempt}` : '';
  const [state, setState] = useState<SlotsState | null>(null);

  useEffect(() => {
    if (!barber) return;
    return watchTakenSlots(
      barber.id,
      daysKey.split(','),
      (slots) => setState({ key, status: 'ready', slots }),
      () => setState({ key, status: 'error' }),
    );
    // `key` resume barbero, días e intento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return useMemo((): Section<DayAvailability[]> => {
    if (!barber || !state || state.key !== key) return { status: 'loading' };
    if (state.status === 'error') return { status: 'error', retry };
    const slots = state.slots.filter(
      (s) => !(s.status === 'held' && ownAppointmentId && s.appointmentId === ownAppointmentId),
    );
    return { status: 'ready', data: weekAvailability(barber, slots, now, daysCount) };
  }, [barber, state, key, now, retry, ownAppointmentId, daysCount]);
}
