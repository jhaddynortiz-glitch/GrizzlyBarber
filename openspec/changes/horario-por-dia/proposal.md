# Proposal: horario-por-dia

> Tarjeta de Trello: [`[barbero] horario-por-dia`](https://trello.com/c/KtquUITV) · Fuente: "Especificaciones Web - Grizzly Barber: Configuración, Horarios, Cupones y Pagos" (2026-11-30)

## Why

Hoy cada barbero tiene un único horario (`hours`) para todos los días que trabaja, y el domingo está cerrado para todos. El horario real de la barbería cambia según el día: Luis atiende de 10 a 14 los lunes y de 10 a 20 los martes, y Marco atiende el domingo de 14 a 19.

## What Changes

- **Horario semanal por barbero:** `schedule` con el horario de cada día de la semana (`0` = domingo … `6` = sábado).
  - Un día sin horario es de descanso.
  - Las horas siguen siendo en punto y `end` es exclusivo: 10–14 da bloques de 10:00 a 13:00.
- **El domingo deja de estar cerrado para todos:** depende del horario de cada barbero.
- **Lo define el responsable** en `seed-data.json`, como hasta ahora. El barbero no lo edita desde la app.
- **Horarios del documento:**

  | Día | Luis | Marco |
  |---|---|---|
  | Lunes | 10–14 | 15–20 |
  | Martes | 10–20 | Descansa |
  | Miércoles | Descansa | 10–20 |
  | Jueves | 10–17 | 10–20 |
  | Viernes | 10–17 | 10–20 |
  | Sábado | 10–20 | 10–20 |
  | Domingo | Descansa | 14–19 |

- **Toda la app usa el horario del día:**
  - Paso 3 (días y horas), agenda, walk-in y "Disponibilidad de horas" de Mi Perfil.
  - Hoja "Bloquear hora": se pueden elegir los días que trabaja, domingo incluido; las horas que ofrece son las de los días elegidos.
  - Functions: `createBooking`, `registerWalkIn` y `setBlockRule`.
- **Tarjetas de barbero** (Inicio y paso 2): muestran el horario de hoy, **"Hoy 10:00 – 14:00 · Sillón 2"**, o **"Hoy descansa · Sillón 2"**.
- **Compatibilidad:** un barbero sin `schedule` sigue usando `hours` (o su turno) y `workDays`, con el domingo cerrado como hasta ahora.
- **Validación del seed:** cada día de `schedule` es `null` o `{ start, end }` enteros con 6 ≤ `start` < `end` ≤ 23, y al menos un día con horario.

**Fuera de alcance:**
- Que el barbero edite su horario desde la app.
- Varios tramos en un mismo día (por ejemplo 10–13 y 15–20).
- Excepciones por fecha (feriados): ya existe `blockedDates`.
- Ver el horario semanal completo en una pantalla.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Horario por día de la semana", que reemplaza el horario único de horario-por-barbero.

## Impact

- **Functions:** nuevo `hoursOn(barber, weekday)` en `rules.ts`; `validateBooking`, `walkIn.ts` y `blockRules.ts`.
- **Frontend:**
  - `hoursOn` y `blockStarts(barber, weekday)` en `availabilityService`.
  - `dayAvailability`, `agendaDay`, `profileDay` y `BlockRulesSheet`.
  - `scheduleLabel(barber, now)` en `BarbersCarousel` y `BarberOption`.
  - Tipos.
- **Datos:** `seed-data.json` (Marco y Luis pasan a `schedule`) y la validación del seed.
- **Deploy:** `npm run seed`, `deploy:backend` y `deploy:hosting` (y luego los de prod).
