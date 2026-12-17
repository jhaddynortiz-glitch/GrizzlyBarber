# Design: agenda-y-servicios-del-barbero

## Contexto

`AdminBarberDetailPage.tsx` ya muestra la cabecera del barbero y las pestañas `Métricas | Agenda | Servicios`, dejando `Agenda` y `Servicios` en `ComingSoon`. En el backend ya existen todas las Cloud Functions del barbero (`completeAppointment`, `markNoShow`, `getClientProfile`, `setOffering`, `createService`, `setBlockRule`, `toggleHourBlock`, `setExtraDay`), pero hoy usan `requireBarber(request)`, que exige `token.role === 'barber'` y solo actúa sobre `token.barberId`.

## Decisiones Técnicas

### D1. Autorización compartida `requireBarberOrAdmin` y `adminLog` (`functions/src/access.ts` + `index.ts`)
- En `functions/src/access.ts`:
  - `export interface BarberActor { barberId: string; adminId: string | null; }`
  - `requireBarberOrAdmin(request, requestedBarberId?)`:
    - Si `!request.auth?.uid` → `unauthenticated`.
    - Si `requestedBarberId` viene definido (validado con `^[a-z0-9]+(-[a-z0-9]+)*$`): exige `request.auth.token.admin === true` (`permission-denied` si no) y devuelve `{ barberId: requestedBarberId, adminId: request.auth.uid }`.
    - Si no viene `requestedBarberId`: usa `requireBarber(request)` y devuelve `{ barberId, adminId: null }`.
  - Para callables basados en `appointmentId` (`completeAppointment`, `markNoShow`, `getClientProfile`, `reviewPayment`, `cancelByBarber`):
    - Nuevo helper `resolveActorForAppointment(db, request, appointmentId)`: si `asAdmin` o `token.role !== 'barber'` (y `token.admin === true`), lee `appointments/{appointmentId}` para obtener `barberId` y devuelve `{ barberId, adminId: uid }`; si no, exige `requireBarber(request)` (`adminId: null`).
- En `functions/src/index.ts` y módulos afectados:
  - Cuando `actor.adminId` es no nulo, registrar en `adminLog` (`logAdminAction(db, { adminId: actor.adminId, action, target, details })`).
  - Nueva Function `setBarberDayInactive` (`adminId = requireAdmin(request)`, Zod `{ barberId, date, inactive }`): actualiza `barbers/{barberId}.blockedDates` (`arrayUnion` / `arrayRemove`) y registra `toggle-barber-day` en `adminLog` para que el admin nunca escriba directo en Firestore (`AD2`).

### D2. Reutilización de componentes y servicios frontend
- **Servicios (`barberProfileService.ts`, `blockRules.ts`, `agendaService.ts`):**
  - Añadir parámetro opcional `barberId?: string` (al final, manteniendo compatibilidad total con `BarberAgendaPage` y `BarberProfilePage`) que se envía en el payload callable cuando el admin actúa sobre otro barbero.
  - En `barberProfileService.ts`, añadir `setAdminDayInactive(barberId, date, inactive)` llamando a `setBarberDayInactive`.
  - En `BlockRulesSheet.tsx` y `OfferingSheet.tsx`: aceptar prop opcional `barberId?: string` para reenviarlo al guardar (`setBlockRule`, `saveOffering`, `createService`) y mostrar los mismos textos y validaciones.
- **Pestaña `Agenda` (`src/components/admin/barbers/AdminBarberAgendaTab.tsx`, Figma `37:7392`):**
  - Carga `[watchBarber(barberId), watchBarberAppointments(barberId, days)]` (el admin ya tiene permiso de lectura de `barbers` y `appointments` en `firestore.rules`).
  - Carrusel de días `bookingDays` con `dayAvailability` (reutilizando `availabilityService`), `FilterPills` (`Todos`, `Pendientes`, `Finalizados`), lista de citas del día con abono de reserva, saldo pendiente, nota del cliente, botón `Ver ficha` (`getClientProfile` en `BottomSheet`) y botón `Finalizar y cobrar {saldo} Bs` (reutilizando `ChargeSheet`).
- **Pestaña `Servicios` (`src/components/admin/barbers/AdminBarberServicesTab.tsx`, Figma `37:7801`):**
  - Carga `[watchBarber(barberId), watchBarberAppointments(barberId, days), watchTakenSlots(barberId, days), listServices()]`.
  - Sección **Disponibilidad de días**: `Toggle` `Inactivo todo el día` (`setAdminDayInactive`) + carrusel de días.
  - Sección **Disponibilidad de horas**: grilla de `profileDay` con estados (`Disponible`, `Cita: ...`, `En pago`, `Inactivo`, `Pasó`), botones `Bloquear solo este día` / `Desbloquear hora` (`toggleHourBlock`), `Bloquear hora` (`BlockRulesSheet`) y `ExtraDayPanel` si el día no es laborable.
  - Sección **Mis servicios**: lista de servicios con foto, precio, duración, toque para editar (`OfferingSheet`), interruptor circular (`saveOffering`) y botón `Agregar servicio` (`OfferingSheet`).
