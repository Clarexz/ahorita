import type { Countdown } from '../events';
import {
  apartNote,
  firstSpecial,
  plannedValue,
  showAfterVisitPrompt,
  specialLine,
  togetherNote,
} from '../nextTime';

const cd = (extra: Partial<Countdown>): Countdown => ({
  key: 'k',
  kind: 'monthiversary',
  title: 'Mesario',
  emoji: null,
  date: '2027-01-14',
  daysUntil: 28,
  eventId: null,
  recurring: true,
  ...extra,
});

describe('nextTime', () => {
  it('plannedValue', () => {
    expect(plannedValue(0)).toBe('Hoy');
    expect(plannedValue(1)).toBe('Mañana');
    expect(plannedValue(12)).toBe('12 días');
  });
  it('togetherNote', () => {
    expect(togetherNote(7, 3)).toBe('de 7 · les quedan 3 días');
    expect(togetherNote(7, 1)).toBe('de 7 · les queda 1 día');
    expect(togetherNote(7, 0)).toBe('Último día juntos');
    expect(togetherNote(null, null)).toBe('Hasta nuevo aviso');
  });
  it('apartNote', () => {
    expect(apartNote(12)).toBe('Llevan 12 días sin verse.');
    expect(apartNote(1)).toBe('Llevan 1 día sin verse.');
    expect(apartNote(null)).toMatch(/primera visita/);
  });
  it('specialLine y firstSpecial', () => {
    expect(specialLine(cd({}))).toBe('Mesario en 28 días');
    expect(specialLine(cd({ daysUntil: 1 }))).toBe('Mesario mañana');
    expect(specialLine(cd({ daysUntil: 0 }))).toBe('Mesario hoy');
    const v = cd({ kind: 'visit', key: 'visit:1' });
    expect(firstSpecial([v, cd({})])?.title).toBe('Mesario');
    expect(firstSpecial([v])).toBeNull();
  });
  it('showAfterVisitPrompt', () => {
    const v = { id: 'v1', start_date: '2026-12-10', end_date: '2026-12-18' };
    expect(showAfterVisitPrompt(null, [], [])).toBe(false);
    expect(showAfterVisitPrompt(v, [], [])).toBe(true);
    expect(showAfterVisitPrompt(v, ['v1'], [])).toBe(false);
    expect(showAfterVisitPrompt(v, [], ['2026-12-12'])).toBe(false);
    expect(showAfterVisitPrompt(v, [], ['2026-12-19', '2026-12-09'])).toBe(true);
  });
});
