## ADDED Requirements

### Requirement: Cierre de escrituras directas en barbers y slots
Firestore security rules SHALL deny direct client writes to `barbers/{barberId}` (`blockedDates`) and `slots/{slotId}` (`status == 'blocked'`), requiring all availability mutations to go through validated Cloud Functions.

#### Scenario: Rechazar escritura directa en barbers y slots desde el cliente
- **WHEN** un usuario autenticado con rol `barber` intenta actualizar `barbers/{barberId}.blockedDates` o crear/borrar `slots/{slotId}` directamente desde Firestore
- **THEN** `firestore.rules` MUST denegar la operación
