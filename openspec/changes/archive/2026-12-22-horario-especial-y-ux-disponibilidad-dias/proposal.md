# Proposal: horario-especial-y-ux-disponibilidad-dias

**Tarjeta de Trello:** `[perfil-barbero] horario-especial-y-ux-disponibilidad-dias` ([bLknd3Qn](https://trello.com/c/bLknd3Qn/128-perfil-barbero-horario-especial-y-ux-disponibilidad-dias))  
**Figma (Propuestas aprobadas):**
- Estado normal / acordeón cerrado: https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=249-6824
- Acordeón abierto + hora seleccionada: https://www.figma.com/design/O3yzw69M3XGcDPRlRrQs0U/Sin-t%C3%ADtulo?node-id=249-6887

## Why

En `/barbero/perfil`, la sección de disponibilidad de días alterna entre dos controles distintos según si la fecha es descanso semanal (`ExtraDayPanel` — *"Trabajar este día"* con `Desde / Hasta`) o día laboral (*"Inactivo todo el día"*), lo que confunde al barbero porque el formulario de horario aparece solo en algunos días y no permite ampliar o reducir horas en un día laboral normal. Además, el botón **"Bloquear hora"** cambia dinámicamente de significado según haya una hora seleccionada o no, y existen inconsistencias entre frontend y backend (ventana fija de 10 días frente a `shop.bookingDays`, escritura directa de `blockedDates`, conteo parcial de citas activas al apagar un día y convivencia conflictiva entre `blockedDates` y `extraDays`).

## What Changes

- **UI unificada de disponibilidad de días (Barbero y Admin):**
  - Reemplazar la bifurcación actual por un flujo único en todos los días: switch **`Trabajar este día`** (apagado por defecto en descansos semanales, encendido en días laborables), resumen del horario vigente (`Horario habitual: HH:mm a HH:mm`, `Horario especial solo este día: HH:mm a HH:mm` o `Descansas este día`) y botón **`Cambiar horario`** que despliega en acordeón el selector `Desde / Hasta` con **`Cancelar`**, **`Guardar horario`** y **`Volver a horario habitual`**.
  - Compartir el mismo componente y comportamiento entre `BarberProfilePage.tsx` y `AdminBarberServicesTab.tsx`.
- **Separación de acciones de bloqueo de horas:**
  - Botón fijo **`Bloqueos recurrentes`** que siempre abre `BlockRulesSheet`.
  - Barra contextual **`Bloquear HH:mm solo este día`** / **`Desbloquear HH:mm`** + **`Soltar`** visible únicamente cuando hay una hora seleccionada en la grilla.
- **Consistencia de backend, ventana y zona horaria:**
  - Permitir `extraDays[date]` también en días laborables (ampliar o recortar horas) y unificar estado por fecha entre `blockedDates` y `extraDays` (apagar un día borra su `extraDays[date]`; habilitar un horario especial quita `date` de `blockedDates`).
  - Pasar **"Inactivo todo el día"** del barbero por Cloud Function (igual que Admin, con limpieza de fechas pasadas para no saturar el límite de 60 elementos).
  - Contar todas las citas activas (`confirmed`, `awaiting_payment`, `payment_review`) y retenciones activas en `slots` al apagar un día o recortar un horario (permitiendo recortar con aviso y conservando las citas).
  - Leer `business_config/shop.bookingDays` en perfil del barbero, pestaña de servicios del admin y agenda (`agendaDefaultDays`), eliminando el `10` fijo.
  - Usar hora de Bolivia (`laPazDateKey`) en `scheduleLabel`.

## Capabilities

### New Capabilities
*(Ninguna)*

### Modified Capabilities
- `perfil-barbero`: unificación de disponibilidad diaria (`Trabajar este día` + acordeón `Cambiar horario` en cualquier día), separación de `Bloqueos recurrentes` vs bloqueo puntual, conteo completo de citas/retenciones activas, `blockedDates` vía Function con limpieza y ventana `shop.bookingDays`.
- `admin`: uso del mismo panel unificado de disponibilidad diaria/horaria y ventana `shop.bookingDays` en `AdminBarberServicesTab.tsx`, además de unificación server-side de `setBarberDayInactive` / `setExtraDay`.

## Impact

- **Frontend:** `src/pages/BarberProfilePage.tsx`, `src/components/barber-profile/ExtraDayPanel.tsx`, `src/components/admin/barbers/AdminBarberServicesTab.tsx`, `src/services/barberProfileService.ts`, `src/services/agendaService.ts`, `src/services/schedule.ts` y tests unitarios asociados.
- **Backend (`functions/`):** `functions/src/barber/extraDays.ts`, `functions/src/admin/barbers.ts`, `functions/src/index.ts` y sus tests (`extraDays.test.ts`, `barbers.test.ts`).
- **Fuera de alcance:** edición del `schedule` semanal base (`[perfil-barbero] mi-horario-semanal`), cierre de regla directa de `slots` en `firestore.rules`, `OccupancyGrid` y migración de campos heredados `shift`/`hours`/`workDays` (`[platform-architecture] limpieza-horarios-ocupacion-y-reglas-slots`).
