# Design: terminos-y-privacidad

## D1 — Contenido

`LegalDocument { title, updatedAt, intro, sections: { title, body[], items? }[] }` en `src/content/legal.ts` (`TERMS`, `PRIVACY`). Cambiar el texto no toca componentes; al cambiarlo se actualiza `updatedAt`.

## D2 — Página

`LegalDocumentView`: antetítulo, título, "Última actualización: 4 de diciembre de 2026", introducción, índice con anclas y secciones (h2, párrafos y viñetas). Al pie, enlace al otro documento.

## D3 — Rutas y layout

Grupo sin `RouteGuard` con `LegalLayout` (AppHeader con "Volver", sin barra inferior). "Volver" usa `history.state.idx`: sin historial (pestaña nueva) navega a `/`.

## D4 — Enlaces

`LegalLinks` en Login y perfiles. En el registro, `<a target="_blank">` dentro de la etiqueta del checkbox: el clic en el enlace no marca la casilla.
