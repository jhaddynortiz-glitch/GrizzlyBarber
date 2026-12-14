# Proposal: mis-citas-proximas

> Tarjeta de Trello: [`[cliente] mis-citas-proximas`](https://trello.com/c/MIRC9q5r) · Épica: Cliente · Figma `269-10286` (y la tarjeta de detalle `577-14637`)

## Why

Después del pase de turno, "Mis Citas" (`/citas`) es un placeholder: el cliente no puede volver a ver su reserva, cuándo es, dónde ni cuánto le falta pagar.

## What Changes

- **Pantalla Mis Citas** con pestañas **Próximas · Completadas · Canceladas** (la pestaña vive en la URL: `/citas`, `/citas?tab=completadas`, `/citas?tab=canceladas`, producto §3).
- **Pestaña Próximas** (esta tarjeta), en vivo:
  - Citas `confirmed` del cliente que aún no terminaron, de la más cercana a la más lejana.
  - Cada cita: bloque de fecha (mes y día), fecha larga, hora y duración, **cuenta regresiva** ("En 3 días", "Mañana", "Hoy en 2 h", "En curso"), barbero (foto, rango, rating si tiene, sillón), servicio con descripción, código `#GB-XXXXX`, **dirección con "Ver mapa"**, desglose (total, adelanto pagado por QR, **saldo en caja**) y "Esta cita suma 1 corte a tu Tarjeta Grizzly".
  - Botón **"Cancelar cita"** visible pero **deshabilitado** con "Disponible pronto": la cancelación (motivo, reglas de 2 h, devolución) es de `[cliente] cancelar-cita`.
  - Estado vacío con "Reservar".
- **Pestañas Completadas y Canceladas:** muestran "Disponible pronto" hasta sus tarjetas (`mis-citas-completadas-y-valorar`, `mis-citas-canceladas`).
- Reutiliza `business_config/shop`, el catálogo (foto, rango, sillón) y los formatos del pase.

**Adaptaciones respecto al Figma:** "Acumulas 25 pts" → "Esta cita suma 1 corte a tu Tarjeta Grizzly" (§6.6); el barbero muestra el nombre del catálogo (sin apodos de ejemplo).

**Fuera de alcance:** cancelar, valorar, citas completadas y canceladas, citas `awaiting_payment` (se retoman desde el paso 4).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `citas-cliente`: se precisan la cuenta regresiva, el orden y la pestaña en la URL de "Mis Citas por pestañas".

## Impact

- **Código:** `src/pages/AppointmentsPage.tsx` (+ test), `src/components/appointments/UpcomingAppointmentCard.tsx`, `src/services/appointmentService.ts` (`watchUpcomingAppointments`, `countdownLabel`) (+ tests), formatos compartidos con el pase.
- **Firestore:** sin cambios; la consulta usa el índice existente `clientId ASC, date DESC`.
