# Proposal: resenas-publicas

> Tarjeta de Trello: [`[cliente] resenas-publicas`](https://trello.com/c/y9A4lyzn) · Fuente: "Especificaciones Web - Grizzly Barber: Configuración, Horarios, Cupones y Pagos" (2026-11-30), sección 2

## Why

Hoy el cliente valora su corte (estrellas, destacados y comentario), pero esa valoración solo la ven él y su barbero. El documento pide que las valoraciones sean públicas para que otros clientes elijan con confianza.

## What Changes

- **Quién valora:** igual que ahora, solo el cliente de una cita completada, una vez por cita.
- **Reseña pública:** al valorar, el servidor guarda también una copia pública con:
  - estrellas, destacados y comentario;
  - nombre abreviado del cliente ("Juan P."); nunca su apellido completo, celular ni correo;
  - barbero, servicio y fecha de la valoración.
- **Inicio:** nueva sección **"Lo que dicen nuestros clientes"**, después de los barberos:
  - promedio general y total de reseñas (★ 4.8 · 12 reseñas);
  - carrusel con las **6 reseñas más recientes**;
  - si aún no hay reseñas, la sección no aparece.
- **Paso 2 (elegir barbero):** debajo de cada barbero con valoraciones, el botón **"Ver reseñas (N)"** abre una hoja con sus **10 reseñas más recientes**.
- **Reseñas ya hechas:** el script `npm run backfill-reviews` (y `:prod`) publica las valoraciones que ya existen.
- `npm run reset-data` también borra las reseñas.

**Fuera de alcance:**
- Que el barbero o el responsable oculten o respondan reseñas.
- Editar o borrar una valoración.
- Una página con todas las reseñas.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `citas-cliente`: nuevo requisito "Reseñas públicas".

## Impact

- **Functions:** `rateAppointment` escribe `reviews/{appointmentId}` en la misma transacción; `abbreviateName`.
- **Firestore:** colección `reviews` de lectura pública y sin escritura desde la app; índice `barberId` + `createdAt`.
- **Frontend:** `reviewService`; `ReviewsSection` en el Inicio; `BarberReviewsSheet` en el paso 2.
- **Scripts:** `backfill-reviews` y `reset-data`.
- **Deploy:** `deploy:backend` (Functions, reglas e índices), `deploy:hosting` y luego `npm run backfill-reviews`.
