import { type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  confirmedToCount,
  countConfirmedBooking,
  countEvent,
  MAX_VIEWS_PER_SESSION,
  parseFunnelEvent,
  trackFunnelEvent,
} from './funnel.js';

const sessionId = '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f';

describe('parseFunnelEvent', () => {
  it('acepta pasos válidos', () => {
    expect(parseFunnelEvent({ sessionId, event: 'home_visit' })).toEqual({
      sessionId,
      event: 'home_visit',
    });
    expect(
      parseFunnelEvent({ sessionId, event: 'service_view', serviceId: 'gold' }).serviceId,
    ).toBe('gold');
  });

  it('rechaza sesión, evento o servicio inválidos', () => {
    for (const bad of [
      { sessionId: 'abc', event: 'home_visit' },
      { sessionId, event: 'purchase' },
      { sessionId, event: 'service_view' },
      { sessionId, event: 'service_view', serviceId: '../x' },
    ]) {
      expect(() => parseFunnelEvent(bad)).toThrow(BookingError);
    }
  });
});

describe('countEvent', () => {
  it('el primer paso suma; repetido en la misma sesión, no', () => {
    const first = countEvent(undefined, { sessionId, event: 'barber_chosen' });
    expect(first).toEqual({
      session: { events: ['barber_chosen'], views: [] },
      field: 'barberChosen',
    });
    expect(countEvent(first!.session, { sessionId, event: 'barber_chosen' })).toBeNull();
    expect(countEvent(first!.session, { sessionId, event: 'slot_chosen' })?.field).toBe(
      'slotChosen',
    );
  });

  it('vistas: una por servicio y sesión, con límite', () => {
    const view = (serviceId: string, session?: { events: string[]; views: string[] }) =>
      countEvent(session, { sessionId, event: 'service_view', serviceId });
    const gold = view('gold');
    expect(gold?.field).toBe('serviceViews.gold');
    expect(view('gold', gold!.session)).toBeNull();
    expect(view('kids', gold!.session)?.field).toBe('serviceViews.kids');
    const full = {
      events: [],
      views: Array.from({ length: MAX_VIEWS_PER_SESSION }, (_, i) => `s${i}`),
    };
    expect(view('otro', full)).toBeNull();
  });
});

/** Firestore en memoria con lo justo para las transacciones de este módulo. */
function memoryDb(initial: Record<string, Record<string, unknown>> = {}) {
  const docs = new Map(Object.entries(initial));
  const ref = (path: string) => ({
    path,
    collection: (name: string) => ({ doc: (id: string) => ref(`${path}/${name}/${id}`) }),
  });
  type Ref = ReturnType<typeof ref>;
  const merges: { path: string; data: Record<string, unknown> }[] = [];
  const tx = {
    get: (r: Ref) => Promise.resolve({ exists: docs.has(r.path), data: () => docs.get(r.path) }),
    set: (r: Ref, data: Record<string, unknown>, opts?: { merge?: boolean }) => {
      if (opts?.merge) merges.push({ path: r.path, data });
      else docs.set(r.path, data);
    },
    // Como Firestore: "a.b" en update escribe un campo anidado.
    update: (r: Ref, data: Record<string, unknown>) => {
      const doc: Record<string, unknown> = { ...docs.get(r.path) };
      for (const [key, value] of Object.entries(data)) {
        const [head, sub] = key.split('.');
        doc[head] = sub ? { ...(doc[head] as object), [sub]: value } : value;
      }
      docs.set(r.path, doc);
    },
  };
  const db = {
    collection: (name: string) => ({ doc: (id: string) => ref(`${name}/${id}`) }),
    runTransaction: <T>(fn: (t: typeof tx) => Promise<T>) => fn(tx),
  } as unknown as Firestore;
  return { db, docs, merges };
}

describe('trackFunnelEvent', () => {
  const now = new Date('2026-12-16T15:00:00Z'); // 11:00 en Bolivia

  it('suma en el día de Bolivia y guarda la sesión; la segunda vez no suma', async () => {
    const mem = memoryDb();
    await expect(
      trackFunnelEvent(mem.db, { sessionId, event: 'home_visit' }, now),
    ).resolves.toEqual({ counted: true });
    expect(mem.docs.get(`metrics_daily/2026-12-16/sessions/${sessionId}`)).toEqual({
      events: ['home_visit'],
      views: [],
    });
    expect(mem.merges).toHaveLength(1);
    expect(mem.merges[0].path).toBe('metrics_daily/2026-12-16');
    expect(Object.keys(mem.merges[0].data)).toEqual(['homeVisits', 'updatedAt']);

    await expect(
      trackFunnelEvent(mem.db, { sessionId, event: 'home_visit' }, now),
    ).resolves.toEqual({ counted: false });
    expect(mem.merges).toHaveLength(1);
  });

  it('las vistas se guardan anidadas por servicio', async () => {
    const mem = memoryDb();
    await trackFunnelEvent(mem.db, { sessionId, event: 'service_view', serviceId: 'gold' }, now);
    expect(Object.keys(mem.merges[0].data.serviceViews as object)).toEqual(['gold']);
  });

  it('a las 23:30 de Bolivia todavía es el mismo día', async () => {
    const mem = memoryDb();
    await trackFunnelEvent(
      mem.db,
      { sessionId, event: 'home_visit' },
      new Date('2026-12-17T03:30:00Z'),
    );
    expect(mem.merges[0].path).toBe('metrics_daily/2026-12-16');
  });
});

describe('confirmadas', () => {
  it('confirmedToCount: solo al pasar a confirmed una reserva de la app', () => {
    const booked = { status: 'confirmed', source: 'booking', serviceId: 'gold' };
    expect(confirmedToCount({ status: 'payment_review' }, booked)).toBe('gold');
    expect(confirmedToCount(undefined, booked)).toBe('gold'); // servicio gratis: nace confirmada
    expect(confirmedToCount({ status: 'confirmed' }, booked)).toBeNull();
    expect(
      confirmedToCount({ status: 'confirmed' }, { ...booked, status: 'completed' }),
    ).toBeNull();
    expect(confirmedToCount(undefined, { ...booked, source: 'walk_in' })).toBeNull();
    expect(
      confirmedToCount(undefined, { ...booked, metrics: { confirmedCounted: true } }),
    ).toBeNull();
  });

  it('countConfirmedBooking suma una vez y marca la cita (reintento no suma)', async () => {
    const mem = memoryDb({
      'appointments/a1': { status: 'confirmed', source: 'booking', serviceId: 'gold' },
    });
    const now = new Date('2026-12-16T15:00:00Z');
    await expect(countConfirmedBooking(mem.db, 'a1', now)).resolves.toBe(true);
    expect(mem.docs.get('appointments/a1')).toMatchObject({ metrics: { confirmedCounted: true } });
    expect(Object.keys(mem.merges[0].data)).toEqual(['confirmed', 'servicesBooked', 'updatedAt']);
    await expect(countConfirmedBooking(mem.db, 'a1', now)).resolves.toBe(false);
    expect(mem.merges).toHaveLength(1);
  });
});
