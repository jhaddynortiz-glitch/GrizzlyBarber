# Design: reservar-dia-y-hora

## Context

- Base de la reserva lista (rutas, `BookingStepLayout`, `useBooking`, `useCatalog`, `OptionCard`).
- Reglas: `appointments` solo legibles por su cliente (y con fallas conocidas). Sin Cloud Functions desplegadas.
- `Barber` tiene `shift` y `workDays` (1 = lunes … 6 = sábado). Domingo libre (§6.3 A1).
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** disponibilidad correcta y en vivo sin exponer datos personales; modelo de `slots` que sirva al paso 4 (retención y no solapamiento) y a los walk-ins.

**Non-Goals:** escribir en `slots` (paso 4 / agenda), pagos, Functions.

## Decisions

### D1. Colección `slots`
```ts
slots/{barberId}_{YYYY-MM-DD}_{HHmm} {   // ej. "mateo-silva_2026-11-24_1500"
  barberId: string
  date: string            // "YYYY-MM-DD"
  startTime: string       // "15:00"
  status: 'held' | 'booked' | 'walk_in'
  heldUntil: Timestamp | null   // solo 'held': fin de la retención de 5 min
  appointmentId: string   // referencia interna (no es dato personal del cliente)
}
```
- **Id determinista** → dos reservas del mismo bloque chocan en el mismo documento; el paso 4 lo crea en una transacción con la cita y las reglas solo permiten crearlo si no existe o si su retención venció (se diseña en `pago-qr`).
- **Retención vencida = libre** se decide al leer (`heldUntil < ahora`), porque no hay Function que limpie a tiempo. Cuando exista, también borrará los vencidos.
- Al cancelar una cita, su slot se borra (tarjeta de cancelación).
- Reglas en esta tarjeta: `allow read: if true; allow write: if false;`.
- *Alternativa descartada:* Cloud Function de disponibilidad → requiere Blaze y despliegue de Functions, y no resuelve el no solapamiento.

### D2. Cálculo puro (`availabilityService.ts`)
```ts
bookingDays(now): string[]                      // hoy + 4, "YYYY-MM-DD" local
blockStarts(shift): string[]                    // morning 09..13, afternoon 14..20
isSlotTaken(slot, now): boolean                 // booked | walk_in | held con heldUntil > now
dayAvailability(barber, date, takenTimes, now): { date, blocks: {startTime, state: 'free'|'taken'}[], freeCount, workable }
```
- No laborable: `getDay()` 0 (domingo) o no está en `workDays`, o la fecha está en `blockedDates` → `workable: false`, sin bloques.
- Hoy: se omiten bloques con inicio `<= now`.
- Todo en hora local del dispositivo (la barbería opera en Bolivia, UTC−4 sin horario de verano).

### D3. Lectura en vivo (`watchTakenSlots`)
`onSnapshot(query(slots, where('barberId','==',id), where('date','in', days)))` → índices simples (igualdad + `in`), sin índice compuesto. Hook `useAvailability(barber)` que se desuscribe al desmontar y recalcula con un reloj de 1 minuto (para que los bloques de hoy desaparezcan al empezar y las retenciones venzan).

### D4. Pantalla
- `DayPicker`: 5 botones `aria-pressed` con día abreviado ("Lun"), número y "{n} libres" / "Sin cupos" (deshabilitado). Scroll horizontal si no entra.
- `TimeSlotGrid`: grilla de 3 columnas de radios nativos; ocupado = `disabled` con estilo atenuado y texto "Ocupado" para lectores. Vacío del día: "No quedan horarios para este día".
- **Selección por defecto (pedido del responsable, 2026-11-22):** hoy y su bloque libre más cercano, guardado en el store. Si hoy no tiene bloques libres, hoy queda visible sin horario. Si el cliente vuelve con una elección guardada dentro de la ventana, se conserva (o se avisa si se perdió).
- Bloque guardado que pasa a ocupado → `clearSlot()` + aviso `role="status"` "El horario que elegiste ya no está disponible. Elige otro."
- Resumen bajo el título: "{servicio} · {barbero}".

### D5. Store
`selectSlot(date, startTime)` y `clearSlot()` en `useBooking`. Cambiar servicio o barbero ya descarta día y hora (pasos 1–2).

### D6. Guardas
Sin `serviceId` (o no disponible) → `/reservar/servicio`; sin `barberId` (o no ofrece el servicio) → `/reservar/barbero`. Con el catálogo cargado, igual que el paso 2.

## Risks / Trade-offs

- **Reloj del dispositivo adelantado/atrasado** → puede mostrar u ocultar un bloque de hoy por error; la validación definitiva la harán las reglas del paso 4 con `request.time`.
- **Retenciones vencidas acumuladas** sin Function → ocupan espacio pero no bloquean; se limpian al reutilizar el bloque o con la Function futura.
- **Lectura pública de `slots`** revela qué horas están ocupadas (no quién). Aceptable: es lo que muestra cualquier agenda pública.

## Migration Plan

1. Implementar y `npm run check`.
2. El responsable ejecuta `npm run deploy:rules` (bloque `slots`).
3. Prueba: sin slots todo aparece libre; un slot de prueba se puede crear desde la consola de Firebase para ver un bloque ocupado.

## Open Questions

Ninguna para esta tarjeta. Quedan abiertas para otras: máximo de citas activas por cliente (A5) y si cada barbero elige su horario (A1).
