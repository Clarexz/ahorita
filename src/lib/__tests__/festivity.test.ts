import { festivityFor, type FestivityInput } from '../festivity';

const base: FestivityInput = {
  anniversary: '2023-02-22',
  today: '2026-12-22',
  visits: [],
  streak: { current: 11, best: 11 },
  previousRecord: 10,
};

describe('festivityFor', () => {
  it('mesario: meses totales y su tarjeta', () => {
    const f = festivityFor('monthiversary', base);
    expect([f?.big, f?.left, f?.right, f?.line]).toEqual([46, 'meses', 'juntos', 'Feliz mesario']);
    expect(f?.share).toEqual({ kind: 'monthiversary', months: 46, days: 1400 });
  });
  it('aniversario: singular', () => {
    const f = festivityFor('anniversary', { ...base, anniversary: '2025-12-22' });
    expect([f?.big, f?.left, f?.confetti]).toEqual([1, 'año', 'hearts']);
  });
  it('récord: solo si la racha de hoy es la mejor', () => {
    expect(festivityFor('record', base)?.line).toBe('Nuevo récord, antes 10');
    expect(festivityFor('record', { ...base, previousRecord: 50 })?.line).toBe('Nuevo récord');
    expect(festivityFor('record', { ...base, streak: { current: 3, best: 11 } })).toBeNull();
    expect(festivityFor('record', { ...base, streak: null })).toBeNull();
  });
  it('día de verse sin espera conocida', () => {
    const visits = [{ id: 'v', start_date: '2026-12-22', end_date: null }];
    const f = festivityFor('visit', { ...base, visits });
    expect([f?.big, f?.line]).toEqual(['Hoy', 'Por fin']);
  });
  it('sin nada que festejar', () => {
    const none = { ...base, anniversary: null };
    for (const kind of ['days', 'visit', 'anniversary', 'monthiversary'] as const) {
      expect(festivityFor(kind, none)).toBeNull();
    }
  });
});
