# Proposal: ajustes-figma-v2

> Tarjeta de Trello: [`[ui] ajustes-figma-v2`](https://trello.com/c/uldl1twM) · Épica: Diseño · Figma: paso 3 (269:5816), horario `Button` (269:6903), día `Container` (269:6648)

## Why

Entre el 22 y el 25 de noviembre el diseño cambió en Figma. Comparando las versiones del archivo (21-nov → 25-nov), los cambios que afectan pantallas ya construidas se concentran en el **paso 3 de la reserva**, que además se había hecho sin ver su frame. El resto de pantallas solo cambió la barra inferior (ya coincide con la app) o anchos menores.

Los cambios nuevos de mayor tamaño van en tarjetas aparte: **[barbero] caja-y-cuentas** (pantalla "Caja y cuentas" y pestaña "Caja" de la barra del barbero) y **[barbero] bloquear-horas-recurrentes** (hoja "Bloquear hora").

## What Changes

Paso 3 ("Selecciona día y hora") según Figma, **manteniendo las horas en 24 h** (decisión del responsable):

- **Encabezados:** "Elige el Día" y "Elige la Hora" (Space Grotesk 700, 24 px) en lugar de las etiquetas "Día" y "Horario".
- **Tarjeta de día** (105×125, radio 12):
  - Nombre del día completo en mayúsculas ("LUNES"), número grande (36 px) y chip **"N cupos"** (fondo `#333`, texto dorado).
  - Seleccionada: **borde dorado** sobre fondo oscuro (hoy se rellena de dorado).
  - El día de hoy lleva la etiqueta **"HOY"** (pastilla dorada sobre el borde superior).
  - Sin cupos: atenuada y deshabilitada, chip "Sin cupos".
- **Bloque horario** (60 px de alto, radio 8, dos líneas):
  - Hora (16 px, 600) y debajo **"DISPONIBLE"** u **"OCUPADO"** (12 px, 300, mayúsculas).
  - Seleccionado: relleno dorado con texto oscuro.
  - Ocupado: texto gris tachado, sin borde, deshabilitado.
  - El bloque libre más cercano de hoy lleva la etiqueta **"AHORA"** (pastilla dorada); si no está seleccionado, borde y texto dorados.

**Sin cambios de lógica:** días, cupos, selección por defecto (hoy + bloque más cercano) y retención siguen igual.

**Fuera de alcance:** formato AM/PM, la barra del barbero con "Caja", la hoja "Bloquear hora".

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `reservas`: presentación del paso 3 (etiquetas HOY/AHORA y estado de cada bloque).

## Impact

- `src/components/booking/DayPicker.tsx`, `TimeSlotGrid.tsx` y sus tests.
- `src/pages/booking/ScheduleStepPage.tsx` (encabezados y bloque "AHORA").
- `docs/componentes.md` (`DayPicker`, `TimeSlotGrid`).
- Sin cambios en Firestore, reglas ni Functions.
