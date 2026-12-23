## 1. Documentación

- [ ] 1.1 `docs/producto.md`: §8 colección `adminClients` (solo servidor) y dos filas en el registro de decisiones del 2026-12-22 (índice aparte de `users`; búsqueda por inicio de palabra).

## 2. Índice de clientes (functions)

- [ ] 2.1 `functions/src/admin/clientIndex.ts`: funciones puras `buildClientRow`, `searchKeysFor`, `normalizeClientQuery` y `rewardFields`, que reutilizan `clientStats`, `toClientRecord` y `rewardAvailable` (D1, D4). Tests.
- [ ] 2.2 Recalcular la fila: `refreshClientStats(db, uid)` (citas), `refreshClientRewards(db, uid, now)` (premios), `syncClientProfile(db, uid, profile)` (perfil) y `createClientRow` / `deleteClientRow` (Auth), todas idempotentes con `set(…, { merge: true })` (D2). Tests con un Firestore simulado.
- [ ] 2.3 `index.ts`: disparadores `onDocumentWritten` de `appointments` (solo si cambia algo que cuenta), `rewards` y `users`; `auth.user().onCreate` / `onDelete` (v1); `onSchedule` diario para los premios vencidos (D2). Test del filtro "cambió algo que cuenta".
- [ ] 2.4 `assignBarber` y `removeBarber` actualizan `adminClients/{uid}.role`. Tests.

## 3. Lista paginada (functions)

- [ ] 3.1 `listAdminClients` consulta `adminClients` con filtros, búsqueda, orden y cursor de texto (`limit 21`), y totales con `count()` (D3). Esquema de entrada con `cursor: string`.
- [ ] 3.2 Tests con un Firestore simulado: primera página, siguiente con cursor, fin de la lista, filtros, búsqueda combinada con filtro, insignias, premio vencido filtrado y que cada página lee como máximo 21 documentos + 1 del cursor (sin leer `users`, citas, premios ni Auth).
- [ ] 3.3 `firestore.rules`: `adminClients` cerrada (`if false`) y test de reglas. `firestore.indexes.json`: índices compuestos de las consultas y los conteos.

## 4. Frontend

- [ ] 4.1 `adminClientsService` y `AdminClientsPage`: cursor de texto. Ajustar los tests.
- [ ] 4.2 Caché de sesión en `adminClientsService` (D6): clave filtro + consulta + cursor, vigencia de 2 minutos, reutilizar la llamada en curso, `invalidateAdminClients()` y limpieza al cerrar sesión. Botón **Actualizar** en `AdminClientsPage`; las acciones que cambian clientes invalidan. Tests: la segunda visita con los mismos filtros no llama a la Function, vence a los 2 minutos, Actualizar y una acción invalidan, y dos pedidos simultáneos hacen una sola llamada.

## 5. Scripts

- [ ] 5.1 `scripts/backfill-admin-clients.mjs` (simulación por defecto, `--apply`, `--prod` con confirmación), con `npm run backfill-admin-clients` y `backfill-admin-clients:prod` (D5). Solo escribe en `adminClients`. Test de la lógica en `scripts/lib`.
- [ ] 5.2 `set-barber.mjs` actualiza `role` en `adminClients`; `reset-data.mjs` borra `adminClients` en dev.

## 6. Calidad, pruebas y prod

- [ ] 6.1 `npm run check` pasa.
- [ ] 6.2 Desplegar en pruebas (`deploy:backend`, sin `--force`), correr el script en dev (simulación y después `--apply`) y comparar la lista con la de antes (totales, filtros, búsqueda y orden). Recorrer el panel y comprobar en Cloud Monitoring que las lecturas por visita bajan.
- [ ] 6.3 **Cargar el dato en prod:** después de `npm run deploy:prod` y solo a pedido explícito del responsable, correr `npm run backfill-admin-clients:prod` (simulación y luego `--apply`) y verificar la lista en prod.
