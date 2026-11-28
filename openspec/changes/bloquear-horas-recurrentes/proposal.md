# Proposal: bloquear-horas-recurrentes

> Tarjeta de Trello: [`[barbero] bloquear-horas-recurrentes`](https://trello.com/c/vQmAHXPT) · Épica: Barbero · Figma: hoja "Bloquear hora" (723:13066), desde Mi Perfil (41:16709)

## Why

El barbero tiene horas que se repiten cada semana en las que no atiende (almuerzo, una cita médica fija). Hoy solo puede bloquear una hora de un día puntual, una por una, dentro de los próximos 5 días. El Figma agrega una hoja para bloquear varias horas con un motivo y repetirlas en los días de la semana que elija.

## What Changes

- **Hoja "Bloquear hora"** (Figma 723:13066), abierta desde el botón "Bloquear hora" de Mi Perfil **cuando no hay una hora elegida** en la grilla (con una hora elegida, el botón sigue bloqueando solo ese día, como hoy; decisión del responsable):
  - Chips de motivo: los bloqueos ya guardados, más "Almuerzo" y "Médico" si no existen, y **"+ Añadir"** para escribir un motivo propio (3–30 caracteres).
  - Días de la semana L–S con check (solo los días que trabaja; domingo deshabilitado).
  - Grilla de horas del turno: **DISPONIBLE** (se puede marcar) u **OCUPADO** (ya la usa otro motivo en alguno de esos días).
  - **"Guardar cambios"**. Si se desmarcan todas las horas o todos los días, el bloqueo de ese motivo se elimina.
- **Cloud Function `setBlockRule`** (solo el barbero): valida motivo, días y horas del turno, que no se cruce con otro motivo y un máximo de 10 bloqueos. Guarda `blockRules` en el barbero y devuelve cuántas **citas confirmadas futuras** caen en esas horas.
- **Las citas existentes se respetan** (decisión del responsable): el bloqueo aplica a las reservas nuevas y la app avisa "Tienes N citas en esas horas; se mantienen".
- **Efecto del bloqueo en toda la app:**
  - Paso 3: esas horas aparecen **OCUPADO**.
  - `createBooking` y `registerWalkIn` las rechazan.
  - Agenda: el bloque muestra "Bloqueado · Almuerzo".
  - Mi Perfil: la hora muestra el motivo y no se puede desbloquear desde la grilla (se edita en la hoja).

**Fuera de alcance:** bloqueos con fecha de fin, horas parciales (los bloques siguen siendo de 1 h).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Bloqueos recurrentes de horas".

## Impact

- **Functions:** `functions/src/barber/blockRules.ts` (+ tests), `rules.ts` (`validateBooking`), `walkIn.ts`, export en `index.ts`.
- **Frontend:** `Barber.blockRules` en tipos, helper puro `ruleFor(barber, date, time)`; `availabilityService`, `agendaService`, `barberProfileService`; `BlockRulesSheet` y `BarberProfilePage`.
- **Datos:** campo nuevo `barbers/{id}.blockRules` (solo lo escribe la Function); `seed` lo preserva.
- **Deploy:** `npm run deploy:backend` y `deploy:hosting`. Sin cambios en reglas de Firestore.
