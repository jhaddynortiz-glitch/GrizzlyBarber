/**
 * Perfil del barbero (Figma 41:16709): documento en vivo, días inactivos, horas bloqueadas
 * y oferta. Diseño: openspec/changes/perfil-barbero-pantalla/design.md D1–D4.
 */
import { FirebaseError } from 'firebase/app';
import { doc, onSnapshot } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db } from '@/config/firestore';
import { functions } from '@/config/functions';
import { storage } from '@/config/storage';
import { laPazDateKey } from '@/lib/boliviaTime';
import type { Appointment, Barber, Slot, WeeklySchedule, WorkHours } from '@/types';
import {
  blockStartsOn,
  dateAt,
  hoursOn,
  hoursOnDate,
  type ScheduleSource,
} from './availabilityService';
import { invalidateCatalog } from './catalogService';

/** Documento del barbero en vivo. */
export function watchBarber(
  barberId: string,
  onChange: (barber: Barber | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(db, 'barbers', barberId),
    (snap) =>
      onChange(snap.exists() ? ({ offerings: {}, ...snap.data(), id: snap.id } as Barber) : null),
    onError,
  );
}

export const slotDocId = (barberId: string, date: string, startTime: string) =>
  `${barberId}_${date}_${startTime.replace(':', '')}`;

/** Bloquea una hora libre vía servidor (valida ventana, jornada y citas/retenciones activas). */
export async function blockHour(
  barberId: string,
  date: string,
  startTime: string,
  asAdmin = false,
) {
  try {
    await httpsCallable(
      functions,
      'toggleHourBlock',
    )({ date, startTime, block: true, ...(asAdmin ? { barberId } : {}) });
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      [
        'functions/invalid-argument',
        'functions/failed-precondition',
        'functions/permission-denied',
        'functions/not-found',
      ].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos bloquear la hora. Intenta de nuevo.');
  }
}

/** Desbloquea una hora bloqueada puntualmente vía servidor. */
export async function unblockHour(
  barberId: string,
  date: string,
  startTime: string,
  asAdmin = false,
) {
  try {
    await httpsCallable(
      functions,
      'toggleHourBlock',
    )({ date, startTime, block: false, ...(asAdmin ? { barberId } : {}) });
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      [
        'functions/invalid-argument',
        'functions/failed-precondition',
        'functions/permission-denied',
        'functions/not-found',
      ].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos desbloquear la hora. Intenta de nuevo.');
  }
}

/** Marca o desmarca un día inactivo vía Cloud Function `setBarberDayInactive`. */
export async function setDayInactive(
  barberId: string,
  date: string,
  inactive: boolean,
  asAdmin = false,
): Promise<void> {
  try {
    await httpsCallable(
      functions,
      'setBarberDayInactive',
    )({ date, inactive, ...(asAdmin ? { barberId } : {}) });
    invalidateCatalog();
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied', 'functions/not-found'].includes(
        error.code,
      )
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos actualizar la disponibilidad del día. Intenta de nuevo.');
  }
}

/** Marca o desmarca un día inactivo desde el panel admin vía Cloud Function + adminLog. */
export async function setAdminDayInactive(
  barberId: string,
  date: string,
  inactive: boolean,
): Promise<void> {
  return setDayInactive(barberId, date, inactive, true);
}

/**
 * Habilita un día de descanso con su horario, o lo desactiva con `null` (dia-extra-barbero D2).
 * Lo valida la Function `setExtraDay`.
 */
export async function setExtraDay(
  date: string,
  hours: WorkHours | null,
  barberId?: string,
): Promise<void> {
  try {
    await httpsCallable(
      functions,
      'setExtraDay',
    )({ date, hours, ...(barberId ? { barberId } : {}) });
    invalidateCatalog();
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied', 'functions/not-found'].includes(
        error.code,
      )
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos guardar el día. Intenta de nuevo.');
  }
}

/** Guarda el horario semanal base del barbero vía Cloud Function `setWeeklySchedule`. */
export async function saveWeeklySchedule(
  schedule: WeeklySchedule,
  barberId?: string,
): Promise<void> {
  try {
    await httpsCallable(
      functions,
      'setWeeklySchedule',
    )({ schedule, ...(barberId ? { barberId } : {}) });
    invalidateCatalog();
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied', 'functions/not-found'].includes(
        error.code,
      )
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos guardar el horario semanal. Intenta de nuevo.');
  }
}

/** Construye el mapa `'0'..'6'` inicial a partir del horario efectivo actual del barbero. */
export function initialWeeklySchedule(barber: ScheduleSource): WeeklySchedule {
  const out = {} as WeeklySchedule;
  for (const key of ['0', '1', '2', '3', '4', '5', '6'] as const) {
    out[key] = hoursOn(barber, Number(key));
  }
  return out;
}

