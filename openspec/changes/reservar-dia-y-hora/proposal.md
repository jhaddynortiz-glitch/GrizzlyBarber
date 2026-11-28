# Proposal: reservar-dia-y-hora

> Tarjeta de Trello: [`[cliente] reservar-dia-y-hora`](https://trello.com/c/C0aHMTKQ) · Épica: Cliente · Figma `269-5816`

## Why

Es el paso 3 de la reserva; hoy `/reservar/horario` es un placeholder. Para mostrar qué bloques están libres, el cliente necesita saber cuáles están ocupados **sin** poder leer las citas de otros clientes (tienen datos personales). Se decidió con el responsable (2026-11-22) una **colección pública de bloques ocupados** en lugar de una Cloud Function.

## What Changes

- **Colección `slots`** (nueva): un documento por bloque ocupado, con id único `{barberId}_{YYYY-MM-DD}_{HHmm}` y solo datos no personales (barbero, fecha, hora, estado, retención hasta). Lectura pública; **escritura bloqueada** en esta tarjeta (la habilitan el paso 4 y la agenda del barbero con sus reglas). El id único es lo que después impedirá que dos clientes tomen el mismo bloque.
- **Cálculo de disponibilidad** (función pura con tests): hoy y los 4 días siguientes; bloques de 1 hora del turno del barbero (mañana 09–13, tarde 14–20 como hora de inicio); días no laborables o bloqueados sin cupos; hoy solo bloques que aún no empezaron; ocupados los bloques con cita reservada, walk-in o retención vigente.
- **Paso 3 "Selecciona día y hora"** según Figma:
  - Progreso "Paso 3 de 4" y resumen "Servicio · Barbero".
  - Selector de 5 días (nombre, número y cupos libres); días sin cupos deshabilitados. Por defecto se eligen **hoy y su horario libre más cercano** (pedido del responsable).
  - Grilla de bloques en **formato 24 h** (09:00, 10:00…) con estados libre / seleccionado / ocupado.
  - La disponibilidad se actualiza en vivo; si el bloque elegido se ocupa mientras el cliente mira, se deselecciona con un aviso.
  - "Continuar" deshabilitado sin bloque; lleva a `/reservar/pago`.
  - Sin servicio o barbero elegido → vuelve al paso correspondiente.

**Adaptaciones respecto al Figma:** formato 24 h y solo los 5 días permitidos (§9.11). Los bloques ocupados se muestran deshabilitados (spec `reservas` y `TimeSlotGrid` en `docs/componentes.md`); los ya iniciados de hoy se ocultan. *Nota:* la tarjeta de Trello dice "se ocultan bloques ocupados"; se sigue la spec.

**Fuera de alcance:** crear la cita, retener el bloque y pagar (`[cliente] pago-qr`), walk-ins (`[barbero] agenda`), bloqueos de fechas por el barbero (no hay pantalla; el campo `blockedDates` se respeta si existe), límite de citas activas por cliente (§6.3 A5, ❓).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `reservas`: se agregan el requisito del paso 3 y el de bloques ocupados públicos; se precisa "Ventana de reserva y bloques" con la hora de inicio de cada turno.

## Impact

- **Código:** `src/services/availabilityService.ts` (+ tests), `src/pages/booking/ScheduleStepPage.tsx` (+ test), `src/components/booking/DayPicker.tsx`, `TimeSlotGrid.tsx`, `src/types/index.ts` (`Slot`, `blockedDates?`), `src/store/booking.ts` (`selectSlot`), `src/app/router.tsx`.
- **Firestore:** colección `slots` y su bloque en `firestore.rules` (**el responsable ejecuta `npm run deploy:rules`**). Consulta `barberId == X && date in [5 días]`, servida por índices simples (sin índice compuesto).
