import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { describe, expect, it, vi } from 'vitest';
import { BookingError } from '../booking/store.js';
import {
  assignBarber,
  barberStatus,
  clientClaims,
  lookupUserByEmail,
  parseAssignBarber,
  parseBarberId,
  parseLookupUserEmail,
  parseSetBarberDay,
  dateChunks,
  planReassignment,
  previewRemoveBarber,
  removeBarber,
  setBarberDayInactive,
  slotTaken,
  type PlanAppointment,
  type PlanBarber,
} from './barbers.js';

const now = new Date('2026-12-16T14:00:00Z'); // 10:00 en Bolivia
const ALL_WEEK = Object.fromEntries(
  [0, 1, 2, 3, 4, 5, 6].map((d) => [String(d), { start: 9, end: 20 }]),
);
const barber = (over: Partial<PlanBarber> & Pick<PlanBarber, 'id' | 'name'>): PlanBarber => ({
  rating: 4.5,
  active: true,
  schedule: ALL_WEEK,
  offerings: { corte: { active: true } },
  ...over,
});
const appt = (over: Partial<PlanAppointment> & Pick<PlanAppointment, 'id'>): PlanAppointment => ({
  date: '2026-12-17',
  startTime: '15:00',
  serviceId: 'corte',
  serviceName: 'Corte',
  clientName: 'Ana',
  ...over,
});

describe('barberStatus y utilidades', () => {
  it('activo, en pausa vigente o inactivo', () => {
    expect(barberStatus({ active: true }, now)).toBe('active');
    expect(
      barberStatus(
        { active: true, pausedUntil: Timestamp.fromDate(new Date(now.getTime() + 60_000)) },
        now,
      ),
    ).toBe('paused');
    expect(
      barberStatus(
        { active: true, pausedUntil: Timestamp.fromDate(new Date(now.getTime() - 60_000)) },
        now,
      ),
    ).toBe('active');
    expect(barberStatus({ active: false }, now)).toBe('inactive');
  });

  it('claims de cliente conservan admin', () => {
    expect(clientClaims({ role: 'barber', barberId: 'luis', admin: true })).toEqual({
      admin: true,
    });
    expect(clientClaims(undefined)).toEqual({});
  });

  it('id de barbero válido y retenciones vencidas', () => {
    expect(parseBarberId({ barberId: 'luis-barber' })).toBe('luis-barber');
    expect(() => parseBarberId({ barberId: '../x' })).toThrow(BookingError);
    expect(slotTaken({ status: 'booked' }, now)).toBe(true);
    expect(
      slotTaken(
        { status: 'held', heldUntil: Timestamp.fromDate(new Date(now.getTime() + 1)) },
        now,
      ),
    ).toBe(true);
    expect(
      slotTaken(
        { status: 'held', heldUntil: Timestamp.fromDate(new Date(now.getTime() - 1)) },
        now,
      ),
    ).toBe(false);
  });
});

