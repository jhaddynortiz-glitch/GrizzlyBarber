import { describe, expect, it, vi } from 'vitest';
import type { Appointment } from '@/types';

const fs = vi.hoisted(() => ({
  getDocs: vi.fn(),
  getDoc: vi.fn(),
}));
vi.mock('@/config/firestore', () => ({ db: {} }));
vi.mock('firebase/firestore', async (importOriginal) => ({
  ...(await importOriginal<typeof import('firebase/firestore')>()),
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  query: (ref: unknown, ...constraints: unknown[]) => ({ ref, constraints }),
  where: (f: string, op: string, v: unknown) => ['where', f, op, v],
  orderBy: (f: string, dir: string) => ['orderBy', f, dir],
  limit: (n: number) => ['limit', n],
  startAfter: (d: unknown) => ['startAfter', d],
  getDocs: fs.getDocs,
  getDoc: fs.getDoc,
}));
const {
  getClientAppointment,
  historyPage,
  listClientHistory,
  countdownLabel,
  localDateKey,
  pickNextAppointment,
  upcomingFrom,
} = await import('./appointmentService');

const make = (over: Partial<Appointment>): Appointment =>
  ({
    id: over.id ?? 'a',
    status: 'confirmed',
    date: '2026-11-24',
    startTime: '17:00',
    durationMinutes: 60,
    ...over,
  }) as Appointment;

const now = new Date(2026, 10, 24, 12, 0); // 24 nov 2026, 12:00 local

describe('pickNextAppointment', () => {
  it('devuelve la confirmada más cercana', () => {
    const list = [
      make({ id: 'later', date: '2026-11-26' }),
      make({ id: 'soon', startTime: '15:00' }),
      make({ id: 'today', startTime: '17:00' }),
    ];
    expect(pickNextAppointment(list, now)?.id).toBe('soon');
  });

  it('ignora otros estados', () => {
    const list = [
      make({ id: 'x', status: 'awaiting_payment' }),
      make({ id: 'y', status: 'cancelled' }),
      make({ id: 'z', status: 'completed' }),
    ];
    expect(pickNextAppointment(list, now)).toBeNull();
  });

  it('ignora la que ya terminó y mantiene la que está en curso', () => {
    const list = [
      make({ id: 'ended', startTime: '10:00', durationMinutes: 60 }),
      make({ id: 'running', startTime: '11:30', durationMinutes: 60 }),
    ];
    expect(pickNextAppointment(list, now)?.id).toBe('running');
  });

  it('lista vacía → null', () => {
    expect(pickNextAppointment([], now)).toBeNull();
  });
});

describe('localDateKey', () => {
  it('usa la fecha local con ceros', () => {
    expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('upcomingFrom', () => {
  it('todas las confirmadas (aunque ya terminaron), ordenadas por inicio', () => {
    const list = [
      make({ id: 'c', date: '2026-11-26' }),
      make({ id: 'a', startTime: '13:00' }),
      make({ id: 'x', status: 'cancelled', startTime: '14:00' }),
      make({ id: 'ended', startTime: '10:00' }),
    ];
    expect(upcomingFrom(list).map((a) => a.id)).toEqual(['ended', 'a', 'c']);
  });
});

describe('countdownLabel', () => {
  const at = (d: number, h: number, m = 0) => new Date(2026, 10, d, h, m);
  it('en curso, hoy en min/h, mañana y en días', () => {
    expect(countdownLabel(at(24, 11, 30), at(24, 12, 30), now)).toBe('En curso');
    expect(countdownLabel(at(24, 12, 45), at(24, 13, 45), now)).toBe('Hoy en 45 min');
    expect(countdownLabel(at(24, 15), at(24, 16), now)).toBe('Hoy en 3 h');
    expect(countdownLabel(at(25, 9), at(25, 10), now)).toBe('Mañana');
    expect(countdownLabel(at(27, 9), at(27, 10), now)).toBe('En 3 días');
    expect(countdownLabel(at(24, 10), at(24, 10, 45), now)).toBe('Esperando cierre del barbero');
    expect(countdownLabel(at(23, 17), at(23, 18), now)).toBe('Esperando cierre del barbero');
  });
});

describe('historyPage (mis-citas-paginado-y-cache D1)', () => {
  it('con un documento de más: muestra la página y el cursor es el último mostrado', () => {
    expect(historyPage([1, 2, 3, 4], 3)).toEqual({ shown: [1, 2, 3], next: 3 });
  });
  it('justo la página o menos: sin cursor (fin)', () => {
    expect(historyPage([1, 2, 3], 3)).toEqual({ shown: [1, 2, 3], next: null });
    expect(historyPage([], 3)).toEqual({ shown: [], next: null });
  });
});

describe('listClientHistory', () => {
  const docs = (n: number, from = 0) =>
    Array.from({ length: n }, (_, i) => ({
      id: `c${from + i}`,
      data: () => ({ status: 'completed', date: '2026-11-01' }),
    }));
  const to = (id: string, data: Record<string, unknown>) => ({ ...data, id }) as Appointment;

  it('primera página: 10 citas de la pestaña, más reciente primero, y cursor si hay más', async () => {
    const page = docs(11);
    fs.getDocs.mockResolvedValueOnce({ docs: page });
    const res = await listClientHistory('u1', 'cancelled', to);
    expect(res.items.map((a) => a.id)).toEqual(page.slice(0, 10).map((d) => d.id));
    expect(res.next).toBe(page[9]);
    const q = fs.getDocs.mock.calls[0][0] as { ref: { path: string }; constraints: unknown[] };
    expect(q.ref.path).toBe('appointments');
    expect(q.constraints).toEqual([
      ['where', 'clientId', '==', 'u1'],
      ['where', 'status', 'in', ['cancelled', 'expired', 'no_show']],
      ['orderBy', 'date', 'desc'],
      ['limit', 11],
    ]);
  });

  it('Ver más: sigue después del cursor; la última página no trae cursor', async () => {
    const cursor = docs(1)[0];
    fs.getDocs.mockResolvedValueOnce({ docs: docs(4, 10) });
    const res = await listClientHistory('u1', 'completed', to, cursor as never);
    expect(res.items).toHaveLength(4);
    expect(res.next).toBeNull();
    const q = fs.getDocs.mock.calls.at(-1)![0] as { constraints: unknown[] };
    expect(q.constraints).toContainEqual(['where', 'status', 'in', ['completed']]);
    expect(q.constraints).toContainEqual(['startAfter', cursor]);
  });
});

describe('getClientAppointment', () => {
  it('relee una cita; null si no existe', async () => {
    const to = (id: string, data: Record<string, unknown>) => ({ ...data, id }) as Appointment;
    fs.getDoc.mockResolvedValueOnce({ id: 'a1', exists: () => true, data: () => ({ x: 1 }) });
    expect(await getClientAppointment('a1', to)).toEqual({ id: 'a1', x: 1 });
    fs.getDoc.mockResolvedValueOnce({ id: 'a1', exists: () => false, data: () => undefined });
    expect(await getClientAppointment('a1', to)).toBeNull();
  });
});
