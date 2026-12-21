import { describe, expect, it, vi } from 'vitest';

vi.mock('@/config/firestore', () => ({ db: {} }));
const {
  blocksForDuration,
  blockStarts,
  bookingDays,
  dayAvailability,
  forConsecutiveBlocks,
  hoursOn,
  hoursOnDate,
  isSlotTaken,
  weekAvailability,
  workHours,
  workingWeekdays,
} = await import('./availabilityService');

// Lunes 23 nov 2026, 15:30 local.
const now = new Date(2026, 10, 23, 15, 30);
const afternoon = { shift: 'afternoon' as const, workDays: [1, 2, 3, 4, 5, 6] };

describe('bookingDays', () => {
  it('hoy y los 9 siguientes (10 días), cruzando de mes y excluyendo el día 11', () => {
    const days = bookingDays(new Date(2026, 10, 28, 10));
    expect(days).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
    ]);
    expect(days).not.toContain('2026-12-08');
  });
});

describe('blockStarts', () => {
  it('mañana 09–13 y tarde 14–20', () => {
    expect(blockStarts('morning')).toEqual(['09:00', '10:00', '11:00', '12:00', '13:00']);
    expect(blockStarts('afternoon')).toEqual([
      '14:00',
      '15:00',
      '16:00',
      '17:00',
      '18:00',
      '19:00',
      '20:00',
    ]);
  });
});

describe('horario por día (horario-por-dia)', () => {
  const luis = {
    schedule: {
      '0': null,
      '1': { start: 10, end: 14 },
      '2': { start: 10, end: 20 },
      '3': null,
    },
  };

  it('bloques del día; un día sin horario descansa', () => {
    expect(blockStarts(luis, 1)).toEqual(['10:00', '11:00', '12:00', '13:00']);
    expect(blockStarts(luis, 2)).toHaveLength(10);
    expect(blockStarts(luis, 3)).toEqual([]);
    expect(blockStarts(luis, 5)).toEqual([]);
    expect(workingWeekdays(luis)).toEqual([1, 2]);
    expect(workingWeekdays({ schedule: { '0': { start: 14, end: 19 } } })).toEqual([0]);
  });

  it('sin schedule: horario único o turno en sus días, domingo cerrado', () => {
    const old = { shift: 'afternoon' as const, hours: { start: 9, end: 12 }, workDays: [1, 6] };
    expect(blockStarts(old, 6)).toEqual(['09:00', '10:00', '11:00']);
    expect(blockStarts(old, 2)).toEqual([]);
    expect(hoursOn(old, 0)).toBeNull();
    expect(blockStarts({ shift: 'morning', workDays: [1] }, 1)).toHaveLength(5);
    expect(workHours({ hours: { start: 9, end: 21 } })).toEqual({ start: 9, end: 21 });
  });

  it('día extra: una fecha de descanso habilitada usa su horario (dia-extra-barbero)', () => {
    const tuesday = new Date(2026, 10, 24, 8, 0);
    const extra = { ...luis, extraDays: { '2026-11-25': { start: 12, end: 14 } } };
    const day = dayAvailability(extra, '2026-11-25', new Set(), tuesday);
    expect(day.workable).toBe(true);
    expect(day.blocks.map((b) => b.startTime)).toEqual(['12:00', '13:00']);
    expect(hoursOnDate(extra, '2026-12-02')).toBeNull();
    expect(dayAvailability(luis, '2026-11-25', new Set(), tuesday).workable).toBe(false);
  });

  it('domingo reservable si el barbero atiende ese día', () => {
    // Domingo 29 nov 2026, 10:00.
    const sunday = new Date(2026, 10, 29, 10, 0);
    const marco = { schedule: { '0': { start: 14, end: 19 } } };
    const day = dayAvailability(marco, '2026-11-29', new Set(['15:00']), sunday);
    expect(day.workable).toBe(true);
    expect(day.blocks.map((b) => b.startTime)).toEqual([
      '14:00',
      '15:00',
      '16:00',
      '17:00',
      '18:00',
    ]);
    expect(day.freeCount).toBe(4);
    expect(dayAvailability(luis, '2026-11-29', new Set(), sunday).workable).toBe(false);
  });
});

describe('isSlotTaken', () => {
  it('reservado y walk-in siempre ocupados; retención solo si está vigente', () => {
    expect(isSlotTaken({ status: 'booked', heldUntil: null }, now)).toBe(true);
    expect(isSlotTaken({ status: 'walk_in', heldUntil: null }, now)).toBe(true);
    expect(isSlotTaken({ status: 'blocked', heldUntil: null }, now)).toBe(true);
    expect(isSlotTaken({ status: 'held', heldUntil: new Date(now.getTime() + 60_000) }, now)).toBe(
      true,
    );
    expect(isSlotTaken({ status: 'held', heldUntil: new Date(now.getTime() - 1) }, now)).toBe(
      false,
    );
    expect(isSlotTaken({ status: 'held', heldUntil: null }, now)).toBe(false);
  });
});

