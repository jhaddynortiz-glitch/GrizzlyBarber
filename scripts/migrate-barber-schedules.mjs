/**
 * Migra documentos de `barbers` que todavía usan `shift`/`hours`/`workDays` sin `schedule`
 * a un mapa `schedule` explícito (`'0'..'6'`). Por defecto corre en modo dry-run; usar `--apply`
 * para escribir en Firestore.
 */
import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const SHIFT_HOURS = {
  morning: { start: 9, end: 14 },
  afternoon: { start: 14, end: 21 },
};

const apply = process.argv.includes('--apply');
const app = initializeApp({ credential: applicationDefault() });
const db = getFirestore(app);

const shopSnap = await db.doc('business_config/shop').get();
const shopSchedule = shopSnap.exists ? shopSnap.get('schedule') : null;
const barbersSnap = await db.collection('barbers').get();

let pending = 0;
for (const doc of barbersSnap.docs) {
  const data = doc.data();
  if (data.schedule && typeof data.schedule === 'object') continue;
  const workDays = Array.isArray(data.workDays) ? data.workDays : [];
  const baseHours =
    data.hours && typeof data.hours === 'object'
      ? data.hours
      : SHIFT_HOURS[data.shift === 'morning' ? 'morning' : 'afternoon'];

  const schedule =
    workDays.length > 0
      ? Object.fromEntries(
          ['0', '1', '2', '3', '4', '5', '6'].map((k) => [
            k,
            k !== '0' && workDays.includes(Number(k)) ? baseHours : null,
          ]),
        )
      : shopSchedule && typeof shopSchedule === 'object'
        ? shopSchedule
        : null;

  if (!schedule) continue;
  pending += 1;
  const activeDays = Object.entries(schedule)
    .filter(([, v]) => v !== null)
    .map(([k]) => Number(k));
  console.log(`${apply ? '[APPLY]' : '[DRY-RUN]'} barbers/${doc.id} ->`, schedule);
  if (apply) {
    await doc.ref.update({ schedule, workDays: activeDays });
  }
}

console.log(`Total barberos ${apply ? 'migrados' : 'por migrar'}: ${pending}`);
