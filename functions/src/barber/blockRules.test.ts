import { describe, expect, it } from 'vitest';
import { applyBlockRule, parseBlockRule, ruleForDate, type BlockRuleInput } from './blockRules.js';

const barber = { shift: 'afternoon' as const, workDays: [1, 2, 3, 4, 5, 6] };
const input = (over: Partial<BlockRuleInput> = {}): BlockRuleInput => ({
  reason: 'Almuerzo',
  weekdays: [1, 2, 3, 4, 5],
  times: ['14:00'],
  previousReason: null,
  ...over,
});

describe('parseBlockRule', () => {
  it('normaliza motivo, días y horas', () => {
    expect(
      parseBlockRule({
        reason: '  Almuerzo  largo ',
        weekdays: [2, 1, 1],
        times: ['15:00', '14:00'],
      }),
    ).toEqual({
      reason: 'Almuerzo largo',
      weekdays: [1, 2],
      times: ['14:00', '15:00'],
      previousReason: null,
    });
  });
  it('rechaza datos inválidos', () => {
    expect(parseBlockRule({ reason: 'Al', weekdays: [1], times: ['14:00'] })).toBeNull();
    expect(parseBlockRule({ reason: 'Almuerzo', weekdays: [7], times: ['14:00'] })).toBeNull();
    expect(parseBlockRule({ reason: 'Almuerzo', weekdays: [1], times: ['14:30'] })).toBeNull();
    expect(parseBlockRule(null)).toBeNull();
  });
});

describe('applyBlockRule', () => {
  it('agrega y reemplaza el motivo', () => {
    const first = applyBlockRule(barber, input());
    expect(first).toEqual({
      rules: [{ reason: 'Almuerzo', weekdays: [1, 2, 3, 4, 5], times: ['14:00'] }],
    });
    const rules = 'rules' in first ? first.rules : [];
    const edited = applyBlockRule(
      { ...barber, blockRules: rules },
      input({ reason: 'almuerzo', times: ['15:00'] }),
    );
    expect(edited).toEqual({
      rules: [{ reason: 'almuerzo', weekdays: [1, 2, 3, 4, 5], times: ['15:00'] }],
    });
  });
  it('sin horas o sin días elimina el motivo', () => {
    const blockRules = [{ reason: 'Almuerzo', weekdays: [1], times: ['14:00'] }];
    expect(applyBlockRule({ ...barber, blockRules }, input({ times: [] }))).toEqual({ rules: [] });
  });
  it('renombra con previousReason', () => {
    const blockRules = [{ reason: 'Almuerzo', weekdays: [1], times: ['14:00'] }];
    expect(
      applyBlockRule(
        { ...barber, blockRules },
        input({ reason: 'Comida', previousReason: 'Almuerzo' }),
      ),
    ).toEqual({ rules: [{ reason: 'Comida', weekdays: [1, 2, 3, 4, 5], times: ['14:00'] }] });
  });
  it('con horario por día: domingo permitido y horas de alguno de los días elegidos', () => {
    const weekly = {
      schedule: {
        '0': { start: 14, end: 19 },
        '1': { start: 10, end: 14 },
        '2': { start: 10, end: 20 },
      },
    };
    expect(applyBlockRule(weekly, input({ weekdays: [0, 1], times: ['10:00', '18:00'] }))).toEqual({
      rules: [{ reason: 'Almuerzo', weekdays: [0, 1], times: ['10:00', '18:00'] }],
    });
    expect(applyBlockRule(weekly, input({ weekdays: [1], times: ['18:00'] }))).toEqual({
      error: 'Esa hora no es de tu horario.',
    });
    expect(applyBlockRule(weekly, input({ weekdays: [3], times: ['14:00'] }))).toEqual({
      error: 'Elegiste un día que no trabajas.',
    });
  });
  it('rechaza cruces, días no trabajados, horas fuera de turno y más de 10', () => {
    const blockRules = [{ reason: 'Médico', weekdays: [3], times: ['14:00'] }];
    expect(applyBlockRule({ ...barber, blockRules }, input())).toEqual({
      error: 'Las 14:00 ya las bloqueaste para Médico.',
    });
    expect(applyBlockRule({ ...barber, workDays: [1, 2] }, input())).toMatchObject({
      error: /no trabajas/,
    });
    expect(applyBlockRule(barber, input({ times: ['10:00'] }))).toEqual({
      error: 'Esa hora no es de tu horario.',
    });
    const many = Array.from({ length: 10 }, (_, i) => ({
      reason: `Motivo ${i}`,
      weekdays: [i < 7 ? 6 : 5],
      times: [`${14 + (i % 7)}:00`],
    }));
    expect(applyBlockRule({ ...barber, blockRules: many }, input({ weekdays: [1] }))).toMatchObject(
      {
        error: /hasta 10/,
      },
    );
  });
});

describe('ruleForDate', () => {
  it('encuentra el motivo por día de la semana', () => {
    const rules = [{ reason: 'Almuerzo', weekdays: [2], times: ['14:00'] }];
    expect(ruleForDate(rules, '2026-11-24', '14:00')?.reason).toBe('Almuerzo'); // martes
    expect(ruleForDate(rules, '2026-11-25', '14:00')).toBeNull();
    expect(ruleForDate(undefined, '2026-11-24', '14:00')).toBeNull();
  });
});
