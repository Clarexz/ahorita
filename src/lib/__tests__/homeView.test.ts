import {
  distanceRowValue,
  heroFontSize,
  homeHero,
  listsRowValue,
  loveRowValue,
  phaseGap,
  specialRow,
} from '../homeView';

const short = (iso: string) => `[${iso}]`;
const visit = {
  id: 'v',
  start_date: '2027-01-03',
  end_date: '2027-01-09',
  title: 'Vacaciones',
  emoji: '💋',
  place: 'Guadalajara',
};

describe('homeHero', () => {
  it('esperando', () => {
    expect(homeHero({ phase: 'planned', visit, daysUntil: 12, lastEnd: null }, short)).toEqual({
      before: 'Faltan',
      value: '12 días',
      title: '💋 Vacaciones',
      note: '[2027-01-03] · Guadalajara',
    });
    const plain = { ...visit, title: null, emoji: null, place: ' ' };
    expect(
      homeHero({ phase: 'planned', visit: plain, daysUntil: 1, lastEnd: null }, short),
    ).toEqual({ before: 'Se ven', value: 'Mañana', title: null, note: '[2027-01-03]' });
  });

  it('el día que se ven, juntos y hasta nuevo aviso', () => {
    const at = (day: number, totalDays: number | null, daysLeft: number | null) =>
      homeHero({ phase: 'together', visit, day, totalDays, daysLeft }, short);
    expect(at(1, 7, 6)).toMatchObject({ before: 'Hoy se ven', value: 'Día 1' });
    expect(at(3, 7, 4)).toMatchObject({
      before: 'Juntos',
      value: 'Día 3',
      note: 'de 7 · les quedan 4 días · Guadalajara',
    });
    expect(at(7, 7, 0).note).toBe('Último día juntos · Guadalajara');
    expect(at(40, null, null).note).toBe('Hasta nuevo aviso · Guadalajara');
  });

  it('sin visita', () => {
    expect(homeHero(null, short)).toMatchObject({
      before: null,
      value: '¿Cuándo se vuelven a ver?',
    });
    expect(homeHero({ phase: 'apart', last: visit, daysSince: 12 }, short).note).toBe(
      'Llevan 12 días sin verse.',
    );
  });
});

it('heroFontSize: se achica solo si no cabe', () => {
  expect(heroFontSize('12 días', 320, 76)).toBe(76);
  expect(heroFontSize('340 días', 280, 76)).toBe(71);
  expect(heroFontSize('1,240 días', 280, 76)).toBeLessThan(60);
});

it('phaseGap', () => {
  expect(phaseGap({ phase: 'together', visit, day: 1, totalDays: 7, daysLeft: 6 })).toBe(7);
  expect(phaseGap({ phase: 'planned', visit, daysUntil: 12, lastEnd: null })).toBe(15);
  expect(phaseGap({ phase: 'apart', last: null, daysSince: null })).toBe(37);
  expect(phaseGap(null)).toBe(37);
});

describe('renglones', () => {
  it('distancia', () => {
    const v = (kind: 'both' | 'only_me' | 'only_partner' | 'none', together = false) =>
      distanceRowValue({ kind, together, kmText: '704 km' }, 'Ale');
    expect(v('both')).toBe('704 km');
    expect(v('both', true)).toBe('Aquí mismo');
    expect(v('only_me')).toBe('Falta Ale');
    expect(v('only_partner')).toBe('Activa la tuya');
    expect(v('none')).toBe('Actívenla');
  });

  it('listas', () => {
    const l = (title: string, itemCount: number, doneCount: number) => ({
      id: title,
      title,
      itemCount,
      doneCount,
      created_at: '2026-10-01',
      updated_at: '2026-10-01',
    });
    expect(listsRowValue([])).toBe('Crear una');
    expect(listsRowValue([l('Viaje', 3, 3), l('Súper', 5, 4)])).toBe('Súper, 1 pendiente');
    expect(listsRowValue([l('Viaje', 0, 0)])).toBe('Viaje, vacía');
    expect(listsRowValue([l('Viaje', 3, 3)])).toBe('Todo tachado');
  });

  it('lenguajes y fecha especial', () => {
    expect(loveRowValue({ state: 'only_partner', mine: null, partner: 'x' }, 'Ale')).toBe(
      'Haz el tuyo',
    );
    expect(specialRow({ title: 'Mesario', emoji: null, daysUntil: 28 })).toEqual({
      label: 'Mesario',
      value: 'en 28 días',
    });
    expect(specialRow({ title: 'Boda', emoji: '💍', daysUntil: 1 })).toEqual({
      label: '💍 Boda',
      value: 'mañana',
    });
  });
});
