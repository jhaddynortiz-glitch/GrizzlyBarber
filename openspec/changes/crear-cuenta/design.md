# Design: crear-cuenta

## Context

- Figma 670:4257 (API): badge pill `surface-low` con "GRIZZLY BARBER • ATELIER" (Space Grotesk 10/700 tracking 1.0 dorado); título 28/700; subtítulo 14 `on-surface-variant`; formulario con separación 16; etiquetas **en mayúsculas** 12/600 tracking 0.6 con `*` dorado; "OPCIONAL" 10/700; ayuda "Mínimo 8 caracteres" 12 `outline`; casilla de términos con texto 12; CTA degradado de 3 colores 48 px `rounded-xl` "CREAR MI CUENTA" 14/600 mayúsculas; pie "¿Ya tienes cuenta?" + "Iniciar Sesión" 16/600 dorado.
- Existen `authService` (login, Google, errores), `TextField`/`PhoneField`/`PasswordField`/`Checkbox`, `Button gradient`, la guarda `public` que redirige al detectar sesión y `postLoginTarget`.
- `firestore.rules` actual permite al dueño escribir cualquier campo de `users/{uid}`, incluido `role`. Las reglas **nunca se publicaron** en `prueba-435d6`.
- Motivación y alcance: ver `proposal.md`.

## Goals / Non-Goals

**Goals:** registro completo con correo y con Google, perfil en Firestore protegido, misma experiencia visual que el login.

**Non-Goals:** verificación de correo, código de miembro, reglas de otras colecciones, stores nuevos (se extiende el de sesión).

## Decisions

### D1. Colección `users` (Firestore)
```ts
users/{uid} {
  displayName: string        // 3–60 caracteres
  email: string
  phone: string              // "+591" + 8 dígitos (6xxxxxxx / 7xxxxxxx)
  authProvider: 'password' | 'google'
  termsAcceptedAt: Timestamp // serverTimestamp()
  createdAt: Timestamp       // serverTimestamp(), solo al crear
  updatedAt: Timestamp
}
```
Sin `role` (vive en el custom claim). `UserProfile` en `src/types` se actualiza a este modelo.

### D2. Reglas de `users`
```
match /users/{userId} {
  allow read: if isOwner(userId);
  allow create: if isOwner(userId) && validProfile() && !('role' in request.resource.data);
  allow update: if isOwner(userId) && validProfile()
                && !request.resource.data.diff(resource.data).affectedKeys().hasAny(['role', 'createdAt']);
  allow delete: if false;
}
```
`validProfile()` comprueba tipos y formatos (nombre 3–60, `phone` con regex `^\+591[67][0-9]{7}$`, `authProvider` en la lista). Se publican **solo las reglas** con `npm run deploy:rules` (`firebase deploy --only firestore:rules`). El resto del archivo no cambia en este cambio.
- *Alternativa:* no publicar reglas → si Firestore está en "modo de prueba" queda abierto a cualquiera (y caduca a los 30 días); si está en "modo producción", el registro falla.

### D3. Retener la redirección durante el registro
Al crearse la cuenta, Firebase inicia sesión antes de que se guarde el perfil y la guarda `public` redirigiría a mitad del proceso. El store de sesión agrega `holdRedirect` (boolean): la pantalla de registro lo activa antes de crear la cuenta / volver de Google y lo libera al terminar; mientras está activo, `resolveRedirect` en el área `public` renderiza en lugar de redirigir. Al liberarlo, la guarda aplica `postLoginTarget` con el `?redirect=` original.
- *Alternativa:* ruta `/completar-perfil` aparte → el Figma lo resuelve en la misma pantalla y una ruta extra complica el flujo.

### D4. Flujo con correo
1. Validación local. 2. `holdRedirect = true`. 3. `createUserWithEmailAndPassword` → `updateProfile({ displayName })` → `createProfile(uid, {...})`. 4. `holdRedirect = false`.
Si falla el guardado del perfil tras crear la cuenta, se muestra el error y se permite reintentar (la cuenta ya existe; el reintento solo guarda el perfil).

### D5. Flujo con Google
1. `holdRedirect = true`. 2. `signInWithGoogle`. 3. `getProfile(uid)`: si tiene celular → liberar. Si no → la pantalla pasa a modo **"Completa tu perfil"**: muestra nombre y correo de Google (solo lectura), pide celular y términos, guarda con `authProvider: 'google'` y libera.

### D6. Validaciones y mensajes
| Campo | Regla | Mensaje |
| :-- | :-- | :-- |
| Nombre | 3–60 caracteres, con al menos una letra | Ingresa tu nombre completo. |
| Celular | 8 dígitos, empieza en 6 o 7 | Ingresa un celular de 8 dígitos (ej. 71234567). |
| Correo | formato válido | Ingresa un correo válido. |
| Contraseña | ≥ 8 caracteres | La contraseña debe tener al menos 8 caracteres. |
| Términos | marcada | Debes aceptar los términos para continuar. |

Errores de Firebase: `auth/email-already-in-use` → "Ya existe una cuenta con este correo." + enlace "Iniciar sesión"; `auth/weak-password` → mensaje de contraseña; red → mensaje de conexión; Firestore `permission-denied` → "No pudimos guardar tu perfil. Inténtalo de nuevo."

### D7. Servicios
- `authService.registerWithEmail(name, email, password)` → crea el usuario y actualiza su nombre; devuelve el `uid`.
- `userProfileService`: `getProfile(uid)`, `createProfile(uid, data)` (con `serverTimestamp`). Importa `@/config/firestore` (Firestore se descarga solo al registrarse, no al iniciar la app).

### D8. Componentes
`TextField` en estilo `caps` (el del diseño de registro), `PhoneField` existente, `Checkbox` con enlaces de texto, `Button gradient` (3 colores, `rounded-xl`), badge "GRIZZLY BARBER • ATELIER" como `span` con estilo del diseño.

## Risks / Trade-offs

- **[Publicar reglas]** → Cambia la seguridad del proyecto real: con este cambio, `users` queda protegido; las demás colecciones quedan con las reglas actuales del archivo (que ya se revisarán), lo cual es más restrictivo que el modo de prueba.
- **[Usuarios de Google que entran por el login]** → Pueden quedar sin celular; se exigirá al reservar.
- **[Revela que un correo existe]** al registrarse (inevitable en un registro) → Se acepta; el login sigue sin revelarlo.

## Migration Plan

Reemplaza la página provisional `/registro`. Publicación de reglas con `npm run deploy:rules` (reversible volviendo a publicar la versión anterior desde la consola de Firebase → Firestore → Reglas → historial).
