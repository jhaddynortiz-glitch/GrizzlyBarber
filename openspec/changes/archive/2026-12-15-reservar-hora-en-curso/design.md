# Design: reservar-hora-en-curso

## Contexto

Actualmente, `availabilityService.ts` (cliente) y `functions/src/booking/rules.ts` (servidor) permiten reservar el bloque en curso durante los 60 minutos completos (`start + 3_600_000` / `60 * 60_000`), y además el cliente evalúa `bookingDays` y `dayAvailability` usando la hora local del dispositivo en lugar de la hora de Bolivia (UTC−4).

## Decisiones Técnicas

### D1. Constante única de corte (`CURRENT_BLOCK_CUTOFF_MINUTES = 15`)
- **Frontend (`src/services/availabilityService.ts`):**
  - `export const CURRENT_BLOCK_CUTOFF_MINUTES = 15;`
  - Ventana para el bloque en curso: `start <= nowMs && nowMs < start + CURRENT_BLOCK_CUTOFF_MINUTES * 60_000`.
  - Ejemplo para el bloque de las `12:00`:
    - `12:14:59.999` → `nowMs < 12:15:00.000` → `current = '12:00'` (disponible en "Reservar ahora").
    - `12:15:00.000` → `nowMs >= 12:15:00.000` → `current = null` (desaparece "Reservar ahora" y en la grilla figura `state: 'past'`).
- **Backend (`functions/src/booking/rules.ts`):**
  - `export const CURRENT_BLOCK_CUTOFF_MINUTES = 15;`
  - En `validateBooking`:
    ```ts
    const startMs = laPazInstant(request.date, request.startTime).getTime();
    if (!pastBookingsAllowed()) {
      if (startMs + 60 * 60_000 <= now.getTime()) {
        return 'Ese horario ya pasó.';
      }
      if (startMs + CURRENT_BLOCK_CUTOFF_MINUTES * 60_000 <= now.getTime()) {
        return 'El plazo de 15 minutos para reservar esta hora ya pasó.';
      }
    }
    ```
  - Si el bloque ya terminó por completo, responde `'Ese horario ya pasó.'`. Si está dentro de la hora pero ya superó `mm:14:59`, responde `'El plazo de 15 minutos para reservar esta hora ya pasó.'`.

### D2. Hora de Bolivia (UTC−4) en el frontend (`src/lib/boliviaTime.ts`)
- Para cumplir con *"La hora se calcula en hora de Bolivia (UTC−4), no con la del dispositivo"*, se crea `src/lib/boliviaTime.ts` con la misma lógica pura de `functions/src/booking/time.ts` (`OFFSET_MS = -4 * 60 * 60_000`):
  - `laPazDateKey(instant: Date): string` → `"YYYY-MM-DD"` en UTC−4.
  - `laPazInstant(date: string, time?: string): Date` → instante UTC correspondiente a esa fecha y hora en Bolivia.
- `src/services/availabilityService.ts` usa:
  - `laPazDateKey(...)` dentro de `bookingDays(now)` para calcular los 10 días desde la fecha actual de Bolivia.
  - `laPazInstant(date, startTime)` dentro de `dayAvailability` para comparar cada bloque contra `now.getTime()`.
- Con esto, si un cliente abre la app desde un dispositivo con otra zona horaria (por ejemplo UTC o UTC−3), el corte de `12:14:59` / `12:15:00` en Bolivia coincide exactamente con el del servidor.

### D3. Sin impacto en walk-ins ni en `dateAt` visual
- `agendaService.ts` y `functions/src/booking/walkIn.ts` mantienen `start + 60 * 60_000 > now.getTime()` porque un cliente presencial sin reserva sí puede ser registrado como walk-in durante toda la hora.
- `dateAt(date, time)` se mantiene para formatear etiquetas de calendario (`DayPicker`, `AgendaDayPicker`) sin alterar el día mostrado por `Intl.DateTimeFormat`.
