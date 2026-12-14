# Proposal: inicio-proximo-turno

> Tarjeta de Trello: [`[cliente] inicio-proximo-turno`](https://trello.com/c/tCsrTJYD) · Observación 6 del responsable (2026-11-27) · Figma 426:14704

## Why

Hoy un cliente sin turnos ve en Inicio la sección "Tu Próximo Turno Confirmado" con el texto "No tienes turnos próximos." y un botón "Reservar". Eso ocupa espacio y repite el CTA fijo "Agenda tu cita".

## What Changes

- La sección completa, con su título, **solo aparece cuando el cliente tiene un turno confirmado**.
- Sin turno no queda espacio vacío ni texto de reemplazo.
- Mientras carga o si la lectura falla, tampoco se muestra: no aparecen esqueleto ni error, y el resto del Inicio sigue igual.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `citas-cliente`: nuevo requisito "Próximo turno en Inicio solo con turno confirmado".

## Impact

- `NextAppointmentCard` y `HomePage.test`. Solo frontend; deploy con `deploy:hosting`.
