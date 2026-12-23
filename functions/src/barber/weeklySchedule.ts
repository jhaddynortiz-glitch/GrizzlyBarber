/**
 * Horario semanal base del barbero (`schedule` Lun–Dom): permite definir días de trabajo y descanso.
 */
import type { Firestore } from 'firebase-admin/firestore';
import type { WorkHours } from '../booking/rules.js';
import { BookingError } from '../booking/store.js';

const WEEKDAY_KEYS = ['0', '1', '2', '3', '4', '5', '6'] as const;
export type WeekdayKey = (typeof WEEKDAY_KEYS)[number];
export type WeeklyScheduleMap = Record<WeekdayKey, WorkHours | null>;

const validHours = (h: WorkHours) =>
  Number.isInteger(h.start) &&
  Number.isInteger(h.end) &&
  h.start >= 6 &&
  h.start < h.end &&
  h.end <= 23;

export function parseWeeklySchedule(data: unknown): WeeklyScheduleMap | null {
  if (typeof data !== 'object' || data === null) return null;
  const raw = (data as Record<string, unknown>).schedule;
  if (typeof raw !== 'object' || raw === null) return null;
  const rec = raw as Record<string, unknown>;
  const out = {} as WeeklyScheduleMap;
  for (const key of WEEKDAY_KEYS) {
    const val = rec[key];
    if (val === null || val === undefined) {
      out[key] = null;
      continue;
    }
    if (typeof val !== 'object') return null;
    const { start, end } = val as Record<string, unknown>;
    if (typeof start !== 'number' || typeof end !== 'number') return null;
    const parsed = { start, end };
    if (!validHours(parsed)) return null;
    out[key] = parsed;
  }
  return out;
}

export const activeWorkDaysFromSchedule = (schedule: WeeklyScheduleMap): number[] =>
  WEEKDAY_KEYS.filter((k) => schedule[k] !== null).map(Number);

/** Guarda el horario semanal base del barbero y sincroniza `workDays` por compatibilidad. */
export async function setWeeklySchedule(
  db: Firestore,
  barberId: string,
  schedule: WeeklyScheduleMap,
): Promise<{ schedule: WeeklyScheduleMap }> {
  const ref = db.doc(`barbers/${barberId}`);
  const workDays = activeWorkDaysFromSchedule(schedule);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
    tx.update(ref, { schedule, workDays });
  });
  return { schedule };
}
