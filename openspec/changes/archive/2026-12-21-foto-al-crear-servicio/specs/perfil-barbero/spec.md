# Delta Specification: `perfil-barbero` (`foto-al-crear-servicio`)

## ADDED Requirements

### Requirement: Foto opcional al crear un servicio desde el perfil del barbero
When creating a new service from `/barbero/perfil` (`OfferingSheet`), the barber SHALL be able to optionally attach an image (< 5 MB) that is uploaded to Firebase Storage and saved as `imageUrl` on the created service; if no image is selected, the service MUST be created without `imageUrl` and display the default scissors icon.

#### Scenario: Crear servicio nuevo con foto
- **WHEN** el barbero abre "Agregar servicio", elige una imagen válida (< 5 MB) y guarda el servicio
- **THEN** la app MUST subir la imagen a `/services/{draftKey}/{fileName}` en Storage y enviar su `imageUrl` a `createService`
- **AND** el servicio creado MUST mostrarse con esa foto en la carta de servicios

#### Scenario: Crear servicio nuevo sin foto
- **WHEN** el barbero crea un servicio sin seleccionar imagen
- **THEN** el servicio MUST crearse sin `imageUrl` y mostrarse con el ícono de tijeras por defecto
