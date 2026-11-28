# Design: mis-citas-completadas

## Context

Mis Citas ya tiene pestañas con `?tab=`, `watchClientAppointments` (citas recientes del cliente) y el patrón de pestaña que se suscribe al montarse (`CancelledTab`). `cobro-de-cita` deja citas `completed` con `completedAt`. Los barberos tienen `rating` y `ratingCount` (0 al inicio). `BottomSheet` y `Chip` existen. Figma bloqueado por la API. Motivación y alcance: ver `proposal.md`.

## Decisions

### D1. Reglas puras (`functions/src/booking/rate.ts`)
- `HIGHLIGHTS = ['Corte preciso', 'Puntualidad', 'Buena atención', 'Ambiente', 'Limpieza', 'Buen consejo']` (copia en el frontend con los mismos tests).
- `parseRating(data)` → `{ stars, highlights, comment } | null`: `stars` entero 1–5; `highlights` sin repetidos y dentro de la lista; `comment` recortado, ≤ 300.
- `nextBarberRating(rating, count, stars)` → `{ rating: round2((rating·count + stars)/(count+1)), ratingCount: count + 1 }`.

### D2. `rateAppointment({ appointmentId, stars, highlights, comment })`
Transacción: cita (dueño, `completed`, sin `rating`) y barbero. Escribe `rating { stars, highlights, comment, createdAt }` en la cita y el nuevo promedio en `barbers/{id}`. Errores: `permission-denied` (ajena), `failed-precondition` ("Esta cita ya fue valorada" / "Solo puedes valorar cortes completados"), `invalid-argument` (datos).

### D3. Pestaña Completadas
`CompletedTab` (como `CancelledTab`): `completedFrom(list)` (estado `completed`, orden por `completedAt` o inicio, descendente). `CompletedAppointmentCard`: servicio, `Badge completed`, barbero, fecha y hora, total; si tiene valoración: estrellas (`aria-label="4 de 5 estrellas"`), chips de lo destacado como `Tag` y comentario; si no: "Valorar corte" (`primary`).

### D4. Hoja "Valorar corte"
`BottomSheet` con título "Valora tu corte" y la cita en la descripción. Estrellas: 5 radios ocultos con íconos (teclado con flechas, etiqueta "N estrellas"); "¿Qué fue lo más destacado?": `Chip` múltiple; comentario: `textarea` con contador "N/300". "Enviar valoración" deshabilitado sin estrellas o enviando; error del servidor en `role="alert"`. Al enviar: se cierra y la tarjeta muestra la valoración (en vivo) con aviso "¡Gracias por tu valoración!".

## Risks / Trade-offs

- **Opciones de lo destacado supuestas** → constante única por lado; cambiarlas no afecta valoraciones guardadas (se guardan como texto).
- **Promedio incremental** → exacto mientras no se editen/borren valoraciones (fuera de alcance).

## Migration Plan

`npm run check`; el responsable ejecuta `npm run deploy:backend`.

## Open Questions

Ninguna: opciones de "lo más destacado" aprobadas por el responsable (2026-11-23); se pueden ajustar al Figma cuando esté disponible.
