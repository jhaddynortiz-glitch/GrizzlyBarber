# Design: resenas-publicas

## D1 — Modelo

`reviews/{appointmentId}` (mismo id que la cita: una reseña por cita):

```ts
{
  barberId: string; barberName: string; serviceName: string;
  stars: 1..5; highlights: string[]; comment: string;
  clientName: string;   // "Juan P." (abbreviateName)
  createdAt: Timestamp;
}
```

- `abbreviateName("Juan Pablo Pérez") = "Juan P."`; un solo nombre queda igual; vacío → "Cliente".
- Reglas: `allow read: if true; allow write: if false`.
- Índices: `barberId ASC, createdAt DESC` (hoja del paso 2). El Inicio usa solo `createdAt DESC` (índice simple).

## D2 — Escritura

`rateAppointment` hace `tx.set(reviews/{id}, …)` en la misma transacción que guarda `rating` en la cita y el promedio del barbero. Si la cita ya tiene valoración, falla como hoy y no se duplica.

## D3 — Inicio

- `ReviewsSection`: lee las 6 más recientes (`orderBy createdAt desc, limit 6`).
- El promedio general sale de los barberos activos (`rating` y `ratingCount` ya existen): `Σ rating·count / Σ count`.
- Tarjeta: estrellas, comentario (o los destacados si no hay comentario), "Juan P. · con Marco · Gold Experience" y fecha relativa ("hace 3 días").
- Sin reseñas: no se muestra.

## D4 — Paso 2

- Debajo de la tarjeta de cada barbero con `ratingCount > 0`: botón "Ver reseñas (N)" (fuera del radio, para no anidar controles).
- `BarberReviewsSheet` (BottomSheet): promedio, cantidad y las 10 más recientes del barbero.

## D5 — Scripts

- `backfill-reviews`: recorre las citas con `rating` y crea las reseñas que falten (idempotente; `--prod` para producción).
- `reset-data`: agrega `reviews` a lo que borra.