/** Citas activas y retenciones vigentes (desde hoy) que quedan fuera de `nextSchedule`. */
export function weeklyScheduleConflicts(
  appointments: Appointment[],
  slots: Pick<Slot, 'date' | 'startTime' | 'status' | 'heldUntil'>[],
  nextSchedule: WeeklySchedule,
  now: Date,
): { appointments: Appointment[]; holdsCount: number; total: number } {
  const today = laPazDateKey(now);
  const outside = (date: string, time: string) => {
    const h = nextSchedule[String(dateAt(date).getDay())] ?? null;
    return h === null || hourOf(time) < h.start || hourOf(time) >= h.end;
  };
  const affectedAppts = appointments.filter(
    (a) =>
      a.date >= today &&
      ACTIVE_APPT_STATUSES.has(a.status) &&
      (outside(a.date, a.startTime) || (a.extraSlots ?? []).some((t) => outside(a.date, t))),
  );
  const holdsCount = slots.filter(
    (s) =>
      s.date >= today &&
      s.status === 'held' &&
      s.heldUntil !== null &&
      s.heldUntil.getTime() > now.getTime() &&
      outside(s.date, s.startTime),
  ).length;
  return {
    appointments: affectedAppts,
    holdsCount,
    total: affectedAppts.length + holdsCount,
  };
}

/** Crea o edita la oferta de un servicio (Function `setOffering`, valida en el servidor). */
export async function saveOffering(input: {
  serviceId: string;
  price: number;
  durationMinutes: number;
  active: boolean;
  barberId?: string;
}): Promise<void> {
  try {
    await httpsCallable(functions, 'setOffering')(input);
    invalidateCatalog();
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied'].includes(error.code)
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos guardar el servicio. Intenta de nuevo.');
  }
}

/** Crea un servicio nuevo en el catálogo y lo activa en la oferta del barbero (Function `createService`). */
export async function createService(input: {
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  imageUrl?: string;
  barberId?: string;
}): Promise<{ serviceId: string }> {
  try {
    const call = httpsCallable<typeof input, { serviceId: string }>(functions, 'createService');
    const { data } = await call(input);
    invalidateCatalog();
    return data;
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied', 'functions/not-found'].includes(
        error.code,
      )
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos crear el servicio. Intenta de nuevo.');
  }
}

const MAX_BARBER_IMAGE_BYTES = 5 * 1024 * 1024;

/** Sube la foto de perfil del barbero a Storage (`barbers/{barberId}/...`) y devuelve su URL pública. */
export async function uploadBarberImage(barberId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('La foto de perfil debe ser una imagen.');
  }
  if (file.size >= MAX_BARBER_IMAGE_BYTES) {
    throw new Error('La foto pesa 5 MB o más. Elige una imagen más liviana.');
  }
  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const fileRef = ref(storage, `barbers/${barberId}/${Date.now()}-${cleanName}`);
  await uploadBytes(fileRef, file, { contentType: file.type });
  return getDownloadURL(fileRef);
}

/** Actualiza el perfil público del barbero vía Cloud Function (`updateBarberProfile`). */
export async function updateBarberProfile(input: {
  name: string;
  rank: string;
  bio: string;
  specialties: string[];
  imageUrl?: string;
}): Promise<void> {
  try {
    await httpsCallable(functions, 'updateBarberProfile')(input);
    invalidateCatalog();
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      ['functions/invalid-argument', 'functions/permission-denied', 'functions/not-found'].includes(
        error.code,
      )
    ) {
      throw new Error(error.message);
    }
    throw new Error('No pudimos actualizar tu perfil. Intenta de nuevo.');
  }
}

export type HourState = 'booked' | 'holding' | 'blocked' | 'free';

export interface ProfileHour {
  startTime: string;
  state: HourState;
  /** Nombre del cliente si hay cita. */
  clientName: string | null;
  /** Motivo del bloqueo recurrente (se edita en la hoja "Bloquear hora"). */
  reason: string | null;
  past: boolean;
  current: boolean;
}

