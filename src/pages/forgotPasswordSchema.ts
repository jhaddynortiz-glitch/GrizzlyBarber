/** Validación del correo de "Recuperar contraseña" (recuperar-contrasena D4). */
import { z } from 'zod';

export const forgotPasswordSchema = z.object({
  email: z.string().trim().pipe(z.email('Ingresa un correo válido.')),
});

/** Correo limpio si es válido; si no, el mensaje de error. */
export function parseResetEmail(email: string): { email: string } | { error: string } {
  const result = forgotPasswordSchema.safeParse({ email });
  if (result.success) return { email: result.data.email };
  return { error: result.error.issues[0]?.message ?? 'Ingresa un correo válido.' };
}
