/**
 * Resumen · Caja del panel: los totales se calculan en la Cloud Function `getAdminSummary`
 * (resumen-caja D1, AD3); el navegador no lee las citas.
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import type { CashMode, DateRange } from './cashService';

export interface WeekIncome {
  label: string;
  from: string;
  to: string;
  total: number;
  cuts: number;
}

export interface BarberIncome {
  barberId: string;
  name: string;
  total: number;
  percent: number;
  cuts: number;
  rating: number;
  averagePrice: number;
}

export interface AdminSummary {
  period: DateRange;
  previous: DateRange;
  total: number;
  previousTotal: number;
  /** % contra el periodo anterior; `null` si el anterior no tuvo ingresos. */
  change: number | null;
  cuts: number;
  appCuts: number;
  walkInCuts: number;
  averageTicket: number;
  qr: number;
  cash: number;
  qrPercent: number;
  cashPercent: number;
  cancelled: number;
  noShows: number;
  weeks: WeekIncome[];
  bestWeek: number | null;
  barbers: BarberIncome[];
  activeDates: string[];
}

export interface AdminSummaryInput {
  mode: CashMode;
  /** Día elegido "YYYY-MM-DD". */
  anchor: string;
  /** Mes visible del calendario "YYYY-MM". */
  month: string;
}

export async function getAdminSummary(input: AdminSummaryInput): Promise<AdminSummary> {
  try {
    const call = httpsCallable<AdminSummaryInput, AdminSummary>(functions, 'getAdminSummary');
    return (await call(input)).data;
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'functions/permission-denied') {
      throw new Error('Tu cuenta no tiene acceso al panel.');
    }
    throw new Error('No pudimos cargar el resumen. Intenta de nuevo.');
  }
}

const shortMonth = new Intl.DateTimeFormat('es-BO', { month: 'short' });

/** Etiqueta de la variación: "vs Nov", "vs sem. ant." o "vs ayer". */
export function changeLabel(mode: CashMode, previous: DateRange): string {
  if (mode === 'day') return 'vs ayer';
  if (mode === 'week') return 'vs sem. ant.';
  const [y, m] = previous.from.split('-').map(Number);
  const name = shortMonth.format(new Date(y, m - 1, 1)).replace('.', '');
  return `vs ${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

/** Iniciales para el avatar: "Luis Gabriel" → "LG". */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
