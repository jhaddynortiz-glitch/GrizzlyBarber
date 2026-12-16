# Design: bloquear-horarios-otros-dias

## Contexto

El barbero ya dispone de un selector de 10 días (`BOOKING_DAYS`) tanto en `/barbero/agenda` (`AgendaDayPicker`) como en `/barbero/perfil`, pero:
1. En `/barbero/agenda` no existen acciones para bloquear/desbloquear horas libres de hoy ni de días futuros.
2. En `/barbero/perfil`, `blockHour` y `unblockHour` escribían directamente en Firestore sin validar la ventana de reserva en el servidor ni distinguir claramente en la UI por qué no se puede bloquear un bloque ocupado o retenido.

## Decisiones Técnicas

### D1. Reglas y Cloud Function en `functions/src/barber/blockRules.ts`
- Agregar tipos y funciones puras:
  - `HourBlockInput`: `{ date: string; startTime: string; block: boolean }`
  - `parseHourBlock(data: unknown): HourBlockInput | null` — valida `YYYY-MM-DD`, `HH:00` y `typeof block === 'boolean'`.
  - `validateHourBlock(barber, input, now): string | null`:
    - Calcula `today = laPazDateKey(now)` y `last = addDays(today, BOOKING_DAYS - 1)`.
    - Si `input.block`:
      - Si `input.date < today || input.date > last` → `` `Solo puedes bloquear horarios de hoy o los ${BOOKING_DAYS - 1} días siguientes.` ``
      - Si `(barber.blockedDates ?? []).includes(input.date) || !blockStartsOn(barber, input.date).includes(input.startTime)` → `'Ese horario no pertenece a tu jornada de ese día.'`
      - Si `laPazInstant(input.date, input.startTime).getTime() + 60 * 60_000 <= now.getTime()` → `'Ese horario ya pasó.'`
    - Si `!input.block` (desbloquear):
      - Si `input.date < today` → `'No puedes modificar horarios de días pasados.'`
- Operación transaccional `toggleHourBlock(db, barberId, input, now)`:
  - En transacción lee `barbers/{barberId}` y `slots/${slotId(barberId, input.date, input.startTime)}`:
    - Si `!barberSnap.exists` → `BookingError('not-found', 'Tu perfil de barbero no existe.')`.
    - Ejecuta `validateHourBlock(...)`; si devuelve error → `BookingError('invalid', error)`.
    - Si `input.block`:
      - Si el slot existe:
        - Si `status === 'blocked'` → idempotente (retorna sin error).
        - Si `status === 'held'` y `heldUntil > now` → `BookingError('precondition', 'Ese horario está retenido por un cliente en pago; no se puede bloquear.')`.
        - Si `status === 'booked'` o `status === 'walk_in'` → `BookingError('precondition', 'Ese horario ya tiene una cita activa; no se puede bloquear.')`.
      - Escribe `slots/{slotId}` con `{ barberId, date, startTime, status: 'blocked', heldUntil: null, appointmentId: '' }`.
    - Si `!input.block`:
      - Si el slot existe y `status === 'blocked'`, lo elimina (`tx.delete(slotRef)`).
- Exportar `toggleHourBlock` en `functions/src/index.ts` protegida con `requireBarber(request)`.

### D2. Servicio cliente (`src/services/barberProfileService.ts`)
- Actualizar `blockHour(_barberId, date, startTime)` y `unblockHour(_barberId, date, startTime)` para invocar `httpsCallable(functions, 'toggleHourBlock')({ date, startTime, block: true | false })`, manteniendo la firma existente compatible con los llamadores y traduciendo los errores del servidor con su mensaje exacto.

### D3. UI en Agenda (`BarberAgendaPage.tsx`) y Perfil (`BarberProfilePage.tsx`)
- **`BarberAgendaPage.tsx`:**
  - En `Timeline`:
    - En bloques `free` que aún no terminaron (`!block.started` o `block.walkInOpen`): mostrar el botón compacto **`Bloquear`** (variante `secondary` con ícono `Lock`, `aria-label="Bloquear las HH:00"`), conviviendo con **`Registrar walk-in`** cuando es hoy.
    - En bloques `blocked` puntuales (`block.state === 'blocked' && !block.reason && !block.started`): mostrar **`Desbloquear`** (`Unlock`, `aria-label="Desbloquear las HH:00"`).
    - En bloques con cita activa o `holding` (`Reservando…`), nunca aparece el botón de bloquear.
  - Al ejecutar bloqueo/desbloqueo: deshabilita mientras guarda (`busy`), muestra confirmación (`notice`) o error claro del servidor (`role="alert"`), y `watchTakenSlots` refleja el cambio en vivo.
- **`BarberProfilePage.tsx`:**
  - Cuando el barbero selecciona una hora en estado `'booked'` o `'holding'`, mostrar debajo del botón el motivo explícito (`"Ese horario ya tiene una cita activa; no se puede bloquear."` / `"Ese horario está retenido por un cliente en pago; no se puede bloquear."`).
  - Los 10 días del selector siguen funcionando con desplazamiento horizontal y validación en servidor vía `blockHour` / `unblockHour`.
