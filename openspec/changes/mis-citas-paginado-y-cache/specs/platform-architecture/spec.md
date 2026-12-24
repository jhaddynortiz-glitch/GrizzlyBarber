## ADDED Requirements

### Requirement: Caché persistente de Firestore en el dispositivo
The web app SHALL use Firestore's persistent local cache, shared between tabs, so data already read is not downloaded again on the next visit. When the user signs out, the app SHALL delete that cache from the device and reload.

#### Scenario: Nueva visita
- **WHEN** el usuario vuelve a abrir la app en el mismo dispositivo
- **THEN** Firestore MUST poder usar los datos ya guardados en el dispositivo

#### Scenario: Cerrar sesión
- **WHEN** el usuario cierra sesión
- **THEN** la app MUST borrar del dispositivo el caché de Firestore y recargarse
- **AND** el siguiente usuario del dispositivo MUST NOT ver datos del anterior

#### Scenario: Navegador sin almacenamiento
- **WHEN** el navegador no permite guardar el caché (por ejemplo, modo privado)
- **THEN** la app MUST seguir funcionando con el caché en memoria
