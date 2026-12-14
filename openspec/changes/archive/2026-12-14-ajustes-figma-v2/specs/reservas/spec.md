## ADDED Requirements

### Requirement: Paso 3 — Presentación de días y horarios

El paso 3 SHALL mostrar cada día con su nombre completo, número y cupos libres, marcando el día actual como "HOY", y cada bloque horario en formato 24 h con su estado ("DISPONIBLE" u "OCUPADO"), marcando como "AHORA" el bloque libre más cercano de hoy.

#### Scenario: Día de hoy
- **WHEN** el cliente abre el paso 3
- **THEN** el primer día muestra la etiqueta "HOY" y su cantidad de cupos ("N cupos")

#### Scenario: Estado de los bloques
- **WHEN** el cliente ve los horarios de un día
- **THEN** cada bloque muestra la hora en 24 h y debajo "DISPONIBLE" u "OCUPADO"
- **AND** los ocupados aparecen atenuados, tachados y no se pueden elegir

#### Scenario: Bloque más cercano
- **WHEN** el día visible es hoy y hay bloques libres
- **THEN** el primer bloque libre lleva la etiqueta "AHORA"
- **AND** en otros días ningún bloque lleva esa etiqueta
