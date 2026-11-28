import { beforeEach, describe, expect, it } from 'vitest';
import { useBooking } from './booking';

const state = () => useBooking.getState();

beforeEach(() => {
  sessionStorage.clear();
  state().reset();
});

describe('useBooking', () => {
  it('cambiar de servicio descarta barbero, día y hora si el barbero no lo ofrece', () => {
    state().selectService('fade', false);
    state().selectBarber('mateo');
    useBooking.setState({ date: '2026-11-24', startTime: '10:00' });
    state().selectService('barba', false);
    expect(state()).toMatchObject({
      serviceId: 'barba',
      barberId: null,
      date: null,
      startTime: null,
    });
  });

  it('conserva el barbero si ofrece el nuevo servicio, pero descarta día y hora', () => {
    state().selectBarber('mateo', { locked: true });
    useBooking.setState({ serviceId: 'fade', date: '2026-11-24', startTime: '10:00' });
    state().selectService('barba', true);
    expect(state()).toMatchObject({
      serviceId: 'barba',
      barberId: 'mateo',
      barberLocked: true,
      date: null,
      startTime: null,
    });
  });

  it('elegir el mismo servicio no descarta nada', () => {
    useBooking.setState({
      serviceId: 'fade',
      barberId: 'mateo',
      date: '2026-11-24',
      startTime: '10:00',
    });
    state().selectService('fade', false);
    expect(state()).toMatchObject({ barberId: 'mateo', startTime: '10:00' });
  });

  it('"Ver todos" quita el filtro y conserva o descarta el barbero', () => {
    state().selectBarber('mateo', { locked: true });
    state().clearBarberFilter(true);
    expect(state()).toMatchObject({ barberId: 'mateo', barberLocked: false });
    state().selectBarber('mateo', { locked: true });
    state().clearBarberFilter(false);
    expect(state()).toMatchObject({ barberId: null, barberLocked: false });
  });

  it('elige y descarta día y hora', () => {
    state().selectSlot('2026-11-24', '15:00');
    expect(state()).toMatchObject({ date: '2026-11-24', startTime: '15:00' });
    state().clearSlot();
    expect(state()).toMatchObject({ date: null, startTime: null });
  });

  it('cambiar día y hora descarta la cita pendiente; elegir el mismo bloque la conserva', () => {
    state().selectSlot('2026-11-24', '15:00');
    state().setAppointment('cita-1');
    state().selectSlot('2026-11-24', '15:00');
    expect(state().appointmentId).toBe('cita-1');
    state().selectSlot('2026-11-24', '16:00');
    expect(state().appointmentId).toBeNull();
  });

  it('completeBooking limpia toda la reserva', () => {
    useBooking.setState({ serviceId: 'fade', barberId: 'mateo', appointmentId: 'cita-1' });
    state().completeBooking();
    expect(state()).toMatchObject({ serviceId: null, barberId: null, appointmentId: null });
  });

  it('se guarda en sessionStorage', () => {
    state().selectService('fade', false);
    expect(JSON.parse(sessionStorage.getItem('grizzly-booking') ?? '{}')).toMatchObject({
      state: { serviceId: 'fade' },
    });
  });
});
