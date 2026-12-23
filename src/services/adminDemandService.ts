/**
 * Resumen · Demanda del panel: lo calcula la Cloud Function `getAdminDemand`
 * (resumen-demanda D1, AD3).
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import type { AdminSummaryInput } from './adminSummaryService';
import type { DateRange } from './cashService';

export const GRID_HOURS = Array.from(
  { length: 12 },
  (_, i) => `${String(9 + i).padStart(2, '0')}:00`,
);
/** Columnas lunes … domingo (0 = domingo), como las devuelve el servidor. */
export const GRID_WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAY_LETTER: Record<number, string> = {
  0: 'D',
  1: 'L',
  2: 'M',
  3: 'X',
  4: 'J',
  5: 'V',
  6: 'S',
};

export interface OccupancyCell {
  available: number;
  occupied: number;
  percent: number | null;
}

export interface WeekdaySlots {
  weekday: number;
  available: number;
  occupied: number;
  free: number;
  percent: number | null;
}

export interface AdminDemand {
  period: DateRange | null;
  occupancy: {
    hours?: string[];
    grid: OccupancyCell[][];
    weekdays: WeekdaySlots[];
    available: number;
  };
  slow: { weekdays: number[]; hours: string[] };
  retention: {
    total: number;
    recurring: number;
    lapsed: number;
    newClients: number;
    frequencyDays: number | null;
    almostReward: number;
    cutsRequired: number;
  };
}

export async function getAdminDemand(input: AdminSummaryInput): Promise<AdminDemand> {
  try {
    const call = httpsCallable<AdminSummaryInput, AdminDemand>(functions, 'getAdminDemand');
    return (await call(input)).data;
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'functions/permission-denied') {
      throw new Error('Tu cuenta no tiene acceso al panel.');
    }
    throw new Error('No pudimos cargar la demanda. Intenta de nuevo.');
  }
}

export type Level = 'low' | 'normal' | 'full';
export const levelOf = (percent: number): Level =>
  percent >= 80 ? 'full' : percent >= 45 ? 'normal' : 'low';

/** Enlace a Negocio › Cupones con los días y horas flojos (contrato con `[admin] cupones`). */
export function slowCouponHref(slow: AdminDemand['slow']): string {
  if (!slow.weekdays.length && !slow.hours.length) return '/admin/negocio?tab=cupones';
  const params = new URLSearchParams({ tab: 'cupones' });
  if (slow.weekdays.length) params.set('dias', slow.weekdays.join(','));
  if (slow.hours.length) params.set('horas', slow.hours.join(','));
  return `/admin/negocio?${params.toString().replace(/%2C/g, ',').replace(/%3A/g, ':')}`;
}
