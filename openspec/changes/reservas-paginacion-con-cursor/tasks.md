## 1. Documentación

- [x] 1.1 `docs/producto.md`: agregar a §8 la colección `adminBookings` (solo servidor) y al registro de decisiones dos filas del 2026-12-24: índice de Reservas aparte de `appointments` y búsqueda de Reservas por inicio de palabra, más el caché de 2 minutos con **Actualizar**.

## 2. Índice de reservas (functions)

- [x] 2.1 Extraer de `searchKeysFor` (`clientIndex.ts`) un helper común de plegado y prefijos, sin cambiar sus claves (los tests de clientes siguen pasando).
- [x] 2.2 `functions/src/admin/bookingIndex.ts`: funciones puras `buildBookingRow` (`null` si no es listable), `bookingSearchKeys` y `normalizeBookingQuery`, reutilizando `toBookingRow`, `isListable` e `isIncident` (D1, D4). Tests: claves de nombres con tildes, código con y sin `#GB-`, límite de 30 caracteres y citas no listables.
- [x] 2.3 `bookingRowChanged(before, after)` y `rebuildBookingRow(db, id)`, que relee la cita y reemplaza o borra la fila (D2). Tests con un Firestore simulado: alta, cambio, paso a no listable, borrado, evento repetido y cambio irrelevante sin escritura.
- [x] 2.4 `index.ts`: disparador `indexBookingOnAppointment` (`onDocumentWritten('appointments/{id}')`).

## 3. Lista paginada (functions)

- [x] 3.1 `listAdminBookings` consulta `adminBookings` con filtro, búsqueda, orden `date desc, startTime desc`, `limit 21` y cursor de texto, y los conteos con `count()` (D3). Esquema de entrada con `cursor: string`; cursor inexistente → `failed-precondition`.
- [x] 3.2 Tests con un Firestore simulado: primera página, siguiente con cursor, fin de la lista, cada filtro, búsqueda combinada con filtro, cursor inexistente, conteos, y que cada página lee como máximo 21 documentos más 1 del cursor sin leer `appointments`.
- [x] 3.3 Quitar de `bookings.ts` lo que ya no se usa (`pageBookings`, `matchesBooking` y el orden en memoria) y sus tests.
- [x] 3.4 `firestore.rules`: `adminBookings` cerrada (`if false`) y test de reglas. `firestore.indexes.json`: los índices compuestos de D3.

## 4. Frontend

- [x] 4.1 `adminBookingsService`: cursor de texto y caché de sesión (D6) con `createSessionCache`, clave filtro + consulta + cursor, vigencia de 2 minutos e `invalidateAdminBookings()`. `fetchIncidentCounts` comparte la clave de la primera página de Incidencias. `markRefundDone` invalida al terminar bien.
- [x] 4.2 `AdminBookingsPage`: cursor de texto, botón **Actualizar** (mismo estilo que en `AdminClientsPage`) y `onChanged` de `PaymentReviewPanel` que invalida antes de recargar.
- [x] 4.3 Tests: la segunda visita con los mismos filtros no llama a la Function, vence a los 2 minutos, Actualizar y confirmar un pago o registrar una devolución invalidan, dos pedidos simultáneos hacen una sola llamada, y Resumen y Reservas comparten la llamada de Incidencias. Ajustar los tests existentes al cursor de texto.

## 5. Scripts

- [x] 5.1 `scripts/backfill-admin-bookings.mjs` (simulación por defecto, `--apply`, `--prod` con confirmación) con `npm run backfill-admin-bookings` y `backfill-admin-bookings:prod` (D5). Solo escribe en `adminBookings`. Test de la lógica en `scripts/lib`.
- [x] 5.2 `reset-data.mjs` también borra `adminBookings` (solo dev).

## 6. Calidad, pruebas y prod

- [x] 6.1 `npm run check` pasa.
- [x] 6.2 Desplegar en pruebas (reglas, índices, `getAdminBookings` e `indexBookingOnAppointment`, por nombre), esperar a que los índices estén listos, correr el script en dev (simulación y después `--apply`) y comparar la lista con la de antes: conteos, filtros, búsqueda, orden y "Ver más". Comprobar que repetir una vista no llama a la Function.
- [ ] 6.3 **Cargar el dato en prod:** después de `npm run deploy:prod` y solo a pedido explícito del responsable, correr `npm run backfill-admin-bookings:prod` (simulación y luego `--apply`) y verificar Reservas y las Acciones pendientes en prod.
