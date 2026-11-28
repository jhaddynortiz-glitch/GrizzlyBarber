import { describe, expect, it } from 'vitest';
import { cancellationOutcome, isCancelReason } from './cancel.js';

const start = new Date(Date.UTC(2026, 10, 24, 19, 0)); // 15:00 en Bolivia
const before = (minutes: number) => new Date(start.getTime() - minutes * 60_000);

describe('cancellationOutcome', () => {
  it('más de 2 h: devolución', () => {
    expect(cancellationOutcome(start, before(121))).toEqual({ kind: 'refund', hoursBefore: 2 });
    expect(cancellationOutcome(start, before(24 * 60))).toEqual({
      kind: 'refund',
      hoursBefore: 24,
    });
  });
  it('2 h o menos: se pierde', () => {
    expect(cancellationOutcome(start, before(120))).toEqual({ kind: 'forfeit', hoursBefore: 2 });
    expect(cancellationOutcome(start, before(30))).toEqual({ kind: 'forfeit', hoursBefore: 0.5 });
  });
  it('ya empezó', () => {
    expect(cancellationOutcome(start, start)).toEqual({ kind: 'started' });
  });
});

describe('isCancelReason', () => {
  it('solo los motivos de la lista', () => {
    expect(isCancelReason('Llegaré tarde')).toBe(true);
    expect(isCancelReason('otro')).toBe(false);
    expect(isCancelReason(undefined)).toBe(false);
  });
});
