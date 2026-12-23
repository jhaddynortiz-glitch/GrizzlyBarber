## 1. Servidor

- [x] 1.1 `functions/src/admin/clients.ts`: funciones puras `clientStats`, `clientBadge`, `matchesClient` y totales (D2, D3).
- [x] 1.2 `listAdminClients` (D1, D3) y `getAdminClientDetail` (D4) con lectura de Auth, `users`, `appointments`, `rewards` y `business_config/loyalty`.
- [x] 1.3 Tests: cortes, gastado sin adelantos perdidos, canceladas solo del cliente (excluye barbero, liberadas, expiradas y no-show), premios vencidos, insignia por prioridad, búsqueda (tildes, celular, código con y sin `#GZ-`), filtros, % Vuelven (incluido "sin cortes"), Nuevos del mes en hora de Bolivia, orden, paginación, cuentas sin perfil, barberos excluidos, ficha `not-found`, últimas 10 citas.
- [x] 1.4 Registrar `getAdminClients` y `getAdminClient` con `requireAdmin` en `functions/src/index.ts`.

## 2. Frontend

- [x] 2.1 `src/services/adminClientsService.ts` (tipos y llamadas).
- [x] 2.2 `AdminClientsPage`: totales, buscador con espera, filtros, tarjetas con insignia, "Ver más", esqueleto, vacío y error + tests.
- [x] 2.3 `ClientSheet`: cabecera, contacto, métricas, Tarjeta Grizzly, ficha técnica, últimas citas, perfil incompleto, no encontrado, error y "Cerrar ficha" + tests.
- [x] 2.4 Ruta `/admin/usuarios` a `AdminClientsPage` y quitarla de `CARD_BY_SECTION`; comparar con los frames `40-7060` y `40-7283`.

## 3. Cierre

- [x] 3.1 `docs/producto.md` (§4.4 Usuarios con las definiciones y registro de decisiones del 2026-12-21) y `docs/componentes.md`; `npm run check`.
- [x] 3.2 Desplegar en dev (`deploy:backend` y `deploy:hosting`) y revisar la lista y la ficha con datos reales. No hay datos que cargar en prod. _Probado en local por el responsable; el despliegue en pruebas queda para después (2026-12-22)._
