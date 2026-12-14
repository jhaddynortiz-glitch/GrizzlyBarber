## ADDED Requirements

### Requirement: Horario por día de la semana

Each barber SHALL have working hours per weekday, Sunday included, where a day without hours is a day off; bookable 1-hour blocks for a date MUST come from that weekday's hours, and every screen and server validation MUST use them.

#### Scenario: Horario distinto según el día
- **WHEN** Luis atiende el lunes de 10:00 a 14:00 y el martes de 10:00 a 20:00
- **THEN** el paso 3, su agenda y su perfil muestran el lunes bloques de 10:00 a 13:00 y el martes de 10:00 a 19:00

#### Scenario: Domingo según el barbero
- **WHEN** es domingo, Marco atiende de 14:00 a 19:00 y Luis descansa
- **THEN** se puede reservar con Marco de 14:00 a 18:00
- **AND** Luis aparece sin horarios ese día

#### Scenario: Tarjeta con el horario de hoy
- **WHEN** el cliente ve las tarjetas de barbero en Inicio o en el paso 2
- **THEN** cada una muestra "Hoy" con el horario del día, o "Hoy descansa"

#### Scenario: Fuera del horario del día
- **WHEN** se intenta reservar, registrar un walk-in o bloquear una hora fuera del horario de ese día
- **THEN** el servidor lo rechaza
