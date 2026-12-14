# Design: inicio-proximo-turno

`NextAppointmentCard` devuelve `null` salvo cuando `section.status === 'ready'` y hay cita. Se quitan el esqueleto, el error con "Reintentar" y el estado vacío de esa sección. La consulta (`nextAppointment`) no cambia.
