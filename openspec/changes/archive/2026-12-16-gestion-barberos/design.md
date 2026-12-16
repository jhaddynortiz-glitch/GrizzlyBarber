## Context

`barbers/{id}` guarda nombre, sillón, rating, oferta, horario, `pausedUntil` y `userId` (cuenta vinculada); el correo vive en Firebase Auth. Las citas reservan bloques en `slots/{barberId_fecha_HHMM}`. La Caja del barbero (`CashPage`) ya resuelve periodo, calendario y totales leyendo las citas del barbero; el admin puede leer citas (rol-y-acceso-admin). Figma: `37-6547`, `37-6887`, `38-7019`.

## Goals / Non-Goals

**Goals:** lista y detalle con datos reales, quitar el rol sin citas huérfanas ni dobles reservas, todo auditado.

**Non-Goals:** agregar barbero, agenda y servicios del detalle, notificaciones.

## Decisions

### D1. `getAdminBarbers()`
- `requireAdmin`. Lee `barbers`, las citas completadas del mes actual (hora de Bolivia) y el correo de cada `userId` con `auth.getUsers` (un solo llamado).
- Devuelve `{ id, name, chairNumber, email, status, rating, ratingCount, monthCuts, monthIncome }` ordenado por sillón. `status`: `inactive` si `active === false`; `paused` si `pausedUntil` es futuro; si no, `active`.
- El detalle usa la misma función y busca el id (una lectura chica; evita otra función).

### D2. Métricas del detalle
- Se extrae de `CashPage` un `BarberCashView({ barberId })` con todo lo de la caja; `CashPage` lo usa con el barbero de la sesión y el detalle con el `:id`. Lee las citas en el navegador como hoy (`watchBarberCash`); el admin tiene permiso de lectura. Es la misma vista del barbero, no un resumen del negocio (AD3 aplica al Resumen).

### D3. Plan de reasignación (`planReassignment`, puro)
- Citas a mover: del barbero, `date >= hoy`, estados `payment_review | confirmed` y que no hayan empezado (`laPazInstant(date, startTime) > ahora`). Las `awaiting_payment` también, para no dejar retenciones huérfanas.
- Candidato válido para una cita: otro barbero `active`, `offerings[serviceId].active`, sin el día en `blockedDates`, y para **cada** bloque de la cita (`slotTimes`): dentro de `hoursOnDate`, sin `ruleForDate` y con el slot libre (no existe, o es una retención vencida).
- Se recorren las citas por fecha y hora; entre candidatos gana mayor `rating`, luego nombre. Los bloques ya asignados en el plan se marcan ocupados para no repetirlos.
- Resultado: `{ moves: [{ appointmentId, toBarberId, toBarberName }], conflicts: [{ appointmentId, date, startTime, clientName, serviceName }] }`.

### D4. `removeBarber({ barberId })` en una transacción
1. Lee el barbero, sus citas futuras, los demás barberos y los slots de los bloques candidatos (todo dentro de la transacción).
2. Calcula el plan. Si hay `conflicts`, lanza `failed-precondition` con la lista en `details` y no escribe nada.
3. Por cada movimiento: crea los slots del nuevo barbero (mismo `status`, `heldUntil` y `appointmentId`), borra los del barbero original y actualiza la cita (`barberId`, `barberName`, `reassignedFrom`, `updatedAt`).
4. Actualiza el barbero: `active: false`, `userId: null`, `removedAt`.
5. Escribe en `adminLog` (`logAdminAction` con `tx`) una entrada `barber.remove` y una `appointment.reassign` por cita.
- Después del commit: `setCustomUserClaims` sin `role`/`barberId` (conserva `admin`), igual que `barberClaims` del script. Si falla, se registra el error; el barbero ya está inactivo y el admin puede repetir (la función es idempotente: sin citas y ya inactivo solo quita el claim).
- `previewRemoveBarber` corre el mismo plan sin transacción y devuelve `{ total, moves, conflicts }`.
- Una reserva en curso para ese barbero falla al validar `barber.active` dentro de su propia transacción: no quedan citas huérfanas.

### D5. Frontend
- `AdminBarbersPage`: `FilterPills` (Todos, Activos, Inactivos), tarjetas con `Badge` de estado (Activo `success`, En pausa `primary`, Inactivo `error`). "+ Agregar" lleva a la tarjeta `[admin] agregar-barbero` como `ComingSoon` en una hoja.
- `RemoveBarberSheet` (`BottomSheet`): pide `previewRemoveBarber` al abrir; muestra el aviso (rojo si hay conflictos, neutro con "N citas se reasignarán" si no), "¿Qué pasará al confirmar?", "Sí, quitar rol de barbero" (`error`) y "Cancelar". Al terminar, refresca la lista.
- `AdminBarberDetailPage` con `SegmentedTabs` (Métricas, Agenda, Servicios).
- El eyebrow del header sigue el marco común ("Super Admin · Barberos").

## Risks / Trade-offs

- Transacción con muchas lecturas si el barbero tiene muchas citas futuras → con la ventana de reserva de 10 días son pocas decenas; dentro del límite de Firestore.
- El cliente no recibe un aviso activo del cambio → lo ve en Mis Citas; las notificaciones quedan fuera de alcance.
- El nuevo barbero podría cobrar otro precio por el servicio → la cita conserva el precio congelado (regla de §8).
