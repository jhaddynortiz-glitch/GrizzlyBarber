# Proposal: mi-horario-semanal

**Tarjeta de Trello:** `[perfil-barbero] mi-horario-semanal` ([CgKW0kwv](https://trello.com/c/CgKW0kwv/129-perfil-barbero-mi-horario-semanal))  
**Figma:**
- Ubicación del botón `Mi horario semanal` (debajo de `Bloqueos recurrentes`): https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=253-7137
- Bottom Sheet `Mi horario semanal` (Lun–Dom): https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=253-7204

## Why

Actualmente los barberos no pueden configurar su horario semanal base (`barber.schedule`) desde la app: los días de descanso y horarios habituales dependen del seed inicial, y un barbero creado desde Admin (`assignBarber`) arranca con `schedule: null` y `workDays: []`, sin poder atender hasta editar Firestore manualmente. Permitir que el barbero (y el admin) definan su horario semanal Lun–Dom y asignar el horario del local por defecto al dar de alta un barbero evita trabajo semanal repetitivo.

## What Changes

- **Backend (`functions/`):**
  - Nueva Cloud Function `setWeeklySchedule` (autorizada para barbero dueño o admin con `adminLog`): valida el mapa semanal `'0'..'6'` (`{ start, end } | null` con `6 <= start < end <= 23`), guarda `schedule` (y `workDays` sincronizado por compatibilidad) y devuelve el conteo de citas activas o retenciones futuras afectadas si algún día pasa a descanso o se recorta.
  - Actualizar `assignBarber` en `functions/src/admin/barbers.ts` para asignar por defecto el `schedule` de `business_config/shop` al crear un barbero nuevo.
- **Frontend:**
  - Nuevo componente `WeeklyScheduleSheet` (`src/components/barber-profile/WeeklyScheduleSheet.tsx`) con los 7 días (**Lun–Dom**), switch por día (`Descansa` o selectores `Desde / Hasta`), aviso de confirmación si hay citas/retenciones activas futuras afectadas y botones `Cancelar` / `Guardar horario semanal`.
  - Agregar botón **`Mi horario semanal`** en `HourBlockActions` (o debajo de `Bloqueos recurrentes` en `BarberProfilePage.tsx` y `AdminBarberServicesTab.tsx`).

## Capabilities

### New Capabilities
*(Ninguna)*

### Modified Capabilities
- `perfil-barbero`: configuración del horario semanal base (`schedule` Lun–Dom) desde `Mi perfil` mediante `WeeklyScheduleSheet`.
- `admin`: alta de barbero en `assignBarber` con `schedule` por defecto del negocio y edición de `Mi horario semanal` desde `AdminBarberServicesTab.tsx`.

## Impact

- **Backend (`functions/`):** `functions/src/barber/weeklySchedule.ts` (nuevo), `functions/src/admin/barbers.ts`, `functions/src/index.ts` y tests.
- **Frontend:** `src/components/barber-profile/WeeklyScheduleSheet.tsx` (nuevo), `src/components/barber-profile/HourBlockActions.tsx`, `src/pages/BarberProfilePage.tsx`, `src/components/admin/barbers/AdminBarberServicesTab.tsx`, `src/services/barberProfileService.ts` y tests.
- **Fuera de alcance:** migración o retiro de campos heredados `shift`/`hours`/`workDays` y reglas de `OccupancyGrid` (`limpieza-horarios-ocupacion-y-reglas-slots`).
