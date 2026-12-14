# Spec Delta

## MODIFIED Requirements

### Requirement: Asignación de roles
The `role` field SHALL only be assigned server-side with the administration script `set-barber` (Admin SDK) and MUST NOT be writable by clients.

#### Scenario: Cliente intenta cambiar su rol
- **WHEN** un cliente intenta escribir el campo `role` de su documento
- **THEN** Firestore MUST rechazar la escritura

#### Scenario: Asignar el rol de barbero
- **WHEN** el responsable ejecuta `set-barber` con el correo de un usuario existente y el identificador de un barbero
- **THEN** el usuario MUST recibir el custom claim `role: 'barber'` y el barbero MUST quedar vinculado a ese usuario (`userId`)
- **AND** al volver a iniciar sesión, el usuario MUST entrar a la agenda del barbero

#### Scenario: Usuario o barbero inexistente
- **WHEN** el correo no corresponde a un usuario o el barbero no existe
- **THEN** el script MUST terminar con un error claro sin modificar nada
