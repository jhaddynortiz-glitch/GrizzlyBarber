# Proposal

## Why

Hoy el botón **"Agregar servicio"** de `/barbero/perfil` se desactiva cuando el barbero ya ofrece todos los servicios del catálogo, y solo permite elegir servicios que ya existen. La decisión del responsable (2026-12-14, `docs/producto.md` §6.2 S4) es que el barbero también pueda **crear un servicio nuevo** desde su perfil para ofrecerlo a sus clientes, sin depender de un script ni del admin.

- **Tarjeta de Trello:** `[barbero] agregar-servicio-habilitado` (https://trello.com/c/srvk1VOO/103-barbero-agregar-servicio-habilitado)
- **Figma:** https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=41-16709

## What Changes

- **Botón "Agregar servicio" siempre activo** en `/barbero/perfil`: ya no se deshabilita cuando el barbero ofrece todo el catálogo.
- **Hoja "Agregar servicio" con dos caminos:** elegir un servicio existente que aún no ofrece, o **"Crear servicio nuevo"** con nombre, descripción corta, precio y duración (45 a 60 min, A4b).
- **Nueva Cloud Function `createService`** (solo barbero, validación en el servidor):
  - Valida nombre, descripción, precio (> 0) y duración (45–60).
  - Rechaza nombres duplicados comparando sin mayúsculas, sin tildes y sin espacios.
  - En una transacción crea `services/{id}` (activo, sugerido = lo que ingresó el barbero) y deja el servicio **activo en la oferta de ese barbero**.
  - Los demás barberos pueden activarlo después desde su propio "Agregar servicio".
- **Reglas de Firestore sin cambios:** `services` sigue sin escritura desde la app; el cliente nunca escribe montos fuera de la validación del servidor.

### Out of Scope

- Foto, categoría, "¿Qué incluye?" y badge TOP del servicio: los gestiona el admin en `[admin] catalogo-base`. El servicio creado por el barbero toma la categoría `hair` por defecto y sin foto (se muestra el ícono de tijeras).
- Editar o eliminar servicios del catálogo base desde el perfil del barbero.
- Alinear la duración mínima de las ofertas ya existentes (hoy el servidor acepta 30–60 en `setOffering`, mientras la spec dice 45–60): se consulta aparte con el responsable.

## Capabilities

### New Capabilities
<!-- Ninguna capacidad nueva -->

### Modified Capabilities
- `perfil-barbero`: "Agregar servicio" siempre disponible y con opción de crear un servicio nuevo.
- `catalogo`: creación de servicios por un barbero a través del servidor, con nombres únicos y sin escritura directa desde la app.

## Impact

- **Backend (`functions/`):** `functions/src/catalog/service.ts` (nuevo) y su test, `functions/src/index.ts`.
- **Frontend (`src/`):** `src/services/barberProfileService.ts`, `src/components/barber-profile/OfferingSheet.tsx`, `src/pages/BarberProfilePage.tsx` y sus tests.
- **Tests de reglas:** `src/app/securityRules.test.ts` (nadie escribe `services` desde la app).
- **Firestore / Índices:** Sin índices nuevos. Requiere desplegar Functions y Hosting en `dev`.