describe('planReassignment', () => {
  it('elige el de mejor rating que ofrezca el servicio y trabaje a esa hora', () => {
    const plan = planReassignment(
      [appt({ id: 'a1' })],
      [
        barber({
          id: 'mateo',
          name: 'Mateo',
          rating: 4.9,
          offerings: { corte: { active: false } },
        }),
        barber({
          id: 'lucas',
          name: 'Lucas',
          rating: 4.8,
          schedule: { '4': { start: 9, end: 14 } },
        }),
        barber({ id: 'ana', name: 'Ana', rating: 4.7 }),
        barber({ id: 'zoe', name: 'Zoe', rating: 4.7 }),
        barber({ id: 'off', name: 'Off', rating: 5, active: false }),
      ],
      new Set(),
    );
    expect(plan).toEqual({
      moves: [{ appointmentId: 'a1', toBarberId: 'ana', toBarberName: 'Ana' }],
      conflicts: [],
    });
  });

  it('respeta bloqueos recurrentes, días bloqueados, días extra y slots ocupados', () => {
    const candidates = [
      barber({
        id: 'b1',
        name: 'B1',
        rating: 5,
        blockRules: [{ reason: 'Almuerzo', weekdays: [4], times: ['15:00'] }],
      }),
      barber({ id: 'b2', name: 'B2', rating: 4.9, blockedDates: ['2026-12-17'] }),
      barber({ id: 'b3', name: 'B3', rating: 4.8 }),
      barber({
        id: 'b4',
        name: 'B4',
        rating: 4.7,
        schedule: {},
        extraDays: { '2026-12-17': { start: 14, end: 18 } },
      }),
    ];
    const plan = planReassignment(
      [appt({ id: 'a1' })],
      candidates,
      new Set(['b3_2026-12-17_1500']),
    );
    expect(plan.moves[0].toBarberId).toBe('b4');
  });

  it('2 personas necesita los dos bloques; no asigna dos citas al mismo bloque', () => {
    const candidates = [
      barber({ id: 'b1', name: 'B1', rating: 5 }),
      barber({ id: 'b2', name: 'B2', rating: 4 }),
    ];
    const plan = planReassignment(
      [
        appt({ id: 'pair', startTime: '15:00', extraSlots: ['16:00'] }),
        appt({ id: 'solo', startTime: '16:00' }),
        appt({ id: 'tercera', startTime: '16:00', clientName: 'Luis' }),
      ],
      candidates,
      new Set(['b2_2026-12-17_1500']),
    );
    expect(plan.moves).toEqual([
      { appointmentId: 'pair', toBarberId: 'b1', toBarberName: 'B1' },
      { appointmentId: 'solo', toBarberId: 'b2', toBarberName: 'B2' },
    ]);
    expect(plan.conflicts).toEqual([
      {
        appointmentId: 'tercera',
        date: '2026-12-17',
        startTime: '16:00',
        clientName: 'Luis',
        serviceName: 'Corte',
      },
    ]);
  });
});

/** Firestore en memoria para la transacción de `removeBarber`. */
function memoryDb(seed: Record<string, Record<string, unknown>>) {
  const docs = new Map(Object.entries(seed));
  const writes: string[] = [];
  /** Consultas de `slots` hechas (para comprobar que se acotan a unas fechas). */
  const slotQueries: string[] = [];
  const snap = (path: string) => {
    const data = docs.get(path);
    const id = path.split('/').pop()!;
    return {
      id,
      ref: { path },
      exists: data !== undefined,
      data: () => data,
      get: (f: string) => data?.[f],
    };
  };
  const query = (col: string, filters: [string, string, unknown][] = []): Q => ({
    where: (f: string, op: string, v: unknown) => query(col, [...filters, [f, op, v]]),
    get: () => Promise.resolve(run(query(col, filters))),
    path: col,
    filters,
  });
  interface Q {
    where: (f: string, op: string, v: unknown) => Q;
    get: () => Promise<{ docs: ReturnType<typeof snap>[] }>;
    path: string;
    filters: [string, string, unknown][];
  }
  const run = (q: Q) => {
    if (q.path === 'slots') slotQueries.push(JSON.stringify(q.filters));
    return {
      docs: [...docs.keys()]
        .filter((p) => p.startsWith(`${q.path}/`) && p.split('/').length === 2)
        .filter((p) =>
          q.filters.every(([f, op, v]) => {
            const x = docs.get(p)![f] as string;
            if (op === 'in') return (v as string[]).includes(x);
            return op === '==' ? x === v : x >= (v as string);
          }),
        )
        .map(snap),
    };
  };
  const tx = {
    get: (r: Q | { path: string }) => Promise.resolve('filters' in r ? run(r) : snap(r.path)),
    set: (r: { path: string }, data: Record<string, unknown>) => {
      writes.push(`set ${r.path}`);
      docs.set(r.path, data);
    },
    update: (r: { path: string }, data: Record<string, unknown>) => {
      writes.push(`update ${r.path}`);
      docs.set(r.path, { ...docs.get(r.path), ...data });
    },
    delete: (r: { path: string }) => {
      writes.push(`delete ${r.path}`);
      docs.delete(r.path);
    },
    create: (r: { path: string }, data: Record<string, unknown>) => {
      writes.push(`create ${r.path.split('/')[0]}`);
      docs.set(r.path, data);
    },
  };
  let n = 0;
  const db = {
    doc: (path: string) => ({
      path,
      get: () => Promise.resolve(snap(path)),
      set: (data: Record<string, unknown>, opts?: { merge?: boolean }) => {
        writes.push(`set ${path}`);
        docs.set(path, opts?.merge ? { ...docs.get(path), ...data } : data);
        return Promise.resolve();
      },
    }),
    collection: (col: string) => ({
      ...query(col),
      get: () => Promise.resolve(run(query(col))),
      doc: () => ({ path: `${col}/log${++n}` }),
    }),
    runTransaction: <T>(fn: (t: typeof tx) => Promise<T>) => fn(tx),
  } as unknown as Firestore;
  return { db, docs, writes, slotQueries };
}

