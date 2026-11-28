# Design: bloquear-horas-recurrentes

## D1 — Modelo

`barbers/{barberId}.blockRules: BlockRule[]` (ausente = sin bloqueos)

```ts
interface BlockRule {
  reason: string;     // 3–30 caracteres, único por barbero (sin distinguir mayúsculas)
  weekdays: number[]; // 1 = lunes … 6 = sábado; subconjunto de workDays
  times: string[];    // "HH:00" del turno del barbero
}
```

- Una hora de un día de la semana pertenece **como mucho a un motivo** (sin cruces).
- Máximo 10 motivos.
- Helper puro compartido (frontend y Functions, misma lógica): `ruleFor(rules, weekday, time) → BlockRule | null`.

## D2 — `setBlockRule` (callable)

Entrada `{ reason, weekdays, times, previousReason? }` (`previousReason` permite renombrar). Solo `role: 'barber'` con su `barberId`.

1. `parseBlockRule`: tipos, motivo recortado, días únicos 1–6, horas `HH:00` únicas.
2. `validateBlockRule(barber, input)`: días ⊂ `workDays`, horas ⊂ `blockStarts(shift)`, sin cruce con otros motivos, ≤ 10.
3. Si `weekdays` o `times` están vacíos → elimina el motivo.
4. Escribe `blockRules` con transacción (lee el barbero, reemplaza el motivo, guarda).
5. Cuenta citas `confirmed` del barbero desde hoy (La Paz) cuyo día de la semana y hora caen en el bloqueo → `{ conflicts }`. No las cancela.

Errores en español (`invalid-argument`): "Esa hora ya la bloqueaste para Médico", etc.

## D3 — Dónde se aplica

| Lugar | Efecto |
|---|---|
| `validateBooking` (createBooking) | Rechaza: "Ese horario no está disponible." |
| `validateWalkIn` | Rechaza: "Bloqueaste esa hora (Almuerzo)." |
| `dayAvailability` (paso 3) | La hora pasa a `taken` → OCUPADO |
| `agendaDay` | Estado `blocked` con `reason`; texto "Bloqueado · Almuerzo" |
| `profileDay` | Estado `blocked` con `reason`; el botón no la desbloquea ("Edítalo en Bloquear hora") |

Una cita confirmada en una hora bloqueada sigue mostrándose como cita (la cita gana).

## D4 — Hoja `BlockRulesSheet` (Figma 723:13066)

- **Chips:** motivos guardados + "Almuerzo" y "Médico" si faltan + "+ Añadir" (abre un campo de texto). El chip elegido va en dorado.
- **Días:** L M M J V S con check dorado; los que no trabaja y el domingo, deshabilitados (fondo `surface-lowest` con ícono de prohibido).
- **Horas:** grilla de 3 columnas como el paso 3 (60 px). Marcada = dorado; OCUPADO = usada por otro motivo en alguno de los días elegidos (deshabilitada).
- **"Guardar cambios"** (deshabilitado si no hubo cambios). Al guardar: aviso en la página ("Guardaste el bloqueo Almuerzo." + "Tienes N citas en esas horas; se mantienen." si `conflicts > 0`).

## D5 — Mi Perfil

- Sin hora elegida: "Bloquear hora" abre la hoja.
- Con hora elegida libre: bloquea solo ese día (como hoy); con hora bloqueada puntual: "Desbloquear hora".
- Hora bloqueada por motivo: texto del motivo en la grilla; el botón queda deshabilitado con la ayuda "Se edita en Bloquear hora".
