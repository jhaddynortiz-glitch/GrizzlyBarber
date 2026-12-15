## ADDED Requirements

### Requirement: Preservación del borrador de registro al consultar documentos legales
The registration screen (`/registro`) SHALL preserve the user's in-progress form values in memory when navigating to `/terminos` or `/privacidad` and returning, and MUST clear the draft once registration completes.

#### Scenario: Volver a Crear Cuenta sin perder los datos escritos
- **WHEN** un visitante en `/registro` escribe su nombre, celular, correo o contraseña, abre "Términos de Servicio" o "Política de Privacidad" y vuelve mediante "Volver" o "Entendido, volver"
- **THEN** el formulario de `/registro` MUST conservar los valores que el visitante había ingresado previamente

#### Scenario: Limpieza del borrador al completar el registro
- **WHEN** el visitante completa el registro exitosamente (por correo o completando perfil tras Google)
- **THEN** el sistema MUST limpiar el borrador en memoria del formulario de registro
