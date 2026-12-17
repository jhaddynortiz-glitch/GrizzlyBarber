## ADDED Requirements

### Requirement: Alta de barbero desde el panel de administración
The admin panel under `/admin/barberos` SHALL allow an admin to look up an existing account by email, assign an available chair, grant `role: 'barber'` and `barberId` (preserving `admin: true`), create `barbers/{id}` via Zod-validated Functions, and log to `adminLog`, keeping unconfigured barbers hidden from booking.

#### Scenario: Buscar cuenta por correo y verificar estado
- **WHEN** el admin abre "+ Agregar" en `/admin/barberos`, ingresa un correo y pulsa "Buscar"
- **THEN** la Cloud Function `lookupUserByEmail` MUST validar el correo con Zod y mostrar la cuenta encontrada (iniciales, nombre, celular si existe, rol actual y marca "Existe")
- **AND** si no existe cuenta con ese correo o la cuenta ya tiene rol de barbero, el sistema MUST mostrar un error claro sin permitir asignar

#### Scenario: Asignar rol de barbero con preservación de acceso admin
- **WHEN** el admin elige un n.º de sillón disponible para la cuenta encontrada (cliente o cliente con acceso `admin: true`) y pulsa "Asignar rol de barbero"
- **THEN** la Cloud Function `assignBarber` MUST crear `barbers/{id}` con su nombre, `userId`, sillón asignado, `active: true`, sin jornada ni servicios activos, asignar los claims `role: 'barber'` + `barberId` conservando `admin: true` si existía, y registrar `assign-barber` en `adminLog`

#### Scenario: Rechazo por sillón ocupado o acceso sin permiso
- **WHEN** se intenta asignar un sillón ocupado por otro barbero activo o un usuario sin el claim `admin: true` llama a `lookupUserByEmail` o `assignBarber`
- **THEN** la Cloud Function MUST rechazar la solicitud sin modificar Firebase Auth, `barbers` ni `adminLog`

#### Scenario: Barbero nuevo oculto en Inicio y reserva hasta configurarse
- **WHEN** un barbero recién creado aún no tiene jornada configurada o no tiene al menos un servicio activo en `offerings`
- **THEN** NO SHALL mostrarse en el carrusel del Inicio ni en los pasos 1 y 2 de reserva, pero SÍ MUST aparecer en `/admin/barberos` y poder entrar a `/barbero/perfil` para configurarse