export interface ProfileDay {
  date: string;
  workable: boolean;
  inactive: boolean;
  /** Según su horario semanal descansa ese día (se puede habilitar como día extra). */
  restDay: boolean;
  /** Horario base semanal de ese día de la semana, o `null` si es descanso. */
  baseHours: WorkHours | null;
  /** Horario del día especial habilitado (`extraDays[date]`), o `null`. */
  extra: WorkHours | null;
  /** Horario efectivo del día (especial o base), o `null` si no trabaja. */
  activeHours: WorkHours | null;
  hours: ProfileHour[];
  /** Bloques libres que aún no empezaron. */
  free: number;
  /** Citas confirmadas del día. */
  confirmed: Appointment[];
  /** Todas las citas activas del día (`confirmed`, `awaiting_payment`, `payment_review`). */
  activeAppointments: Appointment[];
  /** Retenciones activas en `slots` del día. */
  activeHolds: { startTime: string }[];
}

const ACTIVE_APPT_STATUSES = new Set<Appointment['status']>([
  'confirmed',
  'awaiting_payment',
  'payment_review',
]);

const hourOf = (time: string) => Number(time.split(':')[0]);

/** Citas activas y retenciones vigentes que quedan fuera de `nextHours` (`null` = día apagado). */
export function conflictsOutsideHours(
  day: Pick<ProfileDay, 'activeAppointments' | 'activeHolds'>,
  nextHours: WorkHours | null,
): { appointments: Appointment[]; holdsCount: number; total: number } {
  const outside = (time: string) =>
    nextHours === null || hourOf(time) < nextHours.start || hourOf(time) >= nextHours.end;
  const appointments = day.activeAppointments.filter(
    (a) => outside(a.startTime) || (a.extraSlots ?? []).some(outside),
  );
  const holdsCount = day.activeHolds.filter((h) => outside(h.startTime)).length;
  return { appointments, holdsCount, total: appointments.length + holdsCount };
}

/** Arma el día del perfil (pura): bloques del turno con cita, retención, bloqueo o libre. */
export function profileDay(
  barber: ScheduleSource & Pick<Barber, 'blockedDates' | 'blockRules'>,
  date: string,
  appointments: Appointment[],
  slots: Pick<Slot, 'date' | 'startTime' | 'status' | 'heldUntil'>[],
  now: Date,
): ProfileDay {
  const weekday = dateAt(date).getDay();
  const baseHours = hoursOn(barber, weekday);
  const restDay = baseHours === null;
  const extra = barber.extraDays?.[date] ?? null;
  const activeHours = hoursOnDate(barber, date);
  const workable = activeHours !== null;
  const inactive = (barber.blockedDates ?? []).includes(date);
  const dayAppts = appointments.filter((a) => a.date === date);
  const confirmed = dayAppts.filter((a) => a.status === 'confirmed');
  const activeAppointments = dayAppts.filter((a) => ACTIVE_APPT_STATUSES.has(a.status));
  const daySlots = slots.filter((s) => s.date === date);
  const activeHolds = daySlots
    .filter(
      (s) => s.status === 'held' && s.heldUntil !== null && s.heldUntil.getTime() > now.getTime(),
    )
    .map((s) => ({ startTime: s.startTime }));

  const hours = (workable ? blockStartsOn(barber, date) : []).map((startTime): ProfileHour => {
    const start = dateAt(date, startTime).getTime();
    // Una cita para 2 personas ocupa también la hora siguiente (cupones-y-promociones D4).
    const appt = dayAppts.find(
      (a) =>
        (a.startTime === startTime || (a.extraSlots ?? []).includes(startTime)) &&
        (a.status === 'confirmed' || a.status === 'completed'),
    );
    const slot = daySlots.find((s) => s.startTime === startTime);
    const holding =
      slot?.status === 'held' &&
      slot.heldUntil !== null &&
      slot.heldUntil.getTime() > now.getTime();
    const rule = (barber.blockRules ?? []).find(
      (r) => r.weekdays.includes(weekday) && r.times.includes(startTime),
    );
    const state: HourState = appt
      ? 'booked'
      : rule && slot?.status !== 'booked' && slot?.status !== 'walk_in'
        ? 'blocked'
        : slot && slot.status !== 'held'
          ? slot.status === 'blocked'
            ? 'blocked'
            : 'booked'
          : holding
            ? 'holding'
            : 'free';
    return {
      startTime,
      state,
      clientName: appt ? appt.clientName || 'Cliente' : null,
      reason:
        !appt && rule && slot?.status !== 'booked' && slot?.status !== 'walk_in'
          ? rule.reason
          : null,
      past: start + 3_600_000 <= now.getTime(),
      current: start <= now.getTime() && now.getTime() < start + 3_600_000,
    };
  });

  const free = inactive
    ? 0
    : hours.filter((h) => h.state === 'free' && dateAt(date, h.startTime) > now).length;
  return {
    date,
    workable,
    inactive,
    restDay,
    baseHours,
    extra,
    activeHours,
    hours,
    free,
    confirmed,
    activeAppointments,
    activeHolds,
  };
}
