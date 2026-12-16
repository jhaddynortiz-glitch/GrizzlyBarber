# Proposal: celular-internacional

Tarjeta Trello: **[perfil] celular-internacional** (https://trello.com/c/B441yq4p).

## Why

Hoy el celular solo acepta Bolivia con 8 dígitos que empiezan con 6 o 7 (`BOLIVIA_MOBILE = /^[67][0-9]{7}$/`, la regla de Firestore `^[+]591[67][0-9]{7}$` y `walkIn.ts`). Se rechazan los números nuevos de Bolivia que empiezan con 5 y los de clientes extranjeros. El responsable decidió el 2026-12-15 aceptar **+591 por defecto y celulares de otros países**; para otros países vale **cualquier número válido** de ese país.

## What Changes

- Regla única del celular (cliente y servidor):
  - **Bolivia (+591):** 8 dígitos que empiezan con **5, 6 o 7**.
  - **Otro país:** número válido para ese país según `libphonenumber-js` (metadatos completos).
  - Se guarda en **E.164** (`+<código><número>`). Los `+591…` ya guardados no cambian.
- `PhoneField` gana un **selector de país con búsqueda** (Bolivia +591 por defecto) en una hoja inferior; los nombres de país en español.
- Se aplica en registro, completar perfil (Google), "Mis datos" (`EditContactSheet`) y walk-in del barbero (`WalkInSheet` → `registerWalkIn` → `functions/src/booking/walkIn.ts`).
- Al editar un número guardado, el selector arranca en su país y el campo con el número nacional.
- El celular se muestra con formato internacional legible (`+591 71234567`) en el perfil y en la ficha del cliente.
- Reglas de Firestore: `phone` en E.164 genérico (`^[+][1-9][0-9]{6,14}$`) y, si es `+591`, 8 dígitos que empiezan con 5, 6 o 7.
- `docs/producto.md`: §1, §4.1 (Crear cuenta), §8 (`users.phone`) y decisión en el registro.

## Capabilities

### New Capabilities

_Ninguna._

### Modified Capabilities

- `perfil-cliente`: nuevo requisito "Celular con código de país"; "Datos del perfil" valida con esa regla.
- `auth`: "Registro con email y contraseña" (celular con código de país).
- `agenda-barbero`: "Registro de walk-in" (mismo celular, validado en el servidor).

## Impact

- Frontend: `src/lib/phone.ts` (nuevo), `PhoneField` + selector de país, `RegisterPage`, `registerDraft`, `CompleteProfileCard`, `EditContactSheet`, `WalkInSheet`, `userProfileService`, `agendaService`, `ProfilePage`, `ClientFileSheet`, `src/types`.
- Functions: `functions/src/lib/phone.ts` (nuevo, misma regla), `walkIn.ts`; dependencia `libphonenumber-js` en ambos paquetes.
- `firestore.rules`. Despliegue: reglas, Functions y hosting.

## Fuera de alcance

- Validar el número por SMS.
- Iniciar sesión con celular (sigue siendo dato de contacto).
- Migrar o reformatear los números ya guardados.
