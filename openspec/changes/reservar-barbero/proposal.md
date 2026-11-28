# Proposal: reservar-barbero

> Tarjeta de Trello: [`[cliente] reservar-barbero`](https://trello.com/c/Z9G0orLO) · Épica: Cliente · Figma `269-7085`

## Why

Es el paso 2 de la reserva; hoy `/reservar/barbero` es un placeholder. El precio y la duración reales dependen del barbero (§3), así que aquí el cliente ve cuánto pagará y cuánto dura su servicio antes de elegir horario.

## What Changes

- **Paso 2 "Selecciona a tu Barbero"** según Figma, sobre la base del paso 1 (`BookingStepLayout`, store `useBooking`):
  - Progreso "Paso 2 de 4" y el servicio elegido bajo el título ("Para: Fade Signature").
  - Solo los barberos activos que ofrecen el servicio elegido, con foto, nombre, rating (si tiene valoraciones), especialidades como etiquetas y **su precio y duración** para ese servicio (§9.7).
  - Selección única; "Continuar" deshabilitado sin selección y lleva a `/reservar/horario`.
  - Si el cliente llegó con "Elegir" desde el Inicio, ese barbero ya aparece seleccionado.
  - Carga, error con "Reintentar" y estado vacío.
- **Sin servicio elegido** (entrada directa o servicio que dejó de estar disponible) → vuelve al paso 1.

**Adaptaciones respecto al Figma:**
- "Disponible ahora / en 2 horas" → **"Turno tarde · Sillón 1"**, igual que en el Inicio: la disponibilidad real se calcula en el paso 3 (`[cliente] reservar-dia-y-hora`).
- Se agregan precio y duración del barbero (§9.7); el Figma repite "Jose Maral" con datos de ejemplo (§9.5).

**Fuera de alcance:** disponibilidad horaria, cita y pago.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `reservas`: se agrega el requisito del paso 2.

## Impact

- **Código:** `src/pages/booking/BarberStepPage.tsx` (+ test), `src/components/booking/BarberOption.tsx`, `src/components/booking/OptionCard.tsx` (tarjeta seleccionable común con `ServiceOption`), `src/app/router.tsx`.
- **Firestore:** solo lecturas existentes.
