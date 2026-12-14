# Design: perfil-barbero-pantalla

## Context

Figma `41-16709` (leído el 2026-11-27). `barbers/{id}` con turno, días, `blockedDates?`, oferta, rating y cortes; reglas `write: false`. `slots/{barberId}_{fecha}_{HHmm}` con `held | booked | walk_in`, de lectura pública y escritos por el servidor. El barbero tiene el claim `barberId`. `createBooking` y `availabilityService` ya respetan `blockedDates` y tratan como ocupado todo slot no `held`. Motivación y decisiones del responsable: ver `proposal.md`.

## Decisions

### D1. Bloqueo de horas con `slots` (`status: 'blocked'`)
- El barbero **crea** `slots/{barberId}_{fecha}_{HHmm}` `{ barberId, date, startTime, status: 'blocked', heldUntil: null, appointmentId: '' }` y **borra** solo los suyos `blocked`.
- Regla: `create` si el claim `barberId` coincide, el id corresponde a los datos y `status == 'blocked'`; como `create` falla si el documento existe, **no se puede bloquear un bloque con cita o retención** (se muestra "Ese horario ya tiene una cita"). `delete` si `resource.data.status == 'blocked'` y es suyo.
- `availabilityService` agrega `blocked` a los estados conocidos (ocupado). `createBooking` ya lo rechaza (no es `held`). La agenda muestra el bloque como **"Bloqueado"**.

### D2. Días inactivos (`blockedDates`)
Regla de `barbers/{id}`: `update` por el propio barbero si solo cambia `blockedDates` (lista ≤ 60). El cliente agrega/quita la fecha con `arrayUnion` / `arrayRemove`. Antes de activar, si el día tiene citas `confirmed`, se muestra el aviso con "Marcar inactivo igual" (no se cancelan).

### D3. Oferta (`setOffering`, onCall, barbero)
`{ serviceId, price, durationMinutes, active }` → valida servicio existente y activo, `price` número > 0 y ≤ 2000, `durationMinutes` entero 45–60, `active` bool; escribe `offerings.<serviceId>` del barbero del claim. Reglas puras con tests (`parseOffering`).

### D4. Pantalla
- **Encabezado** (tarjeta `surface`): foto 80×80, nombre, ★ rating, "N cortes realizados".
- **Días:** tarjetas 105×125 con "Hoy"/día, número y "N cupos"; seleccionado en dorado; inactivo/no laborable tachado con "0 cupos". Interruptor "Inactivo todo el día" para el día seleccionado (deshabilitado en días no laborables).
- **Horas:** grilla de 3 columnas (116×60) con hora en 24 h y estado: `Cita: <nombre>` (borde gris), `Disponible` (borde dorado), `Inactivo` (texto tachado, apagado), pasado (apagado sin acción), marca "Ahora" en el bloque en curso. Seleccionar un bloque libre o bloqueado habilita "Bloquear hora" / "Desbloquear hora".
- **Mis servicios:** tarjetas del catálogo (foto, nombre, descripción, precio) con círculo de verificación (`aria-pressed`, activa/pausa); el cuerpo de la tarjeta abre la hoja "Editar servicio" (precio, duración). Los servicios que nunca ofreció no se listan; "Agregar servicio" abre una hoja con esos servicios y precio/duración sugeridos (`basePrice`, `baseDuration`).
- Datos en vivo: `watchBarber` (documento), `watchTakenSlots` (slots de 5 días, ya existe), `watchBarberAppointments` (nombres en "Cita: …"), catálogo completo (`useCatalog` expone `services`).

### D5. Seed
`PRESERVED_BARBER_FIELDS` agrega `offerings` y `blockedDates`: un barbero existente conserva lo que editó.

## Risks / Trade-offs

- Un bloque bloqueado por el barbero y luego desbloqueado queda libre al instante (borrado del slot).
- Días inactivos con citas → se conservan; reprogramar está fuera de alcance.

## Migration Plan

`npm run check`; el responsable ejecuta `npm run deploy:backend`.

## Open Questions

Ninguna.
