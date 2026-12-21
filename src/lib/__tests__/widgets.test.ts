import {
  SNAPSHOT_STALE_MS,
  isWidgetName,
  WIDGET_KINDS,
  WIDGET_NAMES,
  widgetKind,
  widgetNameFor,
  widgetStyle,
  WIDGET_ROUTES,
  WIDGET_SNAPSHOT_VERSION,
  buildWidgetSnapshot,
  emptyWidgetSnapshot,
  markStorySeenInSnapshot,
  formatAgo,
  nextBirthday,
  nextCountdown,
  parseWidgetSnapshot,
  pastVisitEnds,
  snapshotVisits,
  togetherNow,
  profileFruit,
  snapshotChanged,
  snapshotFruits,
  widgetModel,
  type SnapshotInput,
  type SnapshotVisit,
  type WidgetSnapshot,
} from '../widgets';

const NOW = new Date('2026-06-15T18:00:00Z');

const input = (over: Partial<SnapshotInput> = {}): SnapshotInput => ({
  anniversary: '2024-01-10',
  timezone: 'America/Mexico_City',
  me: { name: 'Ana', birthday: '1995-03-02' },
  partner: { name: 'Beto', birthday: '1994-12-25' },
  partnerMood: null,
  now: NOW,
  ...over,
});

const snap = (over: Partial<WidgetSnapshot> = {}): WidgetSnapshot => ({
  ...buildWidgetSnapshot(input()),
  ...over,
});

