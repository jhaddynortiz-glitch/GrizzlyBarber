## 1. Backend

- [x] 1.1 Regla pura `cancellationOutcome` y `CANCEL_REASONS` + tests (D1)
- [x] 1.2 `cancelAppointment` con transacción (cita, pago, slot) y errores en español (D2)

## 2. Frontend

- [x] 2.1 Tipos (`refund_pending`, `cancellation`) y `bookingService.cancelAppointment` + test de errores (D5)
- [x] 2.2 Regla de política en el frontend con los mismos casos de prueba (D1)
- [x] 2.3 `CancelAppointmentSheet` (resumen, política, motivos, confirmar/volver, error) (D3)
- [x] 2.4 Habilitar "Cancelar cita" en la tarjeta y aviso tras cancelar en Mis Citas (D4)
- [x] 2.5 Tests (política >2 h / ≤2 h, motivo obligatorio, envío, error, aviso)

## 3. Verificación

- [x] 3.1 `npm run check` en verde
- [x] 3.2 El responsable ejecuta `npm run deploy:backend`; cancelar una cita con pago simulado (más de 2 h) y revisar el horario liberado en el paso 3 — ✅ desplegado y aprobado por el responsable
