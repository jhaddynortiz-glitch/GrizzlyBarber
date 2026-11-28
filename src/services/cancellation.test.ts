import { describe, expect, it } from 'vitest';
import { cancellationOutcome } from './cancellation';

const start = new Date(2026, 10, 24, 15, 0);
const before = (minutes: number) => new Date(start.getTime() - minutes * 60_000);

describe('cancellationOutcome (mismos casos que el servidor)', () => {
  it('más de 2 h: devolución', () => {
    expect(cancellationOutcome(start, before(121))).toEqual({ kind: 'refund', hoursBefore: 2 });
  });
  it('2 h o menos: se pierde', () => {
    expect(cancellationOutcome(start, before(120))).toEqual({ kind: 'forfeit', hoursBefore: 2 });
    expect(cancellationOutcome(start, before(30))).toEqual({ kind: 'forfeit', hoursBefore: 0.5 });
  });
  it('ya empezó', () => {
    expect(cancellationOutcome(start, start)).toEqual({ kind: 'started' });
  });
});
