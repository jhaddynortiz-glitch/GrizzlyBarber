# Design: agenda-barbero

## Context

- `set-barber` asigna `role: 'barber'` y vincula `barbers/{id}.userId`. `readRole` lee el claim `role`.
- Reglas: `appointments` legibles solo por su cliente. Slots y catálogo públicos.
- `useNow`, `SegmentedTabs`, `DayPicker` (cliente), `availabilityService` (bloques por turno, `bookingDays`), formatos (`formatBs`, `balanceOf`, `formatTimeRange`) existen.
- Figma bloqueado por el límite de la API: se pidieron los PNG de los 4 frames al responsable para ajustar estilos.
- Motivación y alcance: ver `proposal.md`.

## Decisions

### D1. Claim `barberId`
`set-barber` → `setCustomUserClaims(uid, { ...claims, role: 'barber', barberId })`; `--remove` borra ambos. La pantalla identifica a su barbero con `barbers.userId == uid` (catálogo público, lo escribe el mismo script), así no hace falta leer el claim en el cliente.
Regla:
```
allow read: if isAuthenticated() && (
  resource.data.clientId == request.auth.uid ||
  (request.auth.token.role == 'barber' && request.auth.token.barberId == resource.data.barberId));
```
La consulta `where('barberId','==',id) && where('date','in', días)` cumple la regla y usa índices simples.
- *Alternativa descartada:* `get(/barbers/...)` en la regla → una lectura extra por documento y no sirve para validar consultas.

### D2. `firstVisit` en `createBooking`
Antes de la transacción: `appointments where clientId == uid and status == 'completed' limit 1` (índice `clientId, status` existente). Se guarda en la cita.

### D3. Datos (`agendaService`)
- `watchBarberAppointments(barberId, days, onChange, onError)`.
- Pura `agendaDay(barber, date, appointments, now)` → `{ blocks: [{ startTime, appointment | null, state: 'free'|'holding'|'booked'|'past' }], counts: { all, pending, finished, cancelled } }`. `awaiting_payment` con plazo vigente = `holding`; vencido = libre; `expired` ignoradas.
- Pura `daySummary` para el selector (citas y libres por día).

### D4. Pantalla
- `BarberDayPicker` (como el del cliente, con "N citas · M libres").
- `SegmentedTabs` con contador en la etiqueta ("Pendientes 3").
- `AgendaAppointmentCard` con variantes `pending | finished | cancelled` y `FreeBlock` / `HoldingBlock`.
- "Finalizar y cobrar" y "Ver ficha" deshabilitados con texto "Disponible pronto" (mismo criterio aprobado en Mis Citas).
- Teléfono como enlace `tel:`.

## Risks / Trade-offs

- **Token desactualizado** tras cambiar claims → el barbero debe cerrar y abrir sesión (se documenta en el README).
- **Citas sin `firstVisit`** (creadas antes) → no muestran el indicador.

## Migration Plan

1. `npm run check`.
2. Responsable: `npm run deploy:backend`; `npm run set-barber -- jhaddynortiz@gmail.com mateo-silva`; cerrar y abrir sesión con esa cuenta.

## Open Questions

Ninguna. Estilos finos pendientes de los PNG del Figma.
