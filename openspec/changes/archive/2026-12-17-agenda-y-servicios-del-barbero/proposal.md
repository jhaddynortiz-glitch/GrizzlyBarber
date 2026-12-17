# Proposal: agenda-y-servicios-del-barbero

**Tarjeta Trello:** `[admin] agenda-y-servicios-del-barbero` (https://trello.com/c/vW4TWDhZ)

## Por qué

En `/admin/barberos/:id` (`AdminBarberDetailPage.tsx`), la pestaña **Métricas** ya está implementada, pero **Agenda** y **Servicios** siguen en marcador `ComingSoon`. Cuando un barbero no puede atender o necesita configurar su disponibilidad y catálogo, el dueño debe poder operar su agenda (ver citas, ver ficha y finalizar/cobrar) y gestionar sus días, bloqueos y servicios desde el panel, dejando todo registrado en `adminLog` (`AD4`, `AD9`).

## Qué cambia

- **Autorización admin en Functions existentes + `adminLog` (`functions/src/access.ts`, `index.ts` y módulos de cobro/bloqueos/catálogo):**
  - Nuevo helper `resolveBarberActor(request, db, appointmentId?)` / `requireBarberOrAdmin(request, barberId?)` para autorizar también a usuarios con `admin: true` sobre cualquier `barberId` en `completeAppointment`, `markNoShow`, `getClientProfile`, `reviewPayment`, `cancelByBarber`, `setOffering`, `createService`, `setBlockRule`, `toggleHourBlock` y `setExtraDay`.
  - Nueva Cloud Function `setBarberDayInactive` para marcar/desmarcar un día inactivo en `barbers/{id}.blockedDates` desde el panel admin sin escribir directo a Firestore (`AD2`).
  - Toda acción ejecutada como `admin` registra su entrada correspondiente en `adminLog` (`AD4`).
- **Servicios frontend compartidos (`src/services/agendaService.ts`, `barberProfileService.ts`, `blockRules.ts`):**
  - Parametrizar opcionalmente `barberId` en las llamadas desde el panel admin (`completeAppointment`, `markNoShow`, `getClientProfile`, `setOffering`, `createService`, `setBlockRule`, `toggleHourBlock`, `setExtraDay`, `setBarberDayInactive`) reutilizando los mismos servicios y hojas modales (`ChargeSheet`, `BlockRulesSheet`, `OfferingSheet`, `ExtraDayPanel`) sin duplicar lógica.
- **UI en `/admin/barberos/:id` (`AdminBarberDetailPage.tsx` + componentes en `src/components/admin/barbers/`):**
  - **`AdminBarberAgendaTab.tsx` (Figma `37:7392`):** carrusel de días reservables con cupos, filtros `Todos / Pendientes / Finalizados`, tarjetas de cita con abonos, nota del cliente, `Ver ficha` y `Finalizar y cobrar` (conectado a `ChargeSheet` + `completeAppointment` + `markNoShow`).
  - **`AdminBarberServicesTab.tsx` (Figma `37:7801`):** `Inactivo todo el día`, carrusel de días, grilla de horas con estados y `Bloquear hora` (`BlockRulesSheet` / `toggleHourBlock` sin pisar citas activas), `ExtraDayPanel`, lista `Mis servicios` con toggle activo/inactivo, edición de precio/duración y `+ Agregar servicio` (`OfferingSheet`).
- **Tests:** autorización admin + `adminLog` en `functions/` y tests de ambas pestañas en `src/pages/admin/AdminBarbersPage.test.tsx` (o archivo dedicado `AdminBarberDetailPage.test.tsx`).

## Fuera de alcance

- Editar el horario semanal base (`workDays` / `schedule`) o la ficha pública del barbero (`[barbero] editar-perfil-barbero`).
- Registrar walk-ins desde el panel admin (se mantiene en la agenda del propio barbero).
