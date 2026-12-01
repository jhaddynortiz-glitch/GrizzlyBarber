# Design: dia-extra-barbero

## D1 — Modelo

```ts
Barber.extraDays?: Record<string /* "YYYY-MM-DD" */, WorkHours>;
hoursOnDate(barber, date) = extraDays[date] ?? hoursOn(barber, weekdayOf(date));
blockStartsOn(barber, date)  // bloques de esa fecha
```

Todo lo que trabaja con una fecha (paso 3, agenda, Mi Perfil, `validateBooking`, `walkIn`, etiqueta de las tarjetas) usa `hoursOnDate`. Los bloqueos recurrentes siguen por día de la semana y también aplican al día extra.

## D2 — Function `setExtraDay({ date, hours | null })`

- Solo el barbero (`requireBarber`), sobre su propio documento, en una transacción.
- `hours`: enteros, 6 ≤ `start` < `end` ≤ 23. `null` desactiva.
- Para habilitar, la fecha debe estar entre hoy y 4 días después (La Paz) y ser un día de descanso según su horario semanal ("Ese día ya trabajas según tu horario.").
- Al guardar se descartan las fechas pasadas.
- Al desactivar devuelve cuántas citas confirmadas quedan ese día (no se cancelan).
- Las reglas de Firestore no cambian: el barbero solo escribe `blockedDates` directamente; `extraDays` lo escribe la Function.

## D3 — Mi Perfil

- `profileDay` agrega `restDay` (descansa según el horario semanal) y `extra` (horario del día extra o `null`).
- Día de descanso: `ExtraDayPanel` en lugar de "Inactivo todo el día".
  - Apagado: "Descansas este día. Actívalo para una eventualidad, como un reemplazo."
  - Al encenderlo, formulario con Desde / Hasta y "Cancelar" / "Habilitar día".
  - Encendido: "Atiendes de 10:00 a 18:00 solo este día."; apagarlo con citas confirmadas pide confirmación.
