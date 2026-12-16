## Context

AD6 pide medir el embudo de la web y las vistas por servicio con contadores propios, sin datos personales. `docs/producto.md` §8 ya prevé la colección `metrics_daily` (solo servidor). El Resumen ya tiene periodo, calendario y la función `getAdminSummary` (resumen-caja). Figma: `12-5832`.

## Goals / Non-Goals

**Goals:** contadores confiables (una vez por sesión y día), cálculo en el servidor y la pestaña Conversión completa.

**Non-Goals:** analítica de terceros (Google Analytics), fuente de tráfico, perfiles de usuario, histórico anterior al deploy.

## Decisions

### D1. Modelo de datos
`metrics_daily/{YYYY-MM-DD}` (hora de Bolivia):
```
{ homeVisits, serviceChosen, barberChosen, slotChosen, confirmed: number,
  serviceViews: { [serviceId]: number }, servicesBooked: { [serviceId]: number },
  updatedAt }
```
Deduplicación: `metrics_daily/{día}/sessions/{sessionId}` con `{ events: string[], views: string[] }`. No guarda uid, IP ni dispositivo.
- Alternativa descartada: Google Analytics. Suma un tercero, banners de cookies y no da los datos en Firestore para el panel.

### D2. `trackFunnelEvent({ sessionId, event, serviceId? })`
- Sin `requireClient`: funciona con y sin sesión. Zod valida `sessionId` (UUID), `event ∈ home_visit | service_view | service_chosen | barber_chosen | slot_chosen` y `serviceId` (slug, obligatorio en `service_view`).
- En una transacción: lee la sesión del día; si el evento (o la vista de ese servicio) ya está, no suma; si no, lo agrega y hace `FieldValue.increment(1)` en el contador. Límite de 20 vistas de servicio por sesión y día.
- Devuelve `{ counted: boolean }`.
- La web genera `sessionId` con `crypto.randomUUID()` y lo guarda en `sessionStorage` (una pestaña = una sesión). `funnelService.track()` no espera la respuesta y traga errores (`console.warn`).
- Límite real: alguien podría crear sesiones nuevas sin fin. Aceptable para métricas internas; si pasa, se agrega App Check o un límite por IP.

### D3. Dónde se informa cada paso
| Evento | Dónde |
|---|---|
| `home_visit` | `HomePage` al montar |
| `service_view` | toque en un servicio de `ServicesMenu` y elección en el paso 1 |
| `service_chosen` | "Continuar" del paso 1 |
| `barber_chosen` | "Continuar" del paso 2 |
| `slot_chosen` | "Continuar" del paso 3 (también "Reservar la hora en curso") |

### D4. Confirmadas en el servidor
Trigger `countConfirmedBooking` (`onDocumentWritten('appointments/{id}')`): si el estado pasa a `confirmed` desde otro estado (o se crea ya `confirmed`) y `source !== 'walk_in'`, suma `confirmed` y `servicesBooked.{serviceId}` en el día de la confirmación. Para no contar dos veces si el trigger se reintenta, marca la cita con `metrics.confirmedCounted = true` dentro de la misma transacción y no suma si ya estaba.

### D5. `getAdminConversion({ mode, anchor, month })`
- `requireAdmin`; reutiliza `parseSummaryInput` y `periodRanges` de `admin/summary.ts`.
- Lee los `metrics_daily` del periodo (por id de documento entre fechas) y las `appointments` por `date`, más `services` para los nombres.
- **Embudo:** suma de contadores del periodo. % de cada paso sobre el anterior; caída = anterior − actual. "De cada 100" = `round(confirmed / homeVisits × 100)`; % de reserva con un decimal.
- **Pagos QR:** citas del periodo con `source !== 'walk_in'` y `depositAmount > 0`. Confirmados = estados `confirmed | completed | no_show`, o `cancelled` sin `released`; sin pagar = `cancelled` con `released`; expirados = `expired`. Las que siguen en `awaiting_payment | payment_review` no cuentan todavía.
- **Servicios:** ids con vistas o reservas, orden por vistas desc., máximo 6.
- **Cancelaciones:** `cancelled` sin `released`, agrupadas por `cancellation.reason` (orden por cantidad); `by` → cliente / barbero (sin `by` = cliente). % sobre citas del periodo sin liberadas ni vencidas.

### D6. Frontend
- `AdminSummaryPage`: con `tab=conversion` pide además `getAdminConversion` con la misma clave de periodo; los puntos del calendario siguen viniendo de Caja.
- Componentes en `src/components/admin/summary/`: `ConversionCard`, `FunnelChart` (bloques centrados que se angostan), `QrPaymentResult`, `ServiceViews`, `CancellationReasons` (donut en SVG).
- Colores: tokens `primary`, `success`, `error`, `on-surface-variant`, `outline`.
- "Crear cupón gancho" es un `Link` a `/admin/negocio?tab=cupones`.

## Risks / Trade-offs

- Sin histórico: el embudo arranca vacío desde el deploy → estado vacío explícito.
- Documentos de sesión crecen con el tráfico → pocos bytes cada uno; una política TTL de Firestore puede limpiarlos más adelante.
- Bots que cargan la página suman visitas → aceptado; se ven como "solo miran".
