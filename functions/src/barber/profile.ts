/**
 * Edición del perfil público del barbero (`barbers/{barberId}`).
 * Reglas: solo el barbero dueño (via `requireBarber`); campos sensibles intactos.
 */
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { z } from 'zod';
import { BookingError } from '../booking/store.js';

const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ');

const isValidBarberImageUrl = (value: string) =>
  value === '' || value.startsWith('https://') || value.startsWith('/images/barbers/');

export const updateBarberProfileSchema = z.object({
  name: z
    .string()
    .transform(cleanText)
    .refine(
      (v) => v.length >= 3 && v.length <= 40,
      'El nombre debe tener entre 3 y 40 caracteres.',
    ),
  rank: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length >= 2 && v.length <= 30, 'El rango debe tener entre 2 y 30 caracteres.'),
  bio: z
    .string()
    .transform(cleanText)
    .refine((v) => v.length <= 160, 'La bio no puede superar 160 caracteres.'),
  specialties: z
    .array(z.string().transform(cleanText))
    .max(8, 'Puedes agregar hasta 8 especialidades.')
    .transform((items) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of items) {
        if (!item) continue;
        const key = item.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(item);
      }
      return out;
    })
    .refine(
      (items) => items.every((item) => item.length >= 2 && item.length <= 30),
      'Cada especialidad debe tener entre 2 y 30 caracteres.',
    ),
  imageUrl: z
    .string()
    .trim()
    .max(2048)
    .refine(isValidBarberImageUrl, 'La URL de la foto debe usar HTTPS o una ruta válida.')
    .optional(),
});

export type UpdateBarberProfileInput = z.infer<typeof updateBarberProfileSchema>;

export function parseUpdateBarberProfile(data: unknown): UpdateBarberProfileInput | string {
  const parsed = updateBarberProfileSchema.safeParse(data);
  if (!parsed.success) {
    return parsed.error.issues[0]?.message ?? 'Datos de perfil inválidos.';
  }
  return parsed.data;
}

export async function updateBarberProfile(
  db: Firestore,
  barberId: string,
  input: UpdateBarberProfileInput,
) {
  const ref = db.doc(`barbers/${barberId}`);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new BookingError('not-found', 'Tu perfil de barbero no existe.');
  }
  const update: Record<string, unknown> = {
    name: input.name,
    rank: input.rank,
    bio: input.bio,
    specialties: input.specialties,
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (input.imageUrl !== undefined) {
    update.imageUrl = input.imageUrl === '' ? FieldValue.delete() : input.imageUrl;
  }
  await ref.update(update);
  return {
    name: input.name,
    rank: input.rank,
    bio: input.bio,
    specialties: input.specialties,
    ...(input.imageUrl ? { imageUrl: input.imageUrl } : {}),
  };
}
