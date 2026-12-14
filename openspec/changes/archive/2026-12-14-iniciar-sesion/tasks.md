# Tasks: iniciar-sesion

## 1. Servicio de autenticación

- [x] 1.1 Crear `src/services/authService.ts` (D1–D3, D5, D6) con tests que simulan Firebase Auth: persistencia según "Recordarme", Google con ventana y alternativa de redirección, cierre de ventana sin error, mensajes por código; verificar con `npm test`

## 2. Retorno tras iniciar sesión

- [x] 2.1 Extender `resolveRedirect` para usar `?redirect=` según D4 (ruta del rol, otro rol, destino externo); tests; verificar con `npm test`

## 3. Componentes

- [x] 3.1 Agregar `labelAside` y `labelStyle` a `TextField` (D7) con tests y actualizar el catálogo; verificar con `npm test`

## 4. Pantalla

- [x] 4.1 Implementar `LoginPage` según el Figma (logo, título, campos, recordarme, CTA degradado, Google, registro, pie legal) con validación local y estados de carga y error; tests de validación, errores de Firebase, "¿Olvidaste tu clave?" y envío correcto; verificar con `npm test`
- [x] 4.2 Documentar en el `README.md` la activación de los proveedores Correo/contraseña y Google en Firebase; verificar que los pasos son correctos en la consola

## 5. Verificación

- [x] 5.1 `npm run check` pasa y, en el navegador (móvil): la pantalla coincide con el Figma, un usuario de prueba entra y vuelve a la ruta pedida, y un error de credenciales muestra el mensaje correcto — ingreso real y retorno a la ruta pedida comprobados por el responsable (2026-11-22)

## Workflow follow-up

- Mover la tarjeta a "🧪 QA" al terminar.
