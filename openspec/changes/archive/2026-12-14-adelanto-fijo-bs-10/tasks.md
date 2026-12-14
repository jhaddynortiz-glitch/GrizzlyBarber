# Tasks: adelanto-fijo-bs-10

## 1. Documentación y specs

- [x] 1.1 `docs/producto.md`: P1, §4.2 (fila del paso 4) y §5.2 (paso 3) dicen adelanto fijo de Bs 10; fila nueva en el registro de decisiones (2026-12-14). Verificar: `grep -n "20%" docs/producto.md` sin menciones del adelanto.
- [x] 1.2 Propósito de `openspec/specs/reservas/spec.md`: "adelanto del 20%" → "adelanto fijo". Verificar: grep.
- [x] 1.3 Comentario de `depositFor` en `functions/src/booking/rules.ts`: describe el adelanto fijo con tope en el precio. Verificar: lectura del diff.

## 2. Calidad

- [x] 2.1 `npx @fission-ai/openspec validate adelanto-fijo-bs-10` sin errores.
- [x] 2.2 `npm run check` pasa.

## Workflow follow-up

- `/opsx-archive adelanto-fijo-bs-10` y verificar `grep -rn "20 ?%" openspec/specs` sin menciones del adelanto.
- Mover la tarjeta a ✅ hecho(Done) (sin despliegue: no cambia comportamiento).
