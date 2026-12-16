# Proposal

## Why

Actualmente un cliente puede reservar el bloque de la hora actual mediante **"Reservar ahora"** durante toda la hora en curso (hasta el minuto 59:59), lo que deja muy poco margen al barbero y al propio cliente para trasladarse y pagar el adelanto. Limitar la reserva de la hora en curso a los **primeros 15 minutos** (hasta el minuto `14:59` en hora de Bolivia UTC−4) asegura turnos puntuales y mantiene sincronizados al frontend y al servidor sin depender de la zona horaria del dispositivo.

- **Tarjeta de Trello:** `[reservas] reservar-hora-en-curso` (https://trello.com/c/ubNYVhtW/102-reservas-reservar-hora-en-curso)

## What Changes

- **Corte de 15 minutos como constante única por entorno (`CURRENT_BLOCK_CUTOFF_MINUTES = 15`):**
  - En `src/services/availabilityService.ts` (cliente) y `functions/src/booking/rules.ts` (servidor), el bloque en curso solo es reservable mientras `now < start + 15 minutos` (ej. el bloque de `12:00` hasta las `12:14:59`; desde las `12:15:00` queda cerrado).
- **Cálculo explícito en hora de Bolivia (UTC−4) en el frontend:**
  - Extraer utilidades puras de hora de Bolivia (`laPazDateKey` y `laPazInstant`, `OFFSET_MS = -4 * 60 * 60_000`) en `src/lib/boliviaTime.ts` para que `availabilityService.ts` evalúe "hoy" y el corte de 15 minutos en hora de Bolivia independientemente de la zona horaria del navegador/dispositivo, igual que `functions/src/booking/time.ts`.
- **Rechazo claro en el servidor:**
  - `validateBooking` en `functions/src/booking/rules.ts` aplica el mismo corte de 15 minutos y devuelve un mensaje claro si el cliente intenta reservar la hora en curso después del minuto `14:59`.
- **Tests de borde (12:14:59 vs 12:15:00) en cliente y Functions:**
  - Cubrir ambos extremos exactos en `availabilityService.test.ts`, `rules.test.ts` y `ScheduleStepPage.test.tsx`.

### Out of Scope

- Cambios en la lógica de **walk-in** del barbero (`registerWalkIn` y `walkInOpen` en `agendaService.ts` / `walkIn.ts` mantienen la hora completa para atención presencial).
- Hacer configurable el corte de 15 minutos desde el panel Admin.

## Capabilities

### New Capabilities
<!-- Ninguna capacidad nueva -->

### Modified Capabilities
- `reservas`: La reserva del bloque en curso ("Reservar ahora") queda habilitada únicamente durante los primeros 15 minutos de la hora (hasta `mm:14:59`, hora de Bolivia UTC−4), tanto en el selector del cliente como en la validación del servidor.

## Impact

- **Frontend (`src/`):** `src/lib/boliviaTime.ts` (nuevo), `src/services/availabilityService.ts`, `src/services/availabilityService.test.ts`, `src/pages/booking/ScheduleStepPage.test.tsx`.
- **Backend (`functions/`):** `functions/src/booking/rules.ts`, `functions/src/booking/rules.test.ts`.
- **Firestore / Índices / Reglas:** Sin cambios. Requiere despliegue de Hosting y Functions en `dev` tras aprobarse e implementarse.
