/**
 * Usuarios del panel (usuarios-clientes D3, D4): lista y ficha de clientes, calculadas en
 * Cloud Functions solo para admin. Solo lectura. La lista se guarda en un caché de sesión
 * (clientes-paginacion-y-contadores D6); la ficha se pide siempre.
 */
import { FirebaseError } from 'firebase/app';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/config/functions';
import { createSessionCache } from '@/lib/sessionCache';

/** Vigencia de una página de la lista en el caché. */
export const CLIENTS_CACHE_MS = 2 * 60_000;

export type ClientFilter = 'all' | 'frequent' | 'reward';
export type ClientBadge = 'incomplete' | 'rewards' | 'cancelled' | 'new' | 'stamps';

export interface ClientTotals {
  total: number;
  newThisMonth: number;
  /** % de clientes con 1+ cortes que tienen 2+; null si nadie tiene cortes. */
  returningPct: number | null;
}

export interface AdminClientRow {
  uid: string;
  name: string;
  memberCode: string | null;
  phone: string | null;
  cuts: number;
  spent: number;
  cancelled: number;
  stamps: number;
  rewards: number;
  badge: ClientBadge;
  incomplete: boolean;
}

export interface AdminClientsPage {
  totals: ClientTotals;
  cutsRequired: number;
  clients: AdminClientRow[];
  /** `uid` del último cliente de la página; null al final de la lista. */
  nextCursor: string | null;
}

export interface AdminClientsQuery {
  query: string;
  filter: ClientFilter;
  /** "" para la primera página. */
  cursor: string;
}

export interface ClientAppointmentItem {
  date: string;
  startTime: string;
  serviceName: string;
  barberName: string;
  price: number;
  status: string;
  stars: number | null;
}

export interface AdminClientDetail {
  uid: string;
  name: string;
  email: string;
  phone: string | null;
  memberCode: string | null;
  provider: 'google' | 'password';
  /** "YYYY-MM-DD" (hora de Bolivia). */
  createdAt: string | null;
  incomplete: boolean;
  stats: { cuts: number; spent: number; cancelled: number; lastVisit: string | null };
  stamps: number;
  cutsRequired: number;
  rewards: number;
  haircutProfile: { style?: string; sides?: string; beard?: string; finish?: string };
  appointmentsCount: number;
  appointments: ClientAppointmentItem[];
}

/** Error con mensaje para el admin; `notFound` distingue "No encontramos a este cliente". */
export class AdminClientsError extends Error {
  constructor(
    message: string,
    readonly notFound = false,
  ) {
    super(message);
  }
}

function userError(error: unknown, fallback: string): AdminClientsError {
  if (error instanceof FirebaseError) {
    if (error.code === 'functions/not-found') {
      return new AdminClientsError('No encontramos a este cliente.', true);
    }
    if (['functions/permission-denied', 'functions/invalid-argument'].includes(error.code)) {
      return new AdminClientsError(error.message);
    }
  }
  return new AdminClientsError(fallback);
}

const clientsCache = createSessionCache<AdminClientsPage>(CLIENTS_CACHE_MS);

/** Una página de la lista; repetir filtro, búsqueda y cursor dentro de 2 minutos no llama. */
export function fetchAdminClients(input: AdminClientsQuery): Promise<AdminClientsPage> {
  const key = JSON.stringify([input.filter, input.query.trim().toLowerCase(), input.cursor]);
  return clientsCache.get(key, async () => {
    try {
      const call = httpsCallable<AdminClientsQuery, AdminClientsPage>(functions, 'getAdminClients');
      return (await call(input)).data;
    } catch (error) {
      throw userError(error, 'No pudimos cargar a los clientes. Intenta de nuevo.');
    }
  });
}

/** Descarta la lista guardada: botón Actualizar y acciones que cambian clientes. */
export function invalidateAdminClients(): void {
  clientsCache.clear();
}

export async function fetchAdminClient(uid: string): Promise<AdminClientDetail> {
  try {
    const call = httpsCallable<{ uid: string }, AdminClientDetail>(functions, 'getAdminClient');
    return (await call({ uid })).data;
  } catch (error) {
    throw userError(error, 'No pudimos cargar la ficha. Intenta de nuevo.');
  }
}
