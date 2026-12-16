## 1. Servidor

- [x] 1.1 `functions/src/admin/barbers.ts`: `listAdminBarbers` (D1), `planReassignment` puro (D3), `previewRemoveBarber` y `removeBarber` con transacción, claims y `adminLog` (D4).
- [x] 1.2 Tests: estados (activo, en pausa, inactivo), cortes e ingresos del mes, candidatos (servicio, jornada, día extra, bloqueos, slot ocupado o retención vencida, 2 personas), desempate por rating, no repetir bloque, conflictos sin escrituras, quita con claims que conservan admin, idempotencia.
- [x] 1.3 Registrar `getAdminBarbers`, `previewRemoveBarber` y `removeBarber` con `requireAdmin`.

## 2. Frontend

- [x] 2.1 Extraer `BarberCashView` de `CashPage` sin cambiar lo que ve el barbero (tests de `CashPage` siguen pasando).
- [x] 2.2 `src/services/adminBarbersService.ts`.
- [x] 2.3 `AdminBarbersPage` con filtros, tarjetas, estados y "+ Agregar" (marcador) + tests.
- [x] 2.4 `RemoveBarberSheet` (vista previa, conflictos, confirmación) + tests.
- [x] 2.5 `AdminBarberDetailPage` (cabecera, pestañas, Métricas con `BarberCashView`, no encontrado) y rutas + tests.

## 3. Cierre

- [x] 3.1 `docs/producto.md` (§8: `barbers.removedAt`, `appointments.reassignedFrom`), `docs/componentes.md` y `npm run check`.
- [x] 3.2 Desplegar en dev y probar la lista, el detalle y quitar el rol con un barbero de prueba (con y sin conflictos), restaurando los datos al terminar.
