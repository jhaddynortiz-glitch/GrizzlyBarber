# Proposal: iniciar-sesion

> Tarjeta de Trello: [`[auth] iniciar-sesion`](https://trello.com/c/hUdbEKNR) · Épica: Acceso · Figma: [Iniciar sesión cliente](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=670-4123) · [barbero](https://www.figma.com/design/2zNbwG3mqxkur2bwkZwHyx/Grizzlybarber?node-id=670-4441)

## Why

Hoy `/login` es una pantalla provisional: nadie puede entrar a Reservar, Mis Citas, Perfil ni a la agenda del barbero. Es la puerta de entrada de cliente y barbero (misma pantalla en las dos secciones del Figma) y desbloquea el resto de pantallas con sesión.

## What Changes

- **Pantalla `/login` según Figma:** logo circular, título "Iniciar Sesión", texto de bienvenida, campo de correo, contraseña con "¿Olvidaste tu clave?" junto a la etiqueta, "Recordarme en este equipo", botón "Ingresar a mi Cuenta", "¿Aún no eres miembro del club? Regístrate aquí" y pie con Términos y Privacidad.
- **Ingreso con correo y contraseña** (Firebase Auth) y **"Continuar con Google"**.
- **"Recordarme":** marcado → la sesión persiste al cerrar el navegador; desmarcado → solo dura la pestaña.
- **"¿Olvidaste tu clave?":** envía el correo de restablecimiento al correo escrito en el campo, con un mensaje que no revela si la cuenta existe.
- **Errores claros** en español, sin indicar si falló el correo o la contraseña.
- **Volver a la ruta pedida:** si el usuario llegó desde una ruta protegida (`?redirect=`), vuelve allí después de entrar, siempre que corresponda a su rol; si no, va al inicio de su rol.
- Servicio `src/services/authService.ts` que encapsula Firebase Auth (reutilizable por registro y perfil).
- `TextField` admite un enlace junto a la etiqueta y etiquetas en formato normal (como en este diseño).

**Adaptaciones respecto al Figma (decisiones de producto):**
- El Figma pide **celular**; se usa **correo electrónico** (decisión 2026-11-18) y se agrega **"Continuar con Google"**.
- "Términos de Servicio" y "Política de Privacidad" se muestran como texto hasta que existan esas páginas.

**Fuera de alcance:**
- Pantalla "Crear cuenta" y completar el celular tras el primer ingreso con Google (tarjeta `[auth] crear-cuenta`).
- "Cerrar sesión" (tarjetas de perfil).
- Asignación del rol de barbero (tarjeta `[datos] modelo-firestore-y-seed`).

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `auth`: se agregan los requisitos "Recordarme" y "Retorno tras iniciar sesión", y se precisan los mensajes de error del inicio de sesión.

## Impact

- **Código:** `src/pages/LoginPage.tsx` (reemplaza la provisional), `src/services/authService.ts` (+ tests), `src/app/redirect.ts` (retorno con `?redirect`), `src/components/ui/TextField.tsx` (enlace junto a la etiqueta).
- **Configuración en Firebase (manual, una vez):** activar los proveedores **Correo/contraseña** y **Google** en Authentication del proyecto `prueba-435d6`.
- Sin colecciones de Firestore nuevas.
