import { streakRiskReminder } from '../streakReminder';

const base = {
  today: '2026-11-04',
  repair_day: '2026-11-03',
  repair_mine_done: false,
  repairs_left: 3,
  current: 10,
};
const at = (h: number, m = 0) => new Date(2026, 10, 4, h, m);

describe('streakRiskReminder', () => {
  it('avisa a las 6 de la tarde si me falta la de ayer', () => {
    const r = streakRiskReminder(base, at(9));
    expect(r).toEqual({
      id: 'streak-risk-2026-11-04',
      date: at(18),
      title: 'Su racha de 10 días está en riesgo',
      body: 'Contesta la de ayer antes de medianoche para salvarla.',
      url: '/question?day=2026-11-03',
    });
  });

  it('pasadas las 6 avisa a las 9 y pasadas las 9 ya no', () => {
    expect(streakRiskReminder(base, at(18, 30))?.date).toEqual(at(21));
    expect(streakRiskReminder(base, at(21, 5))).toBeNull();
  });

  it('no avisa si ya hice mi parte, no hay día pendiente, sin cupo o en otro día', () => {
    expect(streakRiskReminder({ ...base, repair_mine_done: true }, at(9))).toBeNull();
    expect(streakRiskReminder({ ...base, repair_day: null }, at(9))).toBeNull();
    expect(streakRiskReminder({ ...base, repairs_left: 0 }, at(9))).toBeNull();
    expect(streakRiskReminder({ ...base, today: '2026-11-05' }, at(9))).toBeNull();
    expect(streakRiskReminder(null, at(9))).toBeNull();
  });

  it('singular', () => {
    expect(streakRiskReminder({ ...base, current: 1 }, at(9))?.title).toBe(
      'Su racha de 1 día está en riesgo',
    );
  });
});
