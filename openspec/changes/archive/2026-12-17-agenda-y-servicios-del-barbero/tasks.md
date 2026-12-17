# Tasks: agenda-y-servicios-del-barbero

## 1. Backend: autorización admin y `adminLog`

- [x] 1.1 Agregar `requireBarberOrAdmin` y `resolveActorForAppointment` en `functions/src/access.ts`.
- [x] 1.2 Agregar `setBarberDayInactive` (Zod + `adminLog`) en `functions/src/admin/barbers.ts`.
- [x] 1.3 Actualizar `functions/src/index.ts` para autorizar `admin: true` con registro en `adminLog` en `completeAppointment`, `markNoShow`, `getClientProfile`, `reviewPayment`, `cancelByBarber`, `setOffering`, `createService`, `setBlockRule`, `toggleHourBlock` y `setExtraDay`, y exportar `setBarberDayInactive`.

## 2. Frontend: servicios, hojas compartidas y pestañas del detalle

- [x] 2.1 Añadir `barberId?: string` en `agendaService.ts`, `barberProfileService.ts` (más `setAdminDayInactive`), `blockRules.ts`, `BlockRulesSheet.tsx` y `OfferingSheet.tsx` sin duplicar lógica ni romper las vistas del barbero.
- [x] 2.2 Crear `src/components/admin/barbers/AdminBarberAgendaTab.tsx` (Figma `37:7392`: días con cupos, filtros Todos/Pendientes/Finalizados, tarjetas de cita, Ver ficha y Finalizar y cobrar con `ChargeSheet`).
- [x] 2.3 Crear `src/components/admin/barbers/AdminBarberServicesTab.tsx` (Figma `37:7801`: Inactivo todo el día, días, horas, `BlockRulesSheet`, `ExtraDayPanel` y Mis servicios con `OfferingSheet`).
- [x] 2.4 Conectar `AdminBarberAgendaTab` y `AdminBarberServicesTab` en `src/pages/admin/AdminBarberDetailPage.tsx` (reemplazando `ComingSoon`) y actualizar `docs/componentes.md`.

## 3. Tests y verificación

- [x] 3.1 Ampliar `functions/src/access.test.ts` y `functions/src/admin/barbers.test.ts` (autorización admin vs rechazo sin permiso, `setBarberDayInactive` y escritura en `adminLog`).
- [x] 3.2 Crear `src/pages/admin/AdminBarberDetailPage.test.tsx` (pestaña Agenda con filtros/ficha/cobro, pestaña Servicios con día inactivo/bloqueos/ofertas y errores).
- [x] 3.3 Ejecutar Prettier en archivos modificados, `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