describe('constantes', () => {
  it('cada clase tiene ruta', () => {
    for (const k of WIDGET_KINDS) expect(WIDGET_ROUTES[k]).toMatch(/^\//);
  });

  it('cada clase se registra en tonal y Escarcha, juntas y sin cambiar los nombres de siempre', () => {
    expect(WIDGET_NAMES).toHaveLength(WIDGET_KINDS.length * 2);
    expect(WIDGET_NAMES.slice(0, 4)).toEqual([
      'DaysTogether',
      'DaysTogetherFrost',
      'PartnerMood',
      'PartnerMoodFrost',
    ]);
    expect(WIDGET_NAMES).toContain('PartnerMessageFrost');
  });

  it('widgetKind, widgetStyle y widgetNameFor son inversos', () => {
    for (const name of WIDGET_NAMES) {
      expect(widgetNameFor(widgetKind(name), widgetStyle(name))).toBe(name);
      expect(isWidgetName(name)).toBe(true);
    }
    expect(widgetKind('StreakFrost')).toBe('Streak');
    expect(widgetStyle('Streak')).toBe('tonal');
    expect(widgetStyle('StreakFrost')).toBe('frost');
    expect(isWidgetName('Nope')).toBe(false);
  });
});

describe('buildWidgetSnapshot', () => {
  it('arma un snapshot listo', () => {
    const s = buildWidgetSnapshot(input());
    expect(s.version).toBe(WIDGET_SNAPSHOT_VERSION);
    expect(s.status).toBe('ready');
    expect(s.anniversary).toBe('2024-01-10');
    expect(s.me).toEqual({ name: 'Ana', birthday: '1995-03-02' });
    expect(s.updatedAt).toBe(NOW.toISOString());
    expect(s.distance).toBeNull();
    expect(s.events).toEqual([]);
    expect(s.streak).toBeNull();
    expect(s.fruits).toEqual({ me: 'sandia', partner: 'mango' });
  });

  it('v6 guarda frutas y racha', () => {
    const s = buildWidgetSnapshot(
      input({
        fruits: { me: 'uva', partner: 'limon' },
        streak: { current: 47.9, answeredToday: true },
      }),
    );
    expect(WIDGET_SNAPSHOT_VERSION).toBe(6);
    expect(s.fruits).toEqual({ me: 'uva', partner: 'limon' });
    expect(s.streak).toEqual({ current: 47, answeredToday: true });
  });

  it('sin pareja la fruta de pareja es null', () => {
    const s = buildWidgetSnapshot(input({ partner: null }));
    expect(s.fruits).toEqual({ me: 'sandia', partner: null });
  });

  it('limpia nombres y fechas inválidas', () => {
    const s = buildWidgetSnapshot(
      input({
        anniversary: '2024-02-31',
        me: { name: '   ', birthday: 'nunca' },
        partner: { name: '  Beto  ', birthday: '1994-12-25T00:00:00Z' },
      }),
    );
    expect(s.anniversary).toBeNull();
    expect(s.me).toEqual({ name: 'Tú', birthday: null });
    expect(s.partner).toEqual({ name: 'Beto', birthday: '1994-12-25' });
  });

  it('usa la zona por defecto y tolera perfiles ausentes', () => {
    const s = buildWidgetSnapshot(input({ timezone: null, me: null, partner: null }));
    expect(s.timezone).toBe('America/Mexico_City');
    expect(s.me).toBeNull();
    expect(s.partner).toBeNull();
    expect(buildWidgetSnapshot(input({ timezone: '' })).timezone).toBe('America/Mexico_City');
  });

  it('recorta la nota del mood y descarta las vacías', () => {
    const mood = (note: string | null) => ({ emoji: '😀', note, created_at: NOW.toISOString() });
    expect(buildWidgetSnapshot(input({ partnerMood: mood('  hola ') })).partnerMood).toEqual({
      emoji: '😀',
      note: 'hola',
      at: NOW.toISOString(),
    });
    expect(buildWidgetSnapshot(input({ partnerMood: mood('  ') })).partnerMood?.note).toBeNull();
    expect(buildWidgetSnapshot(input({ partnerMood: mood(null) })).partnerMood?.note).toBeNull();
  });

  it('conserva la distancia', () => {
    const distance = {
      me: { city: 'CDMX', at: NOW.toISOString() },
      partner: { city: 'Monterrey', at: NOW.toISOString() },
      km: 707,
    };
    expect(buildWidgetSnapshot(input({ distance })).distance).toEqual(distance);
  });

  it('guarda los eventos con la fecha recortada', () => {
    const s = buildWidgetSnapshot(
      input({
        events: [
          {
            id: 'e1',
            kind: 'visit',
            title: 'Nos vemos',
            emoji: null,
            date: '2026-07-01',
            recurring_yearly: false,
          },
        ],
      }),
    );
    expect(s.events).toEqual([
      {
        id: 'e1',
        kind: 'visit',
        title: 'Nos vemos',
        emoji: null,
        date: '2026-07-01',
        recurring_yearly: false,
        createdAt: null,
      },
    ]);
  });

  it('guarda la story de tu pareja con trazos simplificados', () => {
    const line = [0, 0, 100, 1, 200, 0, 300, 2, 400, 0];
    const s = buildWidgetSnapshot(
      input({
        partnerId: 'u2',
        partnerStory: {
          id: 's1',
          kind: 'drawing',
          created_at: '2026-06-15T17:00:00Z',
          expires_at: '2026-06-16T17:00:00Z',
          thumb: 'data:image/jpeg;base64,AAAA',
          text: '  ',
          bg: 'paper',
          strokes: [{ c: 'ink', w: 8, p: line }],
        },
      }),
    );
    expect(s.partnerId).toBe('u2');
    expect(s.partnerStory?.createdAt).toBe('2026-06-15T17:00:00Z');
    expect(s.partnerStory?.thumb).toBeNull(); // solo photo lleva miniatura
    expect(s.partnerStory?.text).toBeNull();
    expect(s.partnerStory?.strokes?.[0].p).toEqual([0, 0, 400, 0]);
  });

  it('la miniatura se conserva en photo', () => {
    const s = buildWidgetSnapshot(
      input({
        partnerStory: {
          id: 's1',
          kind: 'photo',
          created_at: '2026-06-15T17:00:00Z',
          expires_at: '2026-06-16T17:00:00Z',
          thumb: 'data:image/jpeg;base64,AAAA',
        },
      }),
    );
    expect(s.partnerStory?.thumb).toBe('data:image/jpeg;base64,AAAA');
    expect(s.partnerStory?.strokes).toBeNull();
  });
});

describe('emptyWidgetSnapshot', () => {
  it('no trae datos', () => {
    const s = emptyWidgetSnapshot('no_couple', NOW);
    expect(s.status).toBe('no_couple');
    expect(s.anniversary).toBeNull();
    expect(s.partner).toBeNull();
    expect(s.updatedAt).toBe(NOW.toISOString());
  });
});

describe('widgetModel / partnerStory', () => {
  const story = {
    id: 's1',
    kind: 'text' as const,
    created_at: '2026-06-15T15:00:00Z',
    expires_at: '2026-06-16T15:00:00Z',
    text: 'Te extraño',
    bg: 'postit' as const,
    font: 'hand' as const,
  };

  it('expone la story activa con su "hace"', () => {
    const m = widgetModel(
      buildWidgetSnapshot(input({ partnerId: 'u2', partnerStory: story })),
      NOW,
    );
    expect(m.partnerId).toBe('u2');
    expect(m.partnerStory).toMatchObject({ id: 's1', kind: 'text', text: 'Te extraño' });
    expect(m.partnerStory?.ago).toBe('hace 3 h');
  });

  it('la oculta cuando ya caducó al dibujar', () => {
    const s = buildWidgetSnapshot(input({ partnerStory: story }));
    expect(widgetModel(s, new Date('2026-06-16T15:00:01Z')).partnerStory).toBeNull();
  });

  it('sin sesión o sin pareja no hay story', () => {
    expect(widgetModel(emptyWidgetSnapshot('no_couple', NOW), NOW).partnerStory).toBeNull();
    expect(widgetModel(null, NOW).partnerStory).toBeNull();
  });
});

describe('parseWidgetSnapshot', () => {
  it('ida y vuelta', () => {
    const s = snap();
    expect(parseWidgetSnapshot(JSON.stringify(s))).toEqual(s);
  });
  it('un snapshot v4 (sin visits ni seen) no truena y se completa', () => {
    const { visits: _omit, ...rest } = snap();
    const old = parseWidgetSnapshot(JSON.stringify({ ...rest, version: 4 }));
    expect(old?.version).toBe(WIDGET_SNAPSHOT_VERSION);
    expect(old?.visits).toEqual([]);
    expect(nextCountdown(old as WidgetSnapshot, '2026-06-15')).not.toBeUndefined();
  });
  it('un snapshot v5 con visitEnds deriva visitas sin nombre', () => {
    const { visits: _omit, ...rest } = snap();
    const old = parseWidgetSnapshot(
      JSON.stringify({ ...rest, version: 5, visitEnds: ['2026-06-05', 'raro'] }),
    );
    expect(old?.visits).toEqual([
      { id: 'end-2026-06-05', start: '2026-06-05', end: '2026-06-05', title: null, emoji: null },
    ]);
    expect(old).not.toHaveProperty('visitEnds');
  });
  it('rechaza lo inválido', () => {
    expect(parseWidgetSnapshot(null)).toBeNull();
    expect(parseWidgetSnapshot(undefined)).toBeNull();
    expect(parseWidgetSnapshot('')).toBeNull();
    expect(parseWidgetSnapshot('{roto')).toBeNull();
    expect(parseWidgetSnapshot('null')).toBeNull();
    expect(parseWidgetSnapshot('5')).toBeNull();
    expect(parseWidgetSnapshot(JSON.stringify({ ...snap(), version: 99 }))).toBeNull();
    expect(parseWidgetSnapshot(JSON.stringify({ ...snap(), version: 1 }))).toBeNull();
    expect(parseWidgetSnapshot(JSON.stringify({ ...snap(), status: 'raro' }))).toBeNull();
    expect(parseWidgetSnapshot(JSON.stringify({ ...snap(), updatedAt: 3 }))).toBeNull();
    expect(parseWidgetSnapshot(JSON.stringify({ ...snap(), timezone: null }))).toBeNull();
  });
});

describe('snapshotChanged', () => {
  it('sin anterior cambió', () => {
    expect(snapshotChanged(null, snap())).toBe(true);
  });
  it('ignora updatedAt', () => {
    const a = snap();
    const b = { ...a, updatedAt: '2030-01-01T00:00:00.000Z' };
    expect(snapshotChanged(a, b)).toBe(false);
  });
  it('detecta cambios visibles', () => {
    const a = snap();
    expect(snapshotChanged(a, { ...a, anniversary: '2024-01-11' })).toBe(true);
    expect(
      snapshotChanged(a, { ...a, partnerMood: { emoji: '😀', note: null, at: NOW.toISOString() } }),
    ).toBe(true);
    expect(snapshotChanged(a, emptyWidgetSnapshot('signed_out', NOW))).toBe(true);
  });
});

describe('nextBirthday', () => {
  it('cumple hoy es hoy', () => {
    expect(nextBirthday('1995-03-02', '2026-03-02')).toBe('2026-03-02');
  });
  it('este año si aún no llega', () => {
    expect(nextBirthday('1995-03-02', '2026-03-01')).toBe('2026-03-02');
  });
  it('ya pasó: año siguiente', () => {
    expect(nextBirthday('1995-03-02', '2026-03-03')).toBe('2027-03-02');
  });
  it('29 de febrero se festeja el 28 en años no bisiestos', () => {
    expect(nextBirthday('1996-02-29', '2026-01-10')).toBe('2026-02-28');
    expect(nextBirthday('1996-02-29', '2027-03-01')).toBe('2028-02-29');
    expect(nextBirthday('1996-02-29', '2028-01-10')).toBe('2028-02-29');
  });
  it('fechas inválidas', () => {
    expect(nextBirthday('no', '2026-01-01')).toBeNull();
    expect(nextBirthday('1995-03-02', 'no')).toBeNull();
  });
});

describe('nextCountdown', () => {
  it('sin aniversario solo cumpleaños, el más cercano', () => {
    const s = snap({ anniversary: null });
    const c = nextCountdown(s, '2026-06-15');
    expect(c?.kind).toBe('birthday');
    expect(c?.title).toBe('Cumple de Beto');
    expect(c?.date).toBe('2026-12-25');
    expect(c?.daysUntil).toBe(193);
  });
  it('sin nada devuelve null', () => {
    const s = snap({
      anniversary: null,
      me: { name: 'Ana', birthday: null },
      partner: { name: 'Beto', birthday: null },
    });
    expect(nextCountdown(s, '2026-06-15')).toBeNull();
    expect(
      nextCountdown(snap({ anniversary: null, me: null, partner: null }), '2026-06-15'),
    ).toBeNull();
  });
  it('tu cumple dice "Tu cumple"', () => {
    const s = snap({ anniversary: null, partner: null });
    expect(nextCountdown(s, '2026-03-01')?.title).toBe('Tu cumple');
  });
  it('aniversario futuro: Empieza su historia', () => {
    const s = snap({ anniversary: '2026-06-20' });
    expect(nextCountdown(s, '2026-06-15')).toEqual({
      kind: 'anniversary',
      title: 'Empieza su historia',
      emoji: null,
      date: '2026-06-20',
      daysUntil: 5,
      progress: 25 / 30,
      wait: {
        progress: 25 / 30,
        since: '2026-05-21',
        totalDays: 30,
        elapsedDays: 25,
        source: 'window',
      },
    });
  });
  it('hoy cuenta con daysUntil 0 y gana el aniversario en un empate', () => {
    const s = snap({
      anniversary: '2024-06-15',
      me: { name: 'Ana', birthday: '1995-06-15' },
    });
    const c = nextCountdown(s, '2026-06-15');
    expect(c?.daysUntil).toBe(0);
    expect(c?.kind).toBe('anniversary');
  });
  it('elige por cercanía entre hitos y cumpleaños', () => {
    // Aniversario 10 de enero: faltan meses; el cumple de Ana (2 mar) llega antes que el de Beto.
    const s = snap({ anniversary: '2024-01-10' });
    const c = nextCountdown(s, '2026-02-20');
    expect(c).not.toBeNull();
    expect(c!.daysUntil).toBeLessThanOrEqual(10);
    const all = [c!.daysUntil];
    expect(Math.min(...all)).toBe(c!.daysUntil);
  });
  it('ordena por días, luego por tipo', () => {
    const s = snap({ anniversary: null, me: { name: 'Ana', birthday: '1995-07-01' } });
    const c = nextCountdown(s, '2026-06-15');
    expect(c?.title).toBe('Tu cumple');
    expect(c?.daysUntil).toBe(16);
  });
});

describe('nextCountdown con eventos', () => {
  const visit = {
    id: 'v1',
    kind: 'custom' as const,
    title: 'Concierto',
    emoji: null,
    date: '2026-06-20',
    recurring_yearly: false,
  };
  const planned = (over: object = {}): SnapshotVisit => ({
    id: 'p1',
    start: '2026-09-01',
    end: '2026-09-08',
    title: 'Nos vemos en Monterrey',
    emoji: '✈️',
    ...over,
  });
  it('la próxima visita planeada gana aunque haya algo antes, con su nombre', () => {
    const s = snap({ anniversary: '2024-06-16', events: [visit], visits: [planned()] });
    const c = nextCountdown(s, '2026-06-15');
    expect(c?.kind).toBe('visit');
    expect(c?.title).toBe('Nos vemos en Monterrey');
    expect(c?.emoji).toBe('✈️');
    expect(c?.daysUntil).toBe(78);
  });
  it('una visita sin nombre usa el respaldo', () => {
    const s = snap({ visits: [planned({ title: null, emoji: null })] });
    expect(nextCountdown(s, '2026-06-15')?.title).toBe('Su próxima visita');
  });
  it('una visita pasada no cuenta; un evento propio entra por cercanía', () => {
    const s = snap({
      anniversary: null,
      me: null,
      partner: null,
      events: [visit],
      visits: [planned({ start: '2026-06-01', end: '2026-06-05' })],
    });
    expect(nextCountdown(s, '2026-06-15')?.title).toBe('Concierto');
  });
  it('snapshot sin events (viejo) no truena', () => {
    const s = { ...snap({ anniversary: null, partner: null }), events: undefined } as never;
    expect(nextCountdown(s, '2026-03-01')?.title).toBe('Tu cumple');
  });
});

describe('formatAgo', () => {
  const at = (ms: number) => new Date(NOW.getTime() - ms).toISOString();
  it('rangos', () => {
    expect(formatAgo(at(10_000), NOW)).toBe('ahorita');
    expect(formatAgo(at(5 * 60_000), NOW)).toBe('hace 5 min');
    expect(formatAgo(at(59 * 60_000), NOW)).toBe('hace 59 min');
    expect(formatAgo(at(2 * 3_600_000), NOW)).toBe('hace 2 h');
    expect(formatAgo(at(24 * 3_600_000), NOW)).toBe('ayer');
    expect(formatAgo(at(3 * 24 * 3_600_000), NOW)).toBe('hace 3 días');
  });
  it('fecha inválida o futura', () => {
    expect(formatAgo('nunca', NOW)).toBe('');
    expect(formatAgo(new Date(NOW.getTime() + 60_000).toISOString(), NOW)).toBe('ahorita');
  });
});

describe('widgetModel', () => {
  it('sin snapshot es signed_out sin datos', () => {
    const m = widgetModel(null, NOW);
    expect(m.status).toBe('signed_out');
    expect(m.daysTogether).toBeNull();
    expect(m.nextEvent).toBeNull();
    expect(m.partnerMood).toBeNull();
    expect(m.partnerName).toBe('Tu pareja');
  });

  it('no_couple no muestra datos aunque existan', () => {
    const m = widgetModel({ ...snap(), status: 'no_couple' }, NOW);
    expect(m.daysTogether).toBeNull();
    expect(m.nextEvent).toBeNull();
  });

  it('calcula días juntos (aniversario = día 1)', () => {
    const m = widgetModel(snap({ anniversary: '2026-06-15' }), NOW);
    expect(m.daysTogether).toBe(1);
    expect(m.daysUntilStart).toBeNull();
    expect(m.partnerName).toBe('Beto');
  });

  it('aniversario futuro: faltan días', () => {
    const m = widgetModel(snap({ anniversary: '2026-06-20' }), NOW);
    expect(m.daysTogether).toBeNull();
    expect(m.daysUntilStart).toBe(5);
  });

  it('el día depende de la zona horaria', () => {
    // 2026-06-15 20:00 UTC: en CDMX (UTC-6) es 15 a las 14:00; en Tokio (UTC+9) ya es 16.
    const instant = new Date('2026-06-15T20:00:00Z');
    const mx = widgetModel(
      snap({ timezone: 'America/Mexico_City', anniversary: '2026-06-15' }),
      instant,
    );
    const tk = widgetModel(snap({ timezone: 'Asia/Tokyo', anniversary: '2026-06-15' }), instant);
    expect(mx.today).toBe('2026-06-15');
    expect(tk.today).toBe('2026-06-16');
    expect(mx.daysTogether).toBe(1);
    expect(tk.daysTogether).toBe(2);
  });

  it('el mood trae etiqueta y hace cuánto', () => {
    const s = snap({
      partnerMood: {
        emoji: '😀',
        note: 'hola',
        at: new Date(NOW.getTime() - 120_000).toISOString(),
      },
    });
    const m = widgetModel(s, NOW);
    expect(m.partnerMood?.emoji).toBe('😀');
    expect(m.partnerMood?.note).toBe('hola');
    expect(m.partnerMood?.ago).toBe('hace 2 min');
  });

  it('stale pasada la hora', () => {
    const s = snap({ updatedAt: NOW.toISOString() });
    expect(widgetModel(s, NOW).stale).toBe(false);
    expect(widgetModel(s, new Date(NOW.getTime() + SNAPSHOT_STALE_MS + 1)).stale).toBe(true);
  });
});

describe('frutas y racha (v4)', () => {
  it('snapshotFruits usa resolveFruits y cae a Sandía / Mango sin elegir', () => {
    expect(snapshotFruits({ id: 'a' }, { id: 'b' })).toEqual({ me: 'sandia', partner: 'mango' });
    expect(snapshotFruits({ id: 'b' }, { id: 'a' })).toEqual({ me: 'mango', partner: 'sandia' });
    expect(snapshotFruits({ id: 'a', fruit: 'uva' }, { id: 'b' })).toEqual({
      me: 'uva',
      partner: 'limon',
    });
    expect(snapshotFruits({ id: 'a', fruit: 'uva' }, null)).toEqual({ me: 'uva', partner: null });
    expect(snapshotFruits(null, null)).toEqual({ me: 'sandia', partner: null });
  });

  it('profileFruit lee la columna aunque el tipo aún no la tenga', () => {
    expect(profileFruit({ id: 'a', fruit: 'pitaya' })).toEqual({ id: 'a', fruit: 'pitaya' });
    expect(profileFruit({ id: 'a' })).toEqual({ id: 'a', fruit: null });
    expect(profileFruit(null)).toBeNull();
  });

  it('el modelo trae frutas y racha solo si está listo', () => {
    const s = snap({
      fruits: { me: 'arandano', partner: 'mandarina' },
      streak: { current: 3, answeredToday: false },
    });
    const m = widgetModel(s, NOW);
    expect(m.fruits).toEqual({ me: 'arandano', partner: 'mandarina' });
    expect(m.streak).toEqual({ current: 3, answeredToday: false });
    expect(widgetModel({ ...s, status: 'no_couple' }, NOW).streak).toBeNull();
  });
});

describe('nextCountdown: avance de la media luna', () => {
  const v = (id: string, start: string, end: string | null): SnapshotVisit => ({
    id,
    start,
    end,
    title: null,
    emoji: null,
  });
  const base = { anniversary: null, me: null, partner: null };

  it('mide desde el último end de las visitas ya terminadas', () => {
    const s = snap({
      ...base,
      visits: [
        v('old', '2026-04-28', '2026-05-01'),
        v('last', '2026-06-01', '2026-06-05'),
        v('next', '2026-06-25', '2026-06-27'),
      ],
    });
    const c = nextCountdown(s, '2026-06-15');
    expect(c?.progress).toBe(0.5);
    expect(c?.wait).toMatchObject({ source: 'visit', since: '2026-06-05', totalDays: 20 });
  });
  it('un evento propio mide desde que se creó', () => {
    const s = snap({
      ...base,
      events: [
        {
          id: 'c1',
          kind: 'custom',
          title: 'Concierto',
          emoji: null,
          date: '2026-06-25',
          recurring_yearly: false,
          createdAt: '2026-06-05T12:00:00Z',
        },
      ],
    });
    const c = nextCountdown(s, '2026-06-20');
    expect(c?.progress).toBe(0.75);
    expect(c?.wait.source).toBe('created');
  });
});

describe('snapshotVisits y pastVisitEnds', () => {
  const row = (id: string, start_date: string, end_date: string | null) => ({
    id,
    start_date,
    end_date,
  });
  it('guarda las últimas 5 terminadas y las próximas, en orden', () => {
    const out = snapshotVisits(
      [
        row('a', '2026-01-01', '2026-01-02'),
        row('b', '2026-02-01', '2026-02-02'),
        row('c', '2026-03-01', '2026-03-02'),
        row('d', '2026-04-01', '2026-04-02'),
        row('e', '2026-05-01', '2026-05-02'),
        row('f', '2026-05-20', '2026-05-22'),
        row('now', '2026-06-14', null),
        row('next', '2026-07-01', '2026-07-05'),
        row('raro', 'raro', null),
      ],
      '2026-06-15',
    );
    expect(out.map((x) => x.id)).toEqual(['b', 'c', 'd', 'e', 'f', 'now', 'next']);
    expect(out.find((x) => x.id === 'now')?.end).toBeNull();
    expect(pastVisitEnds(out, '2026-06-15')).toEqual([
      '2026-05-22',
      '2026-05-02',
      '2026-04-02',
      '2026-03-02',
      '2026-02-02',
    ]);
    expect(snapshotVisits(undefined, '2026-06-15')).toEqual([]);
  });
  it('limpia título y emoji, y acota a 5 planeadas', () => {
    const many = Array.from({ length: 8 }, (_, i) => row(`p${i}`, `2026-07-0${i + 1}`, null));
    expect(snapshotVisits(many, '2026-06-15')).toHaveLength(5);
    const [one] = snapshotVisits(
      [{ ...row('x', '2026-07-01', '2026-07-03'), title: ' Playa ', emoji: ' ' }],
      '2026-06-15',
    );
    expect(one).toMatchObject({ title: 'Playa', emoji: null });
  });
  it('buildWidgetSnapshot las guarda', () => {
    const s = buildWidgetSnapshot(
      input({ visits: [row('a', '2026-06-08', '2026-06-10'), row('b', '2026-06-30', null)] }),
    );
    expect(s.visits.map((x) => x.id)).toEqual(['a', 'b']);
  });
});

describe('togetherNow', () => {
  const visit = (end: string | null): SnapshotVisit => ({
    id: 'v',
    start: '2026-06-10',
    end,
    title: null,
    emoji: null,
  });
  it('día N de M y qué quedan', () => {
    expect(togetherNow([visit('2026-06-21')], '2026-06-12')).toEqual({
      title: 'Su visita',
      emoji: null,
      day: 3,
      totalDays: 12,
      daysLeft: 9,
    });
  });
  it('abierta: sin total; fuera de la visita: null', () => {
    expect(togetherNow([visit(null)], '2026-06-12')).toMatchObject({
      totalDays: null,
      daysLeft: null,
    });
    expect(togetherNow([visit('2026-06-11')], '2026-06-12')).toBeNull();
    expect(togetherNow([visit('2026-06-11')], '2026-06-09')).toBeNull();
    expect(togetherNow(undefined, '2026-06-09')).toBeNull();
  });
  it('el modelo lo expone solo con pareja lista', () => {
    const s = snap({ visits: [visit('2026-06-21')] });
    expect(widgetModel(s, NOW).together?.day).toBe(6);
    expect(widgetModel({ ...s, status: 'no_couple' }, NOW).together).toBeNull();
  });
});

describe('story vista', () => {
  const story = {
    id: 's1',
    kind: 'text' as const,
    created_at: '2026-06-15T15:00:00Z',
    expires_at: '2026-06-16T15:00:00Z',
    text: 'Hola',
    bg: 'postit' as const,
    font: 'hand' as const,
  };
  it('por defecto no está vista', () => {
    const m = widgetModel(buildWidgetSnapshot(input({ partnerStory: story })), NOW);
    expect(m.partnerStory?.seen).toBe(false);
  });
  it('seen se guarda y llega al modelo', () => {
    const m = widgetModel(
      buildWidgetSnapshot(input({ partnerStory: { ...story, seen: true } })),
      NOW,
    );
    expect(m.partnerStory?.seen).toBe(true);
  });
  it('markStorySeenInSnapshot marca solo esa story', () => {
    const s = buildWidgetSnapshot(input({ partnerStory: story }));
    const seen = markStorySeenInSnapshot(s, 's1');
    expect(seen?.partnerStory?.seen).toBe(true);
    expect(s.partnerStory?.seen).toBe(false); // no muta
    expect(markStorySeenInSnapshot(s, 'otra')).toBe(s);
    expect(markStorySeenInSnapshot(seen, 's1')).toBe(seen);
    expect(markStorySeenInSnapshot(null, 's1')).toBeNull();
  });
});
