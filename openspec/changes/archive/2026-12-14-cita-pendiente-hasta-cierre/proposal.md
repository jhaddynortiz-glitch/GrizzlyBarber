# Proposal: cita-pendiente-hasta-cierre

> Tarjeta de Trello: [`[citas] cita-pendiente-hasta-cierre`](https://trello.com/c/f69NbuAN) · Observaciones 2, 4 y 5 del responsable (2026-11-27) · Sin diseño en Figma

## Why

Hoy una cita confirmada desaparece de "Próximas" del cliente cuando termina su duración. En la agenda del barbero, si quedó sin cerrar de un día anterior, deja de verse, porque la agenda solo muestra hoy y los 4 días siguientes. Así quedan citas "colgadas" que nadie finaliza ni cancela. Además, el cliente todavía puede intentar cancelar después de la hora, aunque el servidor ya lo rechaza.

## What Changes

**Cliente (Mis Citas → Próximas):**
- La pestaña muestra **todas sus citas confirmadas** (pendientes), sin importar si ya pasó su hora, hasta que el barbero las **finalice** o las **cancele**.
  - Se leen con `clientId` + `status == 'confirmed'`, un índice que ya existe.
- **Contador:**
  - Antes de la cita, igual que hoy ("Hoy en 2 h", "Mañana", etc.).
  - Durante la duración, "En curso".
  - Después de la duración, "Esperando cierre del barbero".
- El botón **"Cancelar cita"** desaparece al llegar la hora de inicio. En su lugar aparece la nota "Ya llegó la hora de tu cita; tu barbero la cerrará al terminar."

**Barbero:** sin cambios en la agenda. Se probó una sección "Pendientes de días anteriores", pero el responsable decidió quitarla (2026-11-28): los días anteriores no se muestran en Mi Agenda.

**Fuera de alcance:** cierre automático de citas viejas, recordatorios al barbero, el "Próximo turno" del Inicio (va en [cliente] inicio-proximo-turno).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `citas-cliente`: nuevo requisito "Cita pendiente hasta su cierre".

## Impact

- **Frontend:**
  - `appointmentService`: `watchClientConfirmed`, `upcomingFrom` y `countdownLabel`.
  - `UpcomingAppointmentCard` (botón y nota) y `AppointmentsPage`.
- **Sin cambios** en Functions, reglas ni índices: `completeAppointment`, `markNoShow` y `cancelByBarber` ya aceptan citas de días anteriores.
- **Deploy:** solo `deploy:hosting`.
