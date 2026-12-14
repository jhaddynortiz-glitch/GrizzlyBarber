# Tasks: sin-libelula-qr-estatico

## 1. Documentación

- [x] 1.1 `docs/producto.md`: quitar Libélula como pasarela en §1, §2, §4.2, §5.2, §5.3, P2, P2b, P4, §7 y §8; fila 2026-12-14 en el registro; §11.1 pasa a la pregunta de devoluciones. Verificar: `grep -ni libélula docs/producto.md` solo en el registro histórico y la nueva decisión.
- [x] 1.2 Propósito de `openspec/specs/pagos/spec.md` sin Libélula. Verificar: grep.
- [x] 1.3 `AGENTS.md`, `README.md` y `.env.example` sin Libélula y con la configuración real (`static_qr`). Verificar: grep.

## 2. Calidad

- [x] 2.1 `npx @fission-ai/openspec validate sin-libelula-qr-estatico` sin errores.
- [x] 2.2 `npm run check` pasa.

## Workflow follow-up

- `/opsx-archive sin-libelula-qr-estatico` y verificar `grep -rni libélula openspec/specs` vacío.
- Mover la tarjeta a ✅ hecho(Done) (sin despliegue).