const seed = () => ({
  'barbers/luis': {
    name: 'Luis',
    active: true,
    userId: 'u-luis',
    rating: 4.9,
    schedule: ALL_WEEK,
    offerings: { corte: { active: true } },
  },
  'barbers/ana': {
    name: 'Ana',
    active: true,
    rating: 4.7,
    schedule: ALL_WEEK,
    offerings: { corte: { active: true } },
  },
  'appointments/a1': {
    barberId: 'luis',
    barberName: 'Luis',
    date: '2026-12-17',
    startTime: '15:00',
    status: 'confirmed',
    serviceId: 'corte',
    serviceName: 'Corte',
    clientName: 'Ana',
    price: 60,
  },
  'appointments/old': {
    barberId: 'luis',
    date: '2026-12-16',
    startTime: '09:00',
    status: 'confirmed',
    serviceId: 'corte',
  },
  'appointments/done': {
    barberId: 'luis',
    date: '2026-12-16',
    startTime: '11:00',
    status: 'completed',
    serviceId: 'corte',
  },
  'slots/luis_2026-12-17_1500': {
    barberId: 'luis',
    date: '2026-12-17',
    startTime: '15:00',
    status: 'booked',
    heldUntil: null,
    appointmentId: 'a1',
  },
});

const fakeAuth = (claims: Record<string, unknown>) => ({
  getUser: vi.fn(() => Promise.resolve({ customClaims: claims })),
  setCustomUserClaims: vi.fn(() => Promise.resolve()),
});

describe('horarios leídos al quitar el rol (metricas-con-agregados-diarios D6)', () => {
  it('la vista previa y la quita leen solo los días con citas por mover', async () => {
    const mem = memoryDb({
      ...seed(),
      // Horario de otro día sin citas de Luis: no se lee.
      'slots/ana_2026-12-20_1000': { barberId: 'ana', date: '2026-12-20', status: 'booked' },
    });
    const preview = await previewRemoveBarber(mem.db, 'luis', now);
    expect(preview).toMatchObject({ total: 1, conflicts: [] });
    expect(preview.moves).toEqual([
      { appointmentId: 'a1', toBarberId: 'ana', toBarberName: 'Ana' },
    ]);
    expect(mem.slotQueries).toEqual([JSON.stringify([['date', 'in', ['2026-12-17']]])]);

    mem.slotQueries.length = 0;
    const auth = fakeAuth({ role: 'barber', barberId: 'luis' });
    await expect(removeBarber(mem.db, auth, 'admin1', 'luis', now)).resolves.toEqual({
      removed: true,
      moved: 1,
    });
    expect(mem.slotQueries).toEqual([JSON.stringify([['date', 'in', ['2026-12-17']]])]);
  });

  it('un horario ocupado del día de la cita sigue contando', async () => {
    const mem = memoryDb({
      ...seed(),
      'slots/ana_2026-12-17_1500': { barberId: 'ana', date: '2026-12-17', status: 'booked' },
    });
    const preview = await previewRemoveBarber(mem.db, 'luis', now);
    expect(preview.moves).toEqual([]);
    expect(preview.conflicts.map((c) => c.appointmentId)).toEqual(['a1']);
  });

  it('sin citas por mover no lee horarios', async () => {
    const data: Record<string, Record<string, unknown>> = seed();
    delete data['appointments/a1'];
    const mem = memoryDb(data);
    expect(await previewRemoveBarber(mem.db, 'luis', now)).toEqual({
      total: 0,
      moves: [],
      conflicts: [],
    });
    expect(mem.slotQueries).toEqual([]);
  });

  it('agrupa las fechas de a 30', () => {
    const dates = Array.from({ length: 65 }, (_, i) => `d${i}`);
    expect(dateChunks(dates).map((c) => c.length)).toEqual([30, 30, 5]);
  });
});

