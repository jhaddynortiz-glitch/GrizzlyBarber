# Proposal: reservas-paginacion-con-cursor

Tarjeta Trello: **[admin] reservas-paginacion-con-cursor** (https://trello.com/c/qXlxVxNA).

## Why

`getAdminBookings` (`functions/src/admin/bookings.ts`, `listAdminBookings`) lee en cada llamada **todas** las citas con estado `confirmed`, `payment_review`, `completed`, `cancelled`, `no_show` o `expired`. Después filtra, busca, ordena y corta 20 en memoria. Abrir Reservas, cambiar de filtro, buscar o pulsar "Ver más" vuelve a leer todo el historial. Lo mismo pasa con el bloque "Acciones pendientes" del Resumen, que llama a la misma función solo para los conteos.

El 2026-12-23, recorrer el panel recién publicado generó unas 12.000 lecturas en una hora. 100 de esas llamadas fueron a Reservas. El costo crece con cada cita nueva.

## What Changes

- **Nueva colección `adminBookings/{appointmentId}`:**
  - Es un índice de las citas del panel que escribe y lee solo el servidor. Las reglas la cierran a la app.
  - Por cita guarda la fila que muestra la tarjeta (la misma de hoy), si se lista (`listed`), si es incidencia (`incident`) y sus claves de búsqueda.
  - Mismo patrón que `adminClients` (decisión del 2026-12-22): no se agregan campos a `appointments`, que leen los clientes y los barberos.
- **Mantenimiento automático:** un disparador del servidor recalcula la fila cada vez que se crea, cambia o borra una cita, de forma idempotente.
- **`getAdminBookings` pagina en Firestore:**
  - `orderBy(date desc, startTime desc)` + `limit(20)` + cursor `startAfter`. El cursor pasa de número de posición a texto opaco (el id de la última cita).
  - Los filtros (Incidencias, Todas, Canceladas, No-show) y la búsqueda son condiciones de la consulta, con índices compuestos.
  - Los conteos de Incidencias salen de `count()`.
  - Cada página lee unos 20 documentos más los conteos, sin importar el tamaño del historial.
- **Búsqueda por inicio de palabra** (decisión del 2026-12-24, igual que en Usuarios):
  - nombre del cliente y del barbero por su inicio o el de cada palabra, sin tildes ni mayúsculas;
  - código `#GB-` por su comienzo, con o sin `#GB-`.
  - Reemplaza al "contiene" actual: "ere" ya no encuentra a "Pérez".
- **Script `backfill-admin-bookings`:**
  - Crea las filas de las citas que ya existen, en dev y en prod.
  - Es solo aditivo: lee `appointments` y escribe únicamente en `adminBookings`.
  - Primero muestra un resumen en modo simulación. Es idempotente y se puede repetir.
- **Caché de Reservas en el panel:**
  - El frontend guarda en memoria, durante la sesión, cada página ya pedida, según filtro, búsqueda y cursor, por 2 minutos. Usa el helper `src/lib/sessionCache.ts`.
  - Volver a Reservas, repetir un filtro o abrir el Resumen no vuelve a llamar a `getAdminBookings` mientras la respuesta esté vigente.
  - Se invalida con un botón **Actualizar**, al confirmar o rechazar un pago, al registrar una devolución y al cerrar sesión.
- **Sin otros cambios visibles:** la tarjeta de la cita, los filtros, el orden y "Ver más" se ven igual que hoy.

## Datos existentes y producción

- **Nada se modifica ni se borra:** el cambio no altera `appointments` ni las órdenes de pago. Solo agrega la colección `adminBookings`.
- **Se puede revertir:** basta con volver a la versión anterior de `getAdminBookings` y borrar `adminBookings`.
- **Datos protegidos:** `adminBookings` copia el nombre del cliente y la referencia del pago. Las reglas niegan toda lectura y escritura desde la app, y solo la lee `getAdminBookings`, que exige acceso admin.
- **Prod solo con pedido explícito:** el script se corre en prod únicamente si el responsable lo pide en ese momento (AGENTS §8), después del deploy completo. Pide confirmación y antes hace una simulación sin escribir nada.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `admin`: el requisito "Reservas del panel" cambia la búsqueda a inicio de palabra, pagina en el servidor sobre el índice `adminBookings` y agrega el caché con **Actualizar**. "Acciones pendientes en el Resumen" usa los mismos conteos en caché.

## Out of scope

- Cambiar la tarjeta de la cita, los filtros o las acciones (confirmar o rechazar pagos, registrar devoluciones).
- Las otras pantallas del panel (Demanda, métricas, Mis citas): son otras tarjetas.
- Un selector de rango de fechas.

## Impact

- `functions/src/admin/bookings.ts` (reglas puras que se reutilizan) y nuevo `functions/src/admin/bookingIndex.ts`; `functions/src/index.ts` (disparador nuevo `indexBookingOnAppointment`).
- `firestore.rules` y `firestore.indexes.json`.
- `src/services/adminBookingsService.ts`, `src/pages/admin/AdminBookingsPage.tsx` y `PendingActionsCard`.
- `scripts/backfill-admin-bookings.mjs` y `scripts/reset-data.mjs`.
- `docs/producto.md` §8 y el registro de decisiones.
