# Proposal: terminos-y-privacidad

> Pedido del responsable (2026-12-04): "debemos hacer términos y condiciones… con algún texto genérico para la barbería; posteriormente lo orientaremos mejor al uso real".

## Why

El registro pide aceptar los "Términos de Servicio" y la "Política de Privacidad", y el login los menciona, pero no existen: son texto sin enlace.

## What Changes

- **Rutas públicas** `/terminos` y `/privacidad`, visibles para visitantes, clientes y barberos, con header y "Volver" (sin historial vuelve al Inicio).
- **Texto genérico** adaptado a cómo funciona la app (reservas, adelanto de Bs 10, plazo de 15 min, cancelación con más o menos de 2 h, ausencias, cupones, fidelidad, reseñas con nombre abreviado, datos que se guardan, Firebase como proveedor, derechos, ley de Bolivia).
  - Vive en `src/content/legal.ts` para editarlo fácil; los puntos por definir están marcados con ✏️ en comentarios (contacto, tolerancia de llegada, plazo de conservación).
- **Enlaces:**
  - Registro: "Términos de Servicio" y "Política de Privacidad" abren en una pestaña nueva (no se pierde el formulario).
  - Login y los perfiles de cliente y barbero: enlaces al pie.

**Fuera de alcance:** revisión legal del texto, versionado de la aceptación (ya se guarda `termsAcceptedAt`), pedir de nuevo la aceptación si cambian.

## Capabilities

### New Capabilities
<!-- Ninguna -->

### Modified Capabilities
- `frontend-foundation`: nuevo requisito "Términos y privacidad".

## Impact

- **Frontend:** `content/legal.ts`, `LegalDocumentView`, `LegalLinks`, `TermsPage`, `PrivacyPage`, `LegalLayout`, rutas, `AppHeader` (Volver sin historial), Login, Registro y perfiles.
- **Deploy:** `deploy:hosting`.
