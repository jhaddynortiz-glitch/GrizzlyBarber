/**
 * Perfil del barbero (Figma 41:16709): documento en vivo, días inactivos, horas bloqueadas
 * y oferta. Diseño: openspec/changes/perfil-barbero-pantalla/design.md D1–D4.
 */
import { FirebaseError } from 'firebase/app';
import { arrayRemove, arrayUnion, doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { db } from '@/config/firestore';
import { functions } from '@/config/functions';
import { storage } from '@/config/storage';
import type { Appointment, Barber, Slot, WorkHours } from '@/types';
import {
  blockStartsOn,
  dateAt,
  hoursOn,
  hoursOnDate,
  type ScheduleSource,
} from './availabilityService';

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

export async function setDayInactive(barberId: string, date: string, inactive: boolean) {
  await updateDoc(doc(db, 'barbers', barberId), {
    blockedDates: inactive ? arrayUnion(date) : arrayRemove(date),
  });
}

/** Marca o desmarca un día inactivo desde el panel admin vía Cloud Function + adminLog. */
export async function setAdminDayInactive(
  barberId: string,
  date: string,
  inactive: boolean,
): Promise<void> {
  try {
    await httpsCallable(functions, 'setBarberDayInactive')({ barberId, date, inactive });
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
    return (await call(input)).data;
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
  /** Horario del día extra habilitado, o `null`. */
  extra: WorkHours | null;
  hours: ProfileHour[];
  /** Bloques libres que aún no empezaron. */
  free: number;
  /** Citas confirmadas del día (para el aviso al marcarlo inactivo). */
  confirmed: Appointment[];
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
  const restDay = hoursOn(barber, weekday) === null;
  const extra = restDay ? (barber.extraDays?.[date] ?? null) : null;
  const workable = hoursOnDate(barber, date) !== null;
  const inactive = (barber.blockedDates ?? []).includes(date);
  const dayAppts = appointments.filter((a) => a.date === date);
  const confirmed = dayAppts.filter((a) => a.status === 'confirmed');
  const daySlots = slots.filter((s) => s.date === date);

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
  return { date, workable, inactive, restDay, extra, hours, free, confirmed };
}
