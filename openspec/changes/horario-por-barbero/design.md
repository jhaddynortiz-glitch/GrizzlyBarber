# Design: horario-por-barbero

## D1 — Modelo

```ts
interface WorkHours { start: number; end: number } // 9 → "09:00"; end exclusivo
Barber.hours?: WorkHours   // si falta: SHIFT_HOURS[shift]
```

`workHours(barber)` devuelve `hours ?? SHIFT_HOURS[shift]`. `blockStarts(barber | shift)` devuelve `["09:00", …]` desde `start` hasta `end − 1`. Se mantiene la firma con `Shift` para los tests y los datos viejos.

## D2 — Dónde se usa

Todos los `blockStarts(barber.shift)` pasan a `blockStarts(barber)` (frontend y Functions). Los `Pick<Barber, 'shift' | …>` agregan `'hours'`.

## D3 — Etiqueta

`scheduleLabel(barber)`:
- Con `hours`, "9:00 – 19:00".
- Sin `hours`, "Turno mañana" o "Turno tarde".

Se usa en `BarbersCarousel` y `BarberOption`.

## D4 — Seed

`hours` es opcional. Si está, `shift` es opcional. Se valida 6 ≤ `start` < `end` ≤ 23, ambos enteros.
