/**
 * Gestión de barberos del panel (gestion-barberos D1, D4): lista, vista previa y quitar el rol
 * corren en Cloud Functions solo para admin.
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';

export type BarberStatus = 'active' | 'paused' | 'inactive';

export interface AdminBarber {
  id: string;
  name: string;
  chairNumber: number;
  email: string | null;
  status: BarberStatus;
  rating: number;
  ratingCount: number;
  monthCuts: number;
  monthIncome: number;
}

export interface RemoveConflict {
  appointmentId: string;
  date: string;
  startTime: string;
  clientName: string;
  serviceName: string;
}

export interface RemovePreview {
  total: number;
  moves: { appointmentId: string; toBarberId: string; toBarberName: string }[];
  conflicts: RemoveConflict[];
}

export type RemoveResult =
  { removed: true; moved: number } | { removed: false; conflicts: RemoveConflict[] };

function userError(error: unknown, fallback: string): Error {
  if (
    error instanceof FirebaseError &&
    ['functions/permission-denied', 'functions/not-found', 'functions/invalid-argument'].includes(
      error.code,
    )
  ) {
    return new Error(error.message);
  }
  return new Error(fallback);
}

export async function listAdminBarbers(): Promise<AdminBarber[]> {
  try {
    return (await httpsCallable<void, AdminBarber[]>(functions, 'getAdminBarbers')()).data;
  } catch (error) {
    throw userError(error, 'No pudimos cargar a los barberos. Intenta de nuevo.');
  }
}

export async function previewRemoveBarber(barberId: string): Promise<RemovePreview> {
  try {
    const call = httpsCallable<{ barberId: string }, RemovePreview>(
      functions,
      'previewRemoveBarber',
    );
    return (await call({ barberId })).data;
  } catch (error) {
    throw userError(error, 'No pudimos revisar sus citas. Intenta de nuevo.');
  }
}

export async function removeBarber(barberId: string): Promise<RemoveResult> {
  try {
    const call = httpsCallable<{ barberId: string }, RemoveResult>(functions, 'removeBarber');
    return (await call({ barberId })).data;
  } catch (error) {
    throw userError(error, 'No pudimos quitar el rol. Intenta de nuevo.');
  }
}

export const STATUS_LABEL: Record<BarberStatus, string> = {
  active: 'Activo',
  paused: 'En pausa',
  inactive: 'Inactivo',
};
