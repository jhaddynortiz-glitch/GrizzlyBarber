# Design: ajustes-figma-v2

## Fuente

Comparación de versiones del archivo Figma `2zNbwG3mqxkur2bwkZwHyx` (21-nov vs 25-nov). Pantallas cuyo único cambio es la barra inferior (inicio, pasos 1–2, pago, confirmado, Mis Citas, agenda) no requieren ajustes: la barra cliente ya usa dorado para la pestaña activa con punto.

## D1 — Tarjeta de día (`DayPicker`)

| Estado | Fondo | Borde | Texto |
|---|---|---|---|
| Normal | `surface-low` (#1C1B1B) | `#2A2A2A` | día `on-surface-variant`, número `on-surface` |
| Seleccionada | igual | dorado (`primary`) | igual |
| Sin cupos | igual, opacidad 40 % | `#2A2A2A` | "Sin cupos" |

- Día: `Intl` `weekday: 'long'`, mayúsculas, 13 px 700. Número 36 px 700. Chip `N cupos` 13 px 600 dorado sobre `#333`, radio 4.
- "HOY": pastilla dorada (`rounded-full`, 8 px 700, texto `#2A2A2A`) centrada sobre el borde superior; solo en `days[0]`.
- El `aria-label` agrega "hoy" al día actual.

## D2 — Bloque horario (`TimeSlotGrid`)

- Alto 60 px, radio 8, grilla de 3 columnas. Hora 16 px 600; estado 12 px 300 mayúsculas con `tracking` 0.06em.
- Libre: borde `#2A2A2A`. Seleccionado: fondo `primary`, texto `on-primary`. Ocupado: sin borde, texto `#505050` tachado, `disabled`.
- Nueva prop opcional `highlighted?: string | null` (bloque "AHORA"): pastilla "AHORA" sobre el borde superior; si no está seleccionado, borde y texto dorados.
- El estado visible ("DISPONIBLE"/"OCUPADO") reemplaza al texto `sr-only` "(ocupado)".

## D3 — Página

- `ScheduleStepPage` calcula `highlighted` = primer bloque libre de hoy, solo cuando el día visible es hoy (misma regla que la selección por defecto).
- Encabezados `h2` "Elige el Día" / "Elige la Hora" (24 px 700, `on-surface`).
