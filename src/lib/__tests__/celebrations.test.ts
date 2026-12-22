import {
  datedCelebrations,
  decideCelebration,
  milestoneToday,
  parseCelebrationMemory,
  reunionToday,
  trackRecord,
  type Celebration,
  type CelebrationMemory,
} from '../celebrations';
import { addDays } from '../dates';

const TODAY = '2026-12-22';
const visit = (start_date: string, end_date: string | null) => ({
  id: start_date,
  start_date,
  end_date,
});

describe('milestoneToday', () => {
  it.each([100, 1000, 1111, 1500])('%i días es hito', (n) => {
    expect(milestoneToday(addDays(TODAY, 1 - n), TODAY, 'days')).toBe(n);
  });
  it.each([1, 99, 101, 1407])('%i días no es hito', (n) => {
    expect(milestoneToday(addDays(TODAY, 1 - n), TODAY, 'days')).toBeNull();
  });
  it('aniversario y mesario no se enciman', () => {
    expect(milestoneToday('2023-12-22', TODAY, 'anniversary')).toBe(3);
    expect(milestoneToday('2023-12-22', TODAY, 'monthiversary')).toBeNull();
    expect(milestoneToday('2023-02-22', TODAY, 'monthiversary')).toBe(46);
  });
  it('un 31 cae en el último día del mes corto', () => {
    expect(milestoneToday('2026-01-31', '2026-02-28', 'monthiversary')).toBe(1);
  });
  it.each([null, undefined, 'nada', TODAY, '2027-01-01'])('sin nada que contar: %s', (start) => {
    expect(milestoneToday(start, TODAY, 'anniversary')).toBeNull();
  });
});

describe('reunionToday', () => {
  it('cuenta la espera desde la última despedida', () => {
    const visits = [
      visit(TODAY, null),
      visit('2026-01-01', '2026-01-04'),
      visit('2026-11-01', '2026-11-11'),
    ];
    expect(reunionToday(visits, TODAY)).toEqual({ start: TODAY, waited: 41 });
  });
  it('la primera visita no tiene espera', () => {
    expect(reunionToday([visit(TODAY, TODAY)], TODAY)).toEqual({ start: TODAY, waited: null });
  });
  it('ni el segundo día ni la víspera', () => {
    expect(reunionToday([visit('2026-12-21', null)], TODAY)).toBeNull();
    expect(reunionToday([visit('2026-12-23', null)], TODAY)).toBeNull();
  });
});

describe('trackRecord', () => {
  const run = (steps: [number, number][]) => {
    let state: ReturnType<typeof trackRecord>['state'] | null = null;
    return steps.map(([current, best]) => {
      const r = trackRecord(state, { current, best });
      state = r.state;
      return r.broke;
    });
  };
  it('solo el día que supera la marca, y otra vez tras perderla', () => {
    expect(
      run([
        [9, 10],
        [10, 10],
        [11, 11],
        [12, 12],
        [0, 12],
        [12, 12],
        [13, 13],
      ]),
    ).toEqual([
      null,
      null,
      { days: 11, previous: 10 },
      null,
      null,
      null,
      { days: 13, previous: 12 },
    ]);
  });
  it('sin saber la marca anterior (recién instalada o primera racha) no festeja', () => {
    expect(
      run([
        [12, 12],
        [13, 13],
      ]),
    ).toEqual([null, null]);
    expect(
      run([
        [0, 0],
        [1, 1],
        [2, 2],
      ]),
    ).toEqual([null, null, null]);
  });
  it('la caché vieja no repite el festejo', () => {
    expect(
      run([
        [9, 10],
        [11, 11],
        [9, 10],
        [11, 11],
        [12, 12],
      ]).filter(Boolean),
    ).toHaveLength(1);
  });
});

describe('decideCelebration', () => {
  const empty: CelebrationMemory = { coupleId: 'c1', record: null, shown: null };
  const days: Celebration = { kind: 'days', id: '1000' };
  const month: Celebration = { kind: 'monthiversary', id: '46' };
  const decide = (
    memory: CelebrationMemory,
    dated: Celebration[],
    streak: { current: number; best: number } | null = null,
    today = TODAY,
  ) => decideCelebration(memory, { today, dated, streak });

  it('el orden es verse, aniversario, días, récord y mesario', () => {
    const dated = datedCelebrations({
      anniversary: '2023-12-22',
      visits: [visit(TODAY, null)],
      today: TODAY,
    });
    expect(dated.map((c) => c.kind)).toEqual(['visit', 'anniversary']);
    expect(decide(empty, [...dated].reverse()).show?.kind).toBe('visit');
    const target = { ...empty, record: { best: 10, riding: false } };
    const eleven = { current: 11, best: 11 };
    expect(decide(target, [month], eleven).show).toEqual({
      kind: 'record',
      id: '11',
      previous: 10,
    });
    expect(decide(target, [month, days], eleven).show?.kind).toBe('days');
  });

  it('una vez al día, y el que perdió no queda pendiente', () => {
    const target = { ...empty, record: { best: 10, riding: false } };
    const first = decide(target, [days], { current: 11, best: 11 });
    expect(first.show?.kind).toBe('days');
    const again = decide(first.memory, [days, month], { current: 11, best: 11 });
    expect(again.show).toBeNull();
    expect(decide(again.memory, [], { current: 12, best: 12 }, '2026-12-23').show).toBeNull();
  });

  it('más tarde solo sale uno más importante', () => {
    const { memory } = decide(empty, [days]);
    expect(decide(memory, [days, { kind: 'visit', id: TODAY }]).show?.kind).toBe('visit');
  });

  it('sin racha conocida conserva la marca', () => {
    const target = { ...empty, record: { best: 10, riding: false } };
    expect(decide(target, []).memory.record).toEqual(target.record);
  });
});

describe('parseCelebrationMemory', () => {
  const memory: CelebrationMemory = {
    coupleId: 'c1',
    record: { best: 10, riding: true },
    shown: { date: TODAY, kind: 'visit', id: TODAY },
  };
  it('ida y vuelta', () => {
    expect(parseCelebrationMemory(JSON.stringify(memory), 'c1')).toEqual(memory);
  });
  it('de otra pareja, rota o a medias', () => {
    const empty = { coupleId: 'c1', record: null, shown: null };
    expect(parseCelebrationMemory(JSON.stringify(memory), 'c2')).toEqual({
      ...empty,
      coupleId: 'c2',
    });
    for (const raw of [null, '{', 'null', '{"coupleId":"c1","record":{"best":"x"},"shown":{}}']) {
      expect(parseCelebrationMemory(raw, 'c1')).toEqual(empty);
    }
  });
});
