# Design: mis-citas-canceladas

## Context

`mis-citas-proximas` dejó las pestañas con `?tab=`, `watchClientAppointmentsFrom` (desde hoy) y estados de carga por pestaña. `cancelar-cita` guarda `cancellation { reason, hoursBefore, cancelledAt }` y `depositStatus` `refund_pending | forfeited`; `pago-qr` deja `expired` con `depositStatus: 'pending'`. Figma `269-10470` no disponible por el límite de la API; se sigue el estilo de Mis Citas y el `Badge` `cancelled` existente. Motivación y alcance: ver `proposal.md`.

## Decisions

### D1. Lectura
`watchClientAppointments(uid, onChange, onError)`: `appointments where clientId == uid orderBy date desc limit 50` (índice existente). La pestaña Próximas sigue con su consulta "desde hoy"; cada pestaña se suscribe solo cuando está activa (Radix monta el panel activo), para no duplicar lecturas.

### D2. Regla pura `cancelledFrom(list)`
Estados `cancelled | expired | no_show`; orden por `cancellation.cancelledAt` (si existe) o inicio de la cita, descendente.

### D3. Textos (`depositLabel`, `statusLabel`, puros con tests)
| Caso | Etiqueta | Adelanto |
| :-- | :-- | :-- |
| `cancelled` + `refund_pending` | Cancelada | Devolución en proceso · Bs N |
| `cancelled` + `refunded` | Cancelada | Adelanto devuelto · Bs N |
| `cancelled` + `forfeited` | Cancelada | Adelanto perdido · Bs N |
| `expired` (sin pago) | Tiempo agotado | Sin cobro |
| `no_show` | No asistió | Adelanto perdido · Bs N |
Anticipación: "cancelada con N h de anticipación" (o "N min" si es menos de 1 h).

### D4. `CancelledAppointmentCard`
Tarjeta compacta: servicio + `Badge variant="cancelled"` con la etiqueta; barbero; fecha y hora; código si existe; motivo y anticipación; línea del adelanto con ícono (verde para devolución, rojo para pérdida, gris sin cobro).

## Risks / Trade-offs

- Las citas `expired` por abandonar el pago pueden ser varias; se muestran igual (lo pide la spec) con "Sin cobro" para que se entienda que no hubo dinero de por medio.

## Migration Plan

Solo frontend; `npm run check`.

## Open Questions

Ninguna.