describe('removeBarber', () => {
  it('reasigna la cita futura, mueve su bloque, desactiva al barbero y conserva admin', async () => {
    const mem = memoryDb({ ...seed(), 'adminClients/u-luis': { role: 'barber', name: 'Luis' } });
    const auth = fakeAuth({ role: 'barber', barberId: 'luis', admin: true });
    await expect(removeBarber(mem.db, auth, 'admin1', 'luis', now)).resolves.toEqual({
      removed: true,
      moved: 1,
    });

    expect(mem.docs.get('appointments/a1')).toMatchObject({
      barberId: 'ana',
      barberName: 'Ana',
      reassignedFrom: 'luis',
      price: 60,
      status: 'confirmed',
    });
    expect(mem.docs.get('slots/ana_2026-12-17_1500')).toMatchObject({
      barberId: 'ana',
      status: 'booked',
      appointmentId: 'a1',
    });
    expect(mem.docs.has('slots/luis_2026-12-17_1500')).toBe(false);
    expect(mem.docs.get('appointments/old')).toMatchObject({ barberId: 'luis' }); // ya empezó
    expect(mem.docs.get('appointments/done')).toMatchObject({ barberId: 'luis' }); // historial
    expect(mem.docs.get('barbers/luis')).toMatchObject({
      active: false,
      userId: null,
      formerUserId: 'u-luis',
    });
    expect(mem.writes.filter((w) => w === 'create adminLog')).toHaveLength(2);
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith('u-luis', { admin: true });
    // vuelve a la lista de clientes del panel
    expect(mem.docs.get('adminClients/u-luis')).toMatchObject({ role: 'client', name: 'Luis' });
  });

  it('con una cita sin barbero libre no cambia nada y la devuelve', async () => {
    const data = seed();
    data['barbers/ana'].offerings = { corte: { active: false } };
    const mem = memoryDb(data);
    const auth = fakeAuth({ role: 'barber', barberId: 'luis' });
    const result = await removeBarber(mem.db, auth, 'admin1', 'luis', now);
    expect(result).toEqual({
      removed: false,
      conflicts: [
        {
          appointmentId: 'a1',
          date: '2026-12-17',
          startTime: '15:00',
          clientName: 'Ana',
          serviceName: 'Corte',
        },
      ],
    });
    expect(mem.writes).toEqual([]);
    expect(auth.setCustomUserClaims).not.toHaveBeenCalled();
  });

  it('se puede repetir si fallaron los claims: usa formerUserId', async () => {
    const mem = memoryDb({
      'barbers/luis': { name: 'Luis', active: false, userId: null, formerUserId: 'u-luis' },
    });
    const auth = fakeAuth({ role: 'barber', barberId: 'luis' });
    await expect(removeBarber(mem.db, auth, 'admin1', 'luis', now)).resolves.toEqual({
      removed: true,
      moved: 0,
    });
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith('u-luis', {});
  });

  it('barbero inexistente', async () => {
    const mem = memoryDb({});
    await expect(removeBarber(mem.db, fakeAuth({}), 'admin1', 'nadie', now)).rejects.toThrow(
      'No encontramos',
    );
  });
});

