# Design: horario-por-dia

## D1 — Modelo

```ts
type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;            // Date.getDay(): 0 = domingo
type WeeklySchedule = Partial<Record<`${Weekday}`, WorkHours | null>>;
Barber.schedule?: WeeklySchedule | null;
```

En Firestore es un mapa con claves `"0"` … `"6"`. Un día ausente o `null` es descanso.

`hoursOn(barber, weekday): WorkHours | null` es la única fuente del horario de un día:
- Con `schedule`: `schedule[weekday] ?? null`.
- Sin `schedule` (datos anteriores): `null` el domingo o si el día no está en `workDays`; si no, `workHours(barber)` (`hours` o el turno).

`workingWeekdays(barber)` devuelve los días con horario. `blockStarts(barber, weekday)` devuelve las horas de inicio de ese día (vacío si descansa). Se mantiene `blockStarts(shift)` para los tests viejos.

El seed escribe con `merge`, así que `hours` y `workDays` pueden quedar en el documento: se ignoran cuando existe `schedule`.

## D2 — Dónde se usa

- **Día laborable:** `hoursOn(...) !== null` y la fecha no está en `blockedDates`. Desaparecen los `weekday === 0` fijos.
- **Bloques:** `blockStarts(barber, weekday)` en `dayAvailability` (paso 3), `agendaDay`, `profileDay`, `validateBooking` y `walkIn`.
- **Hoja "Bloquear hora":**
  - Los botones de día se habilitan con `workingWeekdays(barber)`, domingo incluido.
  - Las horas que se muestran son la unión de los bloques de los días elegidos (o de todos sus días si no hay ninguno elegido).
  - Una regla que incluye una hora fuera del horario de algún día elegido no hace nada ese día; ya era así con las fechas.
- **`setBlockRule`:** acepta días 0–6. Cada día debe tener horario ("Elegiste un día que no trabajas.") y cada hora debe estar en el horario de al menos uno de los días elegidos ("Esa hora no es de tu horario.").

## D3 — Etiqueta de las tarjetas

`scheduleLabel(barber, now)` usa el día de hoy en hora local:
- Con horario: "Hoy 10:00 – 14:00".
- Sin horario: "Hoy descansa".

Lo usan `BarbersCarousel` (Inicio) y `BarberOption` (paso 2), seguido de "· Sillón N".

## D4 — Seed

- `schedule` es opcional. Si está, `hours`, `shift` y `workDays` son opcionales.
- Claves válidas "0" … "6"; valor `null` o `{ start, end }` con 6 ≤ `start` < `end` ≤ 23, ambos enteros.
- Debe haber al menos un día con horario.
- Marco y Luis quedan con la tabla de la propuesta; se quitan sus `hours` y `workDays` del JSON.
