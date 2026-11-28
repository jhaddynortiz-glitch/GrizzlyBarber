# Tasks: crear-cuenta

## 1. Tipos, servicios y reglas (Firestore)

- [x] 1.1 Actualizar `UserProfile` en `src/types/index.ts` según D1 y crear `src/services/userProfileService.ts` (`getProfile`, `createProfile`) con tests simulando Firestore; verificar con `npm test`
- [x] 1.2 Agregar `registerWithEmail` y los mensajes de registro a `authService` (D6–D7) con tests; verificar con `npm test`
- [x] 1.3 Actualizar el bloque `users` de `firestore.rules` (D2) y agregar el script `deploy:rules`; verificar la sintaxis con `firebase deploy --only firestore:rules --dry-run` — reglas publicadas por el responsable (2026-11-22)

## 2. Sesión (Store)

- [x] 2.1 Agregar `holdRedirect` al store de sesión y respetarlo en `resolveRedirect` (D3); tests; verificar con `npm test`

## 3. Pantalla

- [x] 3.1 Implementar `RegisterPage` según el Figma con el flujo de correo (D4), validaciones (D6) y estados de carga/error; tests; verificar con `npm test`
- [x] 3.2 Agregar el registro con Google y el modo "Completa tu perfil" (D5); tests; verificar con `npm test`

## 4. Verificación

- [x] 4.1 Publicar las reglas con `npm run deploy:rules` (lo ejecuta el responsable) y comprobar en el navegador: registro con correo crea el usuario y el documento `users/{uid}` sin `role`, y vuelve a la ruta pedida — reglas publicadas; registro verificado por el responsable y lectura sin sesión rechazada (403)
- [x] 4.2 `npm run check` pasa y la pantalla coincide con el Figma en viewport móvil

## Workflow follow-up

- Mover la tarjeta a "🧪 QA" al terminar.
