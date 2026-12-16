# Proposal

## Why

Actualmente los clientes solo pueden reservar para hoy y los 4 días siguientes (5 días en total), lo que limita a quienes planifican su corte para la semana siguiente. Ampliar la ventana por defecto a **10 días** (hoy y los 9 días siguientes, `BOOKING_DAYS = 10`, regla A4 de `docs/producto.md`) permite captar reservas anticipadas de inmediato y deja lista la constante base que luego hará configurable `[admin] configuracion-del-negocio`.

- **Tarjeta de Trello:** `[reservas] ventana-reserva-10-dias` (https://trello.com/c/QZFaYd8F/105-reservas-ventana-reserva-10-dias)
- **Figma:** https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=269-6648

## What Changes

- **Constante única por capa (`BOOKING_DAYS = 10`):** Cambiar `BOOKING_DAYS` de `5` a `10` en `src/services/availabilityService.ts` (cliente) y en `functions/src/booking/rules.ts` (servidor, reutilizada también por `functions/src/barber/extraDays.ts`).
- **Mensajes y textos dinámicos/actualizados:** Actualizar los textos de validación y estado vacío que decían *"4 días siguientes"* o *"5 días"* (`functions/src/booking/rules.ts`, `functions/src/barber/extraDays.ts`, `src/pages/booking/ScheduleStepPage.tsx`, `src/content/legal.ts`, JSDoc en `DayPicker`, `AgendaDayPicker`, `useAvailability` y `docs/componentes.md`).
- **Selector horizontal de 10 días en móvil:** Verificar y mantener el desplazamiento horizontal limpio en `DayPicker`, `AgendaDayPicker` y disponibilidad de `BarberProfilePage` para las 10 tarjetas de días, asegurando que el día seleccionado sea desplazable y accesible en pantallas móviles.
- **Verificación de slots e índices en Firestore:** Los documentos de `slots` se crean bajo demanda (ausencia = libre) y las consultas en vivo (`where('date', 'in', days)`) soportan hasta 30 valores en Firestore, por lo que 10 días funcionan sin migración ni índices compuestos nuevos.

### Out of Scope

- Configuración dinámica de la ventana desde el panel Admin (`5 · 7 · 10 · 14 · 30` días en Firestore): corresponde a `[admin] configuracion-del-negocio`.
- Corte de 15 minutos para reservar la hora en curso: corresponde a `[reservas] reservar-hora-en-curso`.
- Bloqueo de horarios individuales en días futuros desde la agenda: corresponde a `[barbero] bloquear-horarios-otros-dias`.

## Capabilities

### New Capabilities
<!-- Ninguna capacidad nueva -->

### Modified Capabilities
- `reservas`: La ventana de días reservables y la validación del servidor pasan de 5 días (hoy + 4) a 10 días por defecto (hoy + 9).
- `agenda-barbero`: El selector de días de la agenda del barbero muestra los 10 días de la ventana de reserva (hoy + 9).
- `perfil-barbero`: La sección de disponibilidad del perfil del barbero muestra los 10 días de la ventana de reserva (hoy + 9).

## Impact

- **Frontend (`src/`):** `src/services/availabilityService.ts`, `src/pages/booking/ScheduleStepPage.tsx`, `src/components/booking/DayPicker.tsx`, `src/components/agenda/AgendaDayPicker.tsx`, `src/hooks/useAvailability.ts`, `src/content/legal.ts` y sus tests unitarios.
- **Backend (`functions/`):** `functions/src/booking/rules.ts`, `functions/src/barber/extraDays.ts` y sus tests unitarios (`rules.test.ts`, `extraDays.test.ts`).
- **Documentación:** `docs/componentes.md` (`DayPicker`).
- **Firestore / Índices / Reglas:** Sin cambios en reglas ni índices (`in` con 10 fechas está dentro del límite de 30 de Firestore). Requiere despliegue de Functions y Hosting en `dev` para que el servidor acepte reservas de los días 6 al 10.
