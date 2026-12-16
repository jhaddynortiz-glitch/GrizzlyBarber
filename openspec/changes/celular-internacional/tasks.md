# Tasks: celular-internacional

## 1. Regla del celular

- [x] 1.1 `npm install libphonenumber-js` en la raíz y en `functions/`.
- [x] 1.2 `src/lib/phone.ts` (D1) con tests: 5xxxxxxx de Bolivia válido, 6/7 válidos, 4xxxxxxx y 7 dígitos inválidos, número extranjero válido (AR, US, ES), extranjero inválido, `splitPhone('+59171234567')`, `formatPhone`.
- [x] 1.3 `functions/src/lib/phone.ts` con la misma regla y los mismos casos de test.

## 2. Componentes y formularios

- [x] 2.1 `CountryPickerSheet` y `PhoneField` con selector (D2). Tests: Bolivia por defecto, búsqueda por nombre y código, elegir un país.
- [x] 2.2 `RegisterPage` + `registerDraft`, `CompleteProfileCard`, `EditContactSheet`, `WalkInSheet` (D3). Ajustar sus tests (incluido un número extranjero).
- [x] 2.3 `userProfileService` (`createProfile`, `updateContact`) y `agendaService.registerWalkIn` con E.164 (D4); quitar `BOLIVIA_MOBILE` y `toE164Bolivia`.
- [x] 2.4 `ProfilePage` y `ClientFileSheet` con `formatPhone` (D6). Comentarios de `src/types`.

## 3. Servidor y reglas

- [x] 3.1 `walkIn.ts` con la regla de `functions/src/lib/phone.ts` (D4). Tests de `parseWalkIn`: E.164 extranjero, 5xxxxxxx, 8 dígitos sueltos, inválido.
- [x] 3.2 `firestore.rules` (D5).

## 4. Documentación y calidad

- [x] 4.1 `docs/producto.md`: §1, §4.1 Crear cuenta, §8 `users.phone` y fila 2026-12-15 en el registro de decisiones.
- [x] 4.2 `npx @fission-ai/openspec validate celular-internacional` y `npm run check` pasan; revisar que `libphonenumber-js` no entre en el chunk inicial.
- [x] 4.3 Desplegar en pruebas (`prueba-435d6`): reglas, Functions y hosting. Probar registro con +591 5xxxxxxx, con un número extranjero, editar un número guardado y un walk-in. (Desplegado y probado el 2026-12-15.)

## Workflow follow-up

- `/opsx-verify`, `/opsx-archive celular-internacional`, mover la tarjeta.