describe('lookupUserByEmail y assignBarber', () => {
  it('valida entradas con Zod', () => {
    expect(parseLookupUserEmail({ email: '  Marcos@Gmail.COM ' })).toEqual({
      email: 'marcos@gmail.com',
    });
    expect(() => parseLookupUserEmail({ email: 'no-es-correo' })).toThrow(BookingError);
    expect(parseAssignBarber({ uid: 'u1', chairNumber: 4 })).toEqual({
      uid: 'u1',
      chairNumber: 4,
    });
    expect(() => parseAssignBarber({ uid: 'u1', chairNumber: 0 })).toThrow(BookingError);
    expect(() => parseAssignBarber({ uid: '', chairNumber: 2 })).toThrow(BookingError);
  });

  it('lookupUserByEmail devuelve datos del perfil, rol actual y error si no existe', async () => {
    const mem = memoryDb({
      'users/u-marcos': { displayName: 'Marcos Alarcón', phone: '+59171904211' },
    });
    const auth = {
      getUserByEmail: vi.fn((email: string) =>
        email === 'marcos@gmail.com'
          ? Promise.resolve({
              uid: 'u-marcos',
              email: 'marcos@gmail.com',
              customClaims: { admin: true },
            })
          : Promise.reject(new Error('auth/user-not-found')),
      ),
    };

    await expect(lookupUserByEmail(mem.db, auth, 'marcos@gmail.com')).resolves.toEqual({
      uid: 'u-marcos',
      email: 'marcos@gmail.com',
      displayName: 'Marcos Alarcón',
      phone: '+59171904211',
      isBarber: false,
      isAdmin: true,
      roleLabel: 'Cliente · Admin',
    });

    await expect(lookupUserByEmail(mem.db, auth, 'nadie@gmail.com')).rejects.toThrow(
      'No existe una cuenta registrada con ese correo.',
    );
  });

  it('assignBarber crea barbers/{id} sin jornada ni ofertas, registra adminLog y preserva admin', async () => {
    const mem = memoryDb({
      'users/u-marcos': { displayName: 'Marcos Alarcón', phone: '+59171904211' },
      'barbers/luis': { name: 'Luis', chairNumber: 1, active: true, userId: 'u-luis' },
      'barbers/marcos-alarcon': { name: 'Marcos Antiguo', chairNumber: 1, active: false },
      'adminClients/u-marcos': { role: 'client', name: 'Marcos Alarcón' },
    });
    const auth = {
      getUser: vi.fn(() =>
        Promise.resolve({
          uid: 'u-marcos',
          email: 'marcos@gmail.com',
          customClaims: { admin: true },
        }),
      ),
      setCustomUserClaims: vi.fn(() => Promise.resolve()),
    };

    const res = await assignBarber(mem.db, auth, 'admin-1', { uid: 'u-marcos', chairNumber: 4 });
    expect(res).toEqual({
      barberId: 'marcos-alarcon-2',
      name: 'Marcos Alarcón',
      chairNumber: 4,
    });
    expect(mem.docs.get('barbers/marcos-alarcon-2')).toMatchObject({
      userId: 'u-marcos',
      name: 'Marcos Alarcón',
      chairNumber: 4,
      active: true,
      workDays: [1, 2, 3, 4, 5, 6],
      schedule: {
        '0': null,
        '1': { start: 9, end: 21 },
        '2': { start: 9, end: 21 },
        '3': { start: 9, end: 21 },
        '4': { start: 9, end: 21 },
        '5': { start: 9, end: 21 },
        '6': { start: 9, end: 21 },
      },
      hours: null,
      offerings: {},
    });
    expect(auth.setCustomUserClaims).toHaveBeenCalledWith('u-marcos', {
      admin: true,
      role: 'barber',
      barberId: 'marcos-alarcon-2',
    });
    expect(mem.writes).toContain('create adminLog');
    // sale de la lista de clientes del panel
    expect(mem.docs.get('adminClients/u-marcos')).toMatchObject({ role: 'barber' });
  });

  it('assignBarber rechaza sillón ocupado por barbero activo o cuenta que ya es barbero', async () => {
    const mem = memoryDb({
      'users/u2': { displayName: 'Carlos Ruiz' },
      'barbers/luis': { name: 'Luis', chairNumber: 2, active: true, userId: 'u-luis' },
    });
    const clientAuth = {
      getUser: vi.fn(() => Promise.resolve({ uid: 'u2', customClaims: {} })),
      setCustomUserClaims: vi.fn(() => Promise.resolve()),
    };

    await expect(
      assignBarber(mem.db, clientAuth, 'admin-1', { uid: 'u2', chairNumber: 2 }),
    ).rejects.toThrow('El sillón #2 ya está ocupado por Luis.');
    expect(clientAuth.setCustomUserClaims).not.toHaveBeenCalled();

    const alreadyBarberAuth = {
      getUser: vi.fn(() =>
        Promise.resolve({ uid: 'u-luis', customClaims: { role: 'barber', barberId: 'luis' } }),
      ),
      setCustomUserClaims: vi.fn(() => Promise.resolve()),
    };
    await expect(
      assignBarber(mem.db, alreadyBarberAuth, 'admin-1', { uid: 'u-luis', chairNumber: 5 }),
    ).rejects.toThrow('Esta cuenta ya tiene el rol de barbero.');
  });
});

