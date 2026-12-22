## ADDED Requirements

### Requirement: Términos y privacidad

The app SHALL publish its Terms and Conditions at `/terminos` and its Privacy Policy at `/privacidad`, readable by anyone without signing in, and the registration, login and profile screens MUST link to them.

#### Scenario: Leer los términos al registrarse
- **WHEN** un visitante toca "Términos de Servicio" en el registro
- **THEN** se abren los términos en una pestaña nueva y su formulario se conserva

#### Scenario: Volver sin historial
- **WHEN** la página legal se abrió en una pestaña nueva y se toca "Volver"
- **THEN** la app va al Inicio
