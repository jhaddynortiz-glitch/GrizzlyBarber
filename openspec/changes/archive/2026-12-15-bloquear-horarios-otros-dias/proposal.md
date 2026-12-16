# Proposal

## Why

Actualmente el barbero solo puede bloquear o desbloquear horas puntuales desde su perfil escribiendo directamente en Firestore sin validación de ventana de reserva en el servidor, y desde su **Agenda** (`/barbero/agenda`) no tiene acciones para bloquear o desbloquear horarios de hoy ni de los próximos días. Centralizar el bloqueo/desbloqueo puntual de horarios en Cloud Functions (`functions/src/barber/blockRules.ts`) y exponerlo tanto en la Agenda como en el Perfil permite al barbero organizar toda su semana dentro de la ventana de 10 días con protección real contra citas activas o retenidas.

- **Tarjeta de Trello:** `[barbero] bloquear-horarios-otros-dias` (https://trello.com/c/EPxh42iz/104-barbero-bloquear-horarios-otros-dias)
- **Figma:** https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=565-3563

## What Changes

- **Validación en el servidor (`functions/src/barber/blockRules.ts` + Cloud Function `toggleHourBlock`):**
  - Reglas puras `parseHourBlock` y `validateHourBlock` que aceptan hoy y fechas futuras dentro de la ventana (`BOOKING_DAYS`, en hora de Bolivia UTC−4), y rechazan fechas pasadas, fechas fuera de la ventana, horas fuera del horario del barbero o bloques ya terminados.
  - Operación transaccional `toggleHourBlock` que impide bloquear un bloque con cita activa (`booked` / `walk_in`) o retenida vigente (`held`), devolviendo el motivo específico al cliente, y actualiza `slots/{barberId}_{date}_{HH00}` para que los clientes vean el cambio en tiempo real.
- **Bloqueo y desbloqueo desde la Agenda y el Perfil del barbero:**
  - En `BarberAgendaPage.tsx`, permitir bloquear cualquier bloque libre futuro/en curso de cualquier día reservable y desbloquear bloques bloqueados puntualmente (mostrando aviso o error claro si hay cita/retención).
  - En `BarberProfilePage.tsx`, mostrar un mensaje claro con el motivo cuando el barbero toca una hora que ya tiene cita o está retenida para pago, y enrutar `blockHour` / `unblockHour` (`barberProfileService.ts`) hacia la Cloud Function `toggleHourBlock`.

### Out of Scope

- Cambios en bloqueos recurrentes semanales (`setBlockRule` / `BlockRulesSheet`).
- Gestión de agenda y bloqueos de otros barberos por parte del Super Admin (corresponde a `[admin] agenda-y-servicios-del-barbero`).

## Capabilities

### New Capabilities
<!-- Ninguna capacidad nueva -->

### Modified Capabilities
- `agenda-barbero`: El barbero puede bloquear y desbloquear horarios puntuales de hoy y de cualquier día futuro dentro de la ventana de reserva desde su agenda o perfil, validado en el servidor y reflejado en tiempo real para los clientes.

## Impact

- **Backend (`functions/`):** `functions/src/barber/blockRules.ts`, `functions/src/barber/blockRules.test.ts`, `functions/src/index.ts`.
- **Frontend (`src/`):** `src/services/barberProfileService.ts`, `src/pages/BarberAgendaPage.tsx`, `src/pages/BarberProfilePage.tsx`, `src/pages/BarberAgendaPage.test.tsx`, `src/pages/BarberProfilePage.test.tsx`.
- **Firestore / Índices / Reglas:** Sin índices nuevos; `slots` ya tiene lectura pública en tiempo real. Requiere despliegue de Functions y Hosting en `dev`.