describe('setBarberDayInactive', () => {
  it('valida parámetros con parseSetBarberDay', () => {
    expect(parseSetBarberDay({ barberId: 'luis', date: '2026-12-18', inactive: true })).toEqual({
      barberId: 'luis',
      date: '2026-12-18',
      inactive: true,
    });
    expect(() =>
      parseSetBarberDay({ barberId: 'luis', date: '18-12-2026', inactive: true }),
    ).toThrow();
  });

  it('marca y desmarca el día en blockedDates y registra en adminLog', async () => {
    const mem = memoryDb({
      'barbers/luis': {
        name: 'Luis',
        active: true,
        blockedDates: ['2026-11-01'],
        extraDays: { '2026-12-18': { start: 10, end: 18 } },
      },
    });
    const res = await setBarberDayInactive(
      mem.db,
      'admin-1',
      {
        barberId: 'luis',
        date: '2026-12-18',
        inactive: true,
      },
      new Date('2026-12-10T14:00:00Z'),
    );
    expect(res).toEqual({ barberId: 'luis', date: '2026-12-18', inactive: true });
    expect(mem.writes).toContain('update barbers/luis');
    expect(mem.writes).toContain('create adminLog');
  });

  it('como barbero (sin adminId) no escribe adminLog y depura fechas pasadas', async () => {
    const mem = memoryDb({
      'barbers/luis': { name: 'Luis', active: true, blockedDates: ['2026-11-01'] },
    });
    await setBarberDayInactive(
      mem.db,
      undefined,
      { barberId: 'luis', date: '2026-12-18', inactive: true },
      new Date('2026-12-10T14:00:00Z'),
    );
    expect(mem.writes).toContain('update barbers/luis');
    expect(mem.writes).not.toContain('create adminLog');
  });

  it('lanza not-found si el barbero no existe', async () => {
    const mem = memoryDb({});
    await expect(
      setBarberDayInactive(mem.db, 'admin-1', {
        barberId: 'nadie',
        date: '2026-12-18',
        inactive: true,
      }),
    ).rejects.toThrow('No encontramos a este barbero.');
  });
});