describe('dayAvailability', () => {
  it('hoy muestra las horas que ya pasaron deshabilitadas y no las cuenta', () => {
    const day = dayAvailability(afternoon, '2026-11-23', new Set(), now);
    expect(day.blocks.map((b) => `${b.startTime}:${b.state}`)).toEqual([
      '14:00:past',
      '15:00:past',
      '16:00:free',
      '17:00:free',
      '18:00:free',
      '19:00:free',
      '20:00:free',
    ]);
    expect(day.freeCount).toBe(5);
  });

  it('bloque en curso libre para "Reservar ahora" solo hasta el minuto 14:59 en Bolivia (UTC−4)', () => {
    const morning = { shift: 'morning' as const, workDays: [1, 2, 3, 4, 5, 6] };
    // 12:14:59 en Bolivia = 16:14:59 UTC (independiente de la zona del dispositivo).
    const beforeCutoff = new Date(Date.UTC(2026, 10, 23, 16, 14, 59));
    expect(dayAvailability(morning, '2026-11-23', new Set(), beforeCutoff).current).toBe('12:00');
    expect(
      dayAvailability(morning, '2026-11-23', new Set(['12:00']), beforeCutoff).current,
    ).toBeNull();
    // 12:15:00 en Bolivia = 16:15:00 UTC → deja de ofrecerse y queda como pasado.
    const atCutoff = new Date(Date.UTC(2026, 10, 23, 16, 15, 0));
    const afterDay = dayAvailability(morning, '2026-11-23', new Set(), atCutoff);
    expect(afterDay.current).toBeNull();
    expect(afterDay.blocks.find((b) => b.startTime === '12:00')?.state).toBe('past');
    // Otro día nunca tiene bloque en curso.
    expect(dayAvailability(morning, '2026-11-24', new Set(), beforeCutoff).current).toBeNull();
  });

  it('marca ocupados y los descuenta de los cupos', () => {
    const day = dayAvailability(afternoon, '2026-11-24', new Set(['14:00', '20:00']), now);
    expect(day.blocks).toHaveLength(7);
    expect(day.blocks[0]).toEqual({ startTime: '14:00', state: 'taken' });
    expect(day.freeCount).toBe(5);
  });

  it('domingo, día no laborable y fecha bloqueada sin cupos', () => {
    expect(dayAvailability(afternoon, '2026-11-29', new Set(), now)).toMatchObject({
      workable: false,
      freeCount: 0,
    });
    const tuesdayOff = { ...afternoon, workDays: [1, 3, 4, 5, 6] };
    expect(dayAvailability(tuesdayOff, '2026-11-24', new Set(), now).workable).toBe(false);
    const blocked = { ...afternoon, blockedDates: ['2026-11-25'] };
    expect(dayAvailability(blocked, '2026-11-25', new Set(), now).workable).toBe(false);
  });

  it('las horas con bloqueo recurrente quedan ocupadas', () => {
    const withRule = {
      ...afternoon,
      blockRules: [{ reason: 'Almuerzo', weekdays: [2], times: ['14:00', '15:00'] }],
    };
    const tuesday = dayAvailability(withRule, '2026-11-24', new Set(), now);
    expect(tuesday.blocks.slice(0, 3).map((b) => b.state)).toEqual(['taken', 'taken', 'free']);
    expect(tuesday.freeCount).toBe(5);
    expect(dayAvailability(withRule, '2026-11-25', new Set(), now).freeCount).toBe(7);
  });

  it('turno de mañana ya terminado hoy: laborable pero sin cupos', () => {
    const day = dayAvailability({ ...afternoon, shift: 'morning' }, '2026-11-23', new Set(), now);
    expect(day).toMatchObject({ workable: true, freeCount: 0 });
    expect(day.blocks.every((b) => b.state === 'past')).toBe(true);
  });
});

describe('weekAvailability', () => {
  it('aplica los slots al día correcto e ignora retenciones vencidas', () => {
    const week = weekAvailability(
      afternoon,
      [
        { date: '2026-11-24', startTime: '15:00', status: 'booked', heldUntil: null },
        { date: '2026-11-24', startTime: '16:00', status: 'held', heldUntil: new Date(0) },
      ],
      now,
    );
    expect(week).toHaveLength(10);
    const tuesday = week[1];
    expect(tuesday.blocks.find((b) => b.startTime === '15:00')?.state).toBe('taken');
    expect(tuesday.blocks.find((b) => b.startTime === '16:00')?.state).toBe('free');
  });

  it('filtra horas sin bloques consecutivos suficientes para servicios largos', () => {
    expect(blocksForDuration(120)).toBe(2);
    expect(blocksForDuration(150)).toBe(3);
    const week = weekAvailability(
      afternoon,
      [{ date: '2026-11-24', startTime: '17:00', status: 'booked', heldUntil: null }],
      now,
    );
    const twoHour = forConsecutiveBlocks(week, 2)[1];
    // 16:00 no sirve (17:00 ocupado) y 20:00 no sirve (fin de jornada 21:00)
    expect(twoHour.blocks.find((b) => b.startTime === '14:00')?.state).toBe('free');
    expect(twoHour.blocks.find((b) => b.startTime === '15:00')?.state).toBe('free');
    expect(twoHour.blocks.find((b) => b.startTime === '16:00')?.state).toBe('taken');
    expect(twoHour.blocks.find((b) => b.startTime === '20:00')?.state).toBe('taken');
  });
});
