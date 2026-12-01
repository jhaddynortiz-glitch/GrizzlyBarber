/** Reseñas públicas a partir de citas ya valoradas (resenas-publicas D5). Puro: sin Firebase. */

/** "Juan Pablo Pérez" → "Juan P." (igual que `abbreviateName` en functions/src/booking/rate.ts). */
export function abbreviateName(name) {
  const parts = typeof name === 'string' ? name.trim().split(/\s+/).filter(Boolean) : [];
  if (parts.length === 0) return 'Cliente';
  const [first, ...rest] = parts;
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}

/** Reseña pública de una cita completada y valorada, o `null` si no corresponde. */
export function reviewFromAppointment(appointment) {
  const rating = appointment?.rating;
  if (appointment?.status !== 'completed' || !rating) return null;
  const stars = Number(rating.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return null;
  return {
    barberId: String(appointment.barberId ?? ''),
    barberName: String(appointment.barberName ?? ''),
    serviceName: String(appointment.serviceName ?? ''),
    stars,
    highlights: Array.isArray(rating.highlights)
      ? rating.highlights.filter((h) => typeof h === 'string')
      : [],
    comment: typeof rating.comment === 'string' ? rating.comment : '',
    clientName: abbreviateName(appointment.clientName),
    createdAt: rating.createdAt ?? appointment.updatedAt ?? null,
  };
}
