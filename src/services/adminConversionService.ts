/**
 * Resumen · Conversión del panel: lo calcula la Cloud Function `getAdminConversion`
 * (resumen-conversion D5, AD3).
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import type { AdminSummaryInput } from './adminSummaryService';
import type { DateRange } from './cashService';

export interface FunnelStep {
  label: string;
  count: number;
  percent: number;
  dropped: number;
}

export interface ServiceConversion {
  serviceId: string;
  name: string;
  views: number;
  booked: number;
  percent: number;
}

export interface AdminConversion {
  period: DateRange;
  visits: number;
  confirmed: number;
  per100: number;
  bookingRate: number;
  funnel: FunnelStep[];
  qr: { attempts: number; confirmed: number; unpaid: number; expired: number };
  services: ServiceConversion[];
  cancellations: {
    total: number;
    percentOfAppointments: number;
    byClient: number;
    byBarber: number;
    reasons: { reason: string; count: number; percent: number }[];
  };
}

export async function getAdminConversion(input: AdminSummaryInput): Promise<AdminConversion> {
  try {
    const call = httpsCallable<AdminSummaryInput, AdminConversion>(functions, 'getAdminConversion');
    return (await call(input)).data;
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'functions/permission-denied') {
      throw new Error('Tu cuenta no tiene acceso al panel.');
    }
    throw new Error('No pudimos cargar la conversión. Intenta de nuevo.');
  }
}

/** 11.9 → "11,9" (es-BO). */
export const formatRate = (n: number) =>
  new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 }).format(n);
