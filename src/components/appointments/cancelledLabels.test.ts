import { describe, expect, it } from 'vitest';
import { cancellationNote, depositLabel, noticeLabel, statusLabel } from './cancelledLabels';

describe('etiquetas de canceladas', () => {
  it('estado', () => {
    expect(statusLabel({ status: 'cancelled' })).toBe('Cancelada');
    expect(statusLabel({ status: 'expired' })).toBe('Tiempo agotado');
    expect(statusLabel({ status: 'no_show' })).toBe('No asistió');
  });

  it('adelanto', () => {
    const base = { status: 'cancelled' as const, depositAmount: 10 };
    expect(depositLabel({ ...base, depositStatus: 'refund_pending' })).toEqual({
      text: 'Devolución en proceso · Bs 10',
      tone: 'refund',
    });
    expect(depositLabel({ ...base, depositStatus: 'refunded' }).text).toBe(
      'Adelanto devuelto · Bs 10',
    );
    expect(depositLabel({ ...base, depositStatus: 'forfeited' })).toEqual({
      text: 'Adelanto perdido · Bs 10',
      tone: 'lost',
    });
    expect(
      depositLabel({ status: 'expired', depositStatus: 'pending', depositAmount: 10 }),
    ).toEqual({
      text: 'Sin cobro',
      tone: 'none',
    });
    // Pago tardío (flujo-qr-manual-y-automatico D4).
    expect(
      depositLabel({ status: 'expired', depositStatus: 'refund_pending', depositAmount: 10 }),
    ).toEqual({ text: 'Devolución en proceso · Bs 10', tone: 'refund' });
    expect(
      depositLabel({ status: 'expired', depositStatus: 'refunded', depositAmount: 10 }).text,
    ).toBe('Adelanto devuelto · Bs 10');
    expect(
      depositLabel({ status: 'no_show', depositStatus: 'paid', depositAmount: 12.5 }).text,
    ).toBe('Adelanto perdido · Bs 12.50');
  });

  it('anticipación', () => {
    expect(noticeLabel(72)).toBe('cancelada con 72 h de anticipación');
    expect(noticeLabel(2.5)).toBe('cancelada con 2.5 h de anticipación');
    expect(noticeLabel(0.75)).toBe('cancelada con 45 min de anticipación');
  });
});

const byBarber = { reason: 'Salud', hoursBefore: 3, cancelledAt: null, by: 'barber' as const };

describe('cancelación por la barbería', () => {
  it('estado, adelanto devuelto y nota según quién la ve', () => {
    const a = {
      status: 'cancelled' as const,
      depositStatus: 'refunded' as const,
      depositAmount: 14,
      cancellation: byBarber,
    };
    expect(statusLabel(a)).toBe('Cancelada por la barbería');
    expect(depositLabel(a)).toEqual({
      text: 'Adelanto devuelto por la barbería · Bs 14',
      tone: 'refund',
    });
    expect(cancellationNote(byBarber, 'client')).toBe('cancelada por la barbería');
    expect(cancellationNote(byBarber, 'barber')).toBe('cancelada por ti');
  });
  it('cancelación del cliente: anticipación; walk-in: sin adelanto', () => {
    expect(cancellationNote({ ...byBarber, by: 'client' }, 'barber')).toBe(
      'cancelada con 3 h de anticipación',
    );
    expect(
      depositLabel({
        status: 'cancelled',
        depositStatus: 'waived',
        depositAmount: 0,
        cancellation: byBarber,
      }).text,
    ).toBe('Sin adelanto');
  });
});

describe('cita liberada por el cliente (liberar-horario-al-salir-del-pago)', () => {
  const released = {
    reason: 'Salió del pago',
    hoursBefore: 3,
    cancelledAt: null,
    by: 'client' as const,
    released: true,
  };
  it('"Liberada por ti", sin cobro y sin anticipación', () => {
    const a = {
      status: 'cancelled' as const,
      cancellation: released,
      depositStatus: 'pending' as const,
      depositAmount: 10,
    };
    expect(statusLabel(a)).toBe('Liberada por ti');
    expect(depositLabel(a)).toEqual({ text: 'Sin cobro', tone: 'none' });
    expect(cancellationNote(released, 'client')).toBe('liberaste el horario antes de pagar');
  });
});
