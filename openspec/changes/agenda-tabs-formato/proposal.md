# Proposal: agenda-tabs-formato

> Tarjeta de Trello: [`[barbero] agenda-tabs-formato`](https://trello.com/c/Bk7lE7LO) · Observación 3 del responsable (2026-11-27) · Figma agenda 577:6736

## Why

En Mi Agenda, la pestaña "Todos" muestra la jornada con la hora a la izquierda. Las pestañas Pendientes, Finalizado y Cancelados, en cambio, muestran solo las tarjetas, con otro formato. Además, "Todos" cuenta las canceladas en su número pero no las muestra.

## What Changes

- **Mismo formato en las 4 pestañas:** una fila por cita con la **hora a la izquierda** (atenuada si ya empezó) y la tarjeta a la derecha, como en "Todos".
- **"Todos" muestra las canceladas y "no se presentó"** en el bloque de su hora, encima del estado del bloque, que puede ser "Libre", con walk-in, u ocupado por otra cita.
  - Si el día no es laborable y la hora solo tiene canceladas, no se muestra "Libre".

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `agenda-barbero`: nuevo requisito "Formato de las pestañas de la agenda".

## Impact

- `agendaService.agendaDay`: cada bloque incluye `cancelled`.
- `BarberAgendaPage`: componente `HourRow` compartido por `Timeline` y `List`.
- Solo frontend; deploy con `deploy:hosting`.
