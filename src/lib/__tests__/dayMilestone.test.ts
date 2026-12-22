import { dayMilestone } from '../dayMilestone';

describe('dayMilestone', () => {
  it.each([100, 1000, 1111, 1500])('%i es hito', (n) => {
    expect(dayMilestone(n, '2026-12-22')).toBe(n);
  });

  it.each([0, 1, 99, 101, 1407, 1.5])('%s no es hito', (n) => {
    expect(dayMilestone(n, '2026-12-22')).toBeNull();
  });

  it('tolera una fecha inválida', () => {
    expect(dayMilestone(100, 'nada')).toBeNull();
  });
});
