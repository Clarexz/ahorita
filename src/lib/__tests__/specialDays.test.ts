import { addDays } from '../dates';
import { dayMilestone } from '../dayMilestone';
import { digitTurns, isSpecialDayCount } from '../specialDays';

describe('isSpecialDayCount', () => {
  it.each([100, 200, 300, 1000, 1100, 2500])('%i es redondo', (n) => {
    expect(isSpecialDayCount(n)).toBe(true);
  });
  it.each([111, 333, 777, 1111, 11111])('%i repite la misma cifra', (n) => {
    expect(isSpecialDayCount(n)).toBe(true);
  });
  it.each([123, 789, 321, 210, 1234, 4321])('%i es escalera', (n) => {
    expect(isSpecialDayCount(n)).toBe(true);
  });
  it.each([1212, 1313, 2020])('%i es un par repetido', (n) => {
    expect(isSpecialDayCount(n)).toBe(true);
  });
  // Las capicúas (1221) no cuentan: lo decidió el usuario.
  it.each([0, 1, 10, 11, 12, 77, 99, 101, 124, 135, 499, 1221, 1284, 1232, 12123])(
    '%i es un día normal',
    (n) => {
      expect(isSpecialDayCount(n)).toBe(false);
    },
  );
  it('no truena con números raros', () => {
    for (const n of [-100, 100.5, Number.NaN, Infinity]) expect(isSpecialDayCount(n)).toBe(false);
  });
  it('todo hito que abre el festejo también se resalta', () => {
    let milestones = 0;
    for (let n = 1; n <= 12_000; n++) {
      if (dayMilestone(n, addDays('2026-01-01', n)) === null) continue;
      milestones++;
      expect(isSpecialDayCount(n)).toBe(true);
    }
    expect(milestones).toBeGreaterThan(20);
  });
});

it('digitTurns: una pieza por cifra y la coma no gasta turno', () => {
  expect(digitTurns('111')).toEqual(['1', '1', '1']);
  expect(digitTurns('1,234')).toEqual(['1,', '2', '3', '4']);
});
