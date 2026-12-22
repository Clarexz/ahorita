import {
  buildWidgetSnapshot,
  emptyWidgetSnapshot,
  WIDGET_NAMES,
  widgetModel,
  type SnapshotInput,
  type WidgetModel,
} from '@/lib/widgets';
import { faceForMood } from '@/lib/mascot';
import { MOOD_OPTIONS } from '@/lib/mood';

import {
  initialOf,
  isShapeName,
  messageView,
  widgetShapeSvg,
  widgetView,
  type ShapeName,
} from '../view';

const SHAPE_NAMES = WIDGET_NAMES.filter(isShapeName);

const NOW = new Date('2026-10-30T18:00:00Z');

const input = (over: Partial<SnapshotInput> = {}): SnapshotInput => ({
  anniversary: '2025-09-14',
  timezone: 'America/Mexico_City',
  me: { name: 'Ale', birthday: null },
  partner: { name: 'Caleb', birthday: null },
  partnerMood: { emoji: '😄', note: null, created_at: '2026-10-30T17:35:00Z' },
  partnerId: 'p1',
  streak: { current: 47, answeredToday: true },
  fruits: { me: 'arandano', partner: 'mandarina' },
  distance: {
    me: { city: 'CDMX', at: NOW.toISOString() },
    partner: { city: 'Monterrey', at: NOW.toISOString() },
    km: 1239.6,
  },
  visits: [
    {
      id: 'v1',
      start_date: '2026-11-11',
      end_date: '2026-11-15',
      title: 'Nos vemos',
      emoji: null,
    },
  ],
  now: NOW,
  ...over,
});

const model = (over: Partial<SnapshotInput> = {}): WidgetModel =>
  widgetModel(buildWidgetSnapshot(input(over)), NOW);

const text = (name: ShapeName, m: WidgetModel) => widgetView(name, m).text;

describe('widgetView', () => {
  it('el dato de cada widget', () => {
    const m = model();
    expect(text('DaysTogether', m)).toBe('412 días');
    expect(text('PartnerMood', m)).toBe('feliz');
    expect(text('Countdown', m)).toBe('faltan 12');
    expect(text('Distance', m)).toBe('1,240 km');
    expect(text('Streak', m)).toBe('47 días');
    expect(text('PartnerStory', m)).toBe('ver');
  });

  it('las frutas del modelo llegan a la vista', () => {
    expect(widgetView('DaysTogether', model()).fruits).toEqual({
      me: 'arandano',
      partner: 'mandarina',
    });
    // Sin pareja: su fruta es la sugerida de la tuya.
    expect(
      widgetView('DaysTogether', model({ fruits: { me: 'uva', partner: null } })).fruits,
    ).toEqual({ me: 'uva', partner: 'limon' });
  });

  it('días: 1 día, y antes del aniversario "faltan N"', () => {
    expect(text('DaysTogether', model({ anniversary: '2026-10-30' }))).toBe('1 día');
    expect(text('DaysTogether', model({ anniversary: '2026-11-09' }))).toBe('faltan 10');
    expect(widgetView('DaysTogether', model({ anniversary: null })).face.shape).toBe('empty');
  });

  it('mood: etiqueta en minúsculas y la misma cara que en la app; sin mood, vacío', () => {
    expect(
      text(
        'PartnerMood',
        model({ partnerMood: { emoji: '🥺', note: null, created_at: NOW.toISOString() } }),
      ),
    ).toBe('sensible');
    for (const { emoji } of MOOD_OPTIONS) {
      const partnerMood = { emoji, note: null, created_at: NOW.toISOString() };
      expect(widgetView('PartnerMood', model({ partnerMood })).face).toEqual({
        shape: 'mood',
        mood: faceForMood(emoji),
      });
    }
    expect(widgetView('PartnerMood', model({ partnerMood: null })).face.shape).toBe('empty');
  });

  it('la próxima vez: "hoy", "mañana" y progreso', () => {
    const visit = (start_date: string) => [
      { id: 'v1', start_date, end_date: '2026-12-30', title: 'Nos vemos', emoji: null },
    ];
    // Una visita que empieza hoy ya es "juntos", así que "hoy" lo da un cumple propio.
    expect(text('Countdown', model({ visits: visit('2026-10-31') }))).toBe('mañana');
    const view = widgetView('Countdown', model({ visits: visit('2026-10-31') }));
    expect(view.route).toBe('/visits');
    expect(widgetView('Countdown', model()).face).toEqual({ shape: 'next', progress: 0.6 });
  });

  it('juntos en una visita: día N de M, último día y hasta nuevo aviso', () => {
    const visit = (end_date: string | null) => ({
      id: 'v1',
      start_date: '2026-10-28',
      end_date,
      title: 'Vacaciones',
      emoji: '💋',
    });
    const v = widgetView('Countdown', model({ visits: [visit('2026-11-08')] }));
    expect(v.text).toBe('día 3 de 12');
    expect(v.a11y).toContain('Juntos · día 3 de 12: 💋 Vacaciones');
    expect(v.route).toBe('/visits');
    expect(v.face).toEqual({ shape: 'next', progress: 0.25 });
    expect(text('Countdown', model({ visits: [visit('2026-10-30')] }))).toBe('último día');
    const open = widgetView('Countdown', model({ visits: [visit(null)] }));
    expect(open.text).toBe('juntos');
    expect(open.a11y).toContain('hasta nuevo aviso');
  });

  it('distancia: juntos dice "juntos" y junta los círculos', () => {
    const at = NOW.toISOString();
    const m = model({
      distance: {
        me: { city: 'CDMX', at },
        partner: { city: 'CDMX', at },
        km: 0.04,
        together: true,
      },
    });
    const view = widgetView('Distance', m);
    expect(view).toMatchObject({ text: 'juntos', a11y: 'Están juntos.' });
    expect(view.face).toEqual({ shape: 'dist', km: 0 });
    // Un snapshot viejo (sin `together`) muestra los metros.
    const old = model({
      distance: { me: { city: null, at }, partner: { city: null, at }, km: 0.4 },
    });
    expect(widgetView('Distance', old).text).toBe('400 m');
  });

  it('distancia: sin km queda vacío y explica qué falta', () => {
    const m = model({
      distance: { me: { city: null, at: NOW.toISOString() }, partner: null, km: null },
    });
    const view = widgetView('Distance', m);
    expect(view.face.shape).toBe('empty');
    expect(view.a11y).toContain('Cuando Caleb active su distancia');
    expect(widgetView('Distance', model({ distance: null })).a11y).toContain(
      'Activen su distancia',
    );
  });

  it('story: "nueva" con punto y foto; ruta a la story de tu pareja', () => {
    const m = model({
      partnerStory: {
        id: 's1',
        kind: 'photo',
        created_at: '2026-10-30T16:00:00Z',
        expires_at: '2026-10-31T16:00:00Z',
        thumb: 'data:image/jpeg;base64,AAAA',
      },
    });
    const view = widgetView('PartnerStory', m);
    expect(view.text).toBe('nueva');
    expect(view.face).toEqual({ shape: 'story', photo: 'data:image/jpeg;base64,AAAA', dot: true });
    expect(view.route).toBe('/story/view?user=p1');
    expect(widgetView('PartnerStory', model()).route).toBe('/stories');
  });

  it('story ya vista: "ver" sin punto, la ruta sigue a la story', () => {
    const m = model({
      partnerStory: {
        id: 's1',
        kind: 'text',
        created_at: '2026-10-30T16:00:00Z',
        expires_at: '2026-10-31T16:00:00Z',
        text: 'Hola',
        seen: true,
      },
    });
    const view = widgetView('PartnerStory', m);
    expect(view.text).toBe('ver');
    expect(view.face).toMatchObject({ shape: 'story', dot: false });
    expect(view.a11y).toContain('ya viste');
    expect(view.route).toBe('/story/view?user=p1');
  });

  it('racha en 0: apagada y "a contestar"', () => {
    const view = widgetView('Streak', model({ streak: { current: 0, answeredToday: false } }));
    expect(view.text).toBe('a contestar');
    expect(view.face).toEqual({ shape: 'streak', active: false });
    expect(text('Streak', model({ streak: { current: 1, answeredToday: true } }))).toBe('1 día');
    expect(widgetView('Streak', model({ streak: null })).face.shape).toBe('empty');
  });

  it('sin sesión o sin pareja, todos los widgets muestran las dos medias lunas', () => {
    const closed = widgetModel(emptyWidgetSnapshot('signed_out', NOW), NOW);
    const noCouple = widgetModel(emptyWidgetSnapshot('no_couple', NOW), NOW);
    for (const name of SHAPE_NAMES) {
      expect(widgetView(name, closed).face.shape).toBe('empty');
      expect(widgetView(name, noCouple).face.shape).toBe('empty');
      expect(widgetView(name, noCouple).text).toBe('sin pareja');
      expect(widgetView(name, closed).text).toMatch(/^abre /);
    }
  });

  it('widgetShapeSvg dibuja una forma por widget', () => {
    const m = model();
    for (const name of SHAPE_NAMES) {
      const svg = widgetShapeSvg(widgetView(name, m), { size: 58 });
      expect(svg).toContain('<svg');
      expect(svg).toContain('width="58"');
    }
  });
});

describe('estilo Escarcha en la vista', () => {
  it('la variante Frost lleva el mismo dato y el estilo frost', () => {
    const m = model();
    for (const name of SHAPE_NAMES) {
      const tonal = widgetView(name, m);
      expect(tonal.style).toBe(name.endsWith('Frost') ? 'frost' : 'tonal');
    }
    expect(text('DaysTogetherFrost', m)).toBe(text('DaysTogether', m));
    const svg = widgetShapeSvg(widgetView('StreakFrost', m), { size: 58 });
    expect(svg).toContain('fill-opacity');
  });
});

describe('messageView', () => {
  const msg = (
    over: Partial<SnapshotInput> = {},
    name: 'PartnerMessage' | 'PartnerMessageFrost' = 'PartnerMessage',
  ) => messageView(name, model(over));

  it('la nota es el mensaje, sin el mood debajo', () => {
    const v = msg({
      partnerMood: { emoji: '🥰', note: 'Te quiero', created_at: '2026-10-30T17:35:00Z' },
    });
    expect(v.initial).toBe('C');
    expect(v.message).toBe('Te quiero');
    expect(v).not.toHaveProperty('meta');
    expect(v.a11y).toContain('Mensaje de Caleb: Te quiero');
    expect(v.style).toBe('tonal');
  });

  it('sin nota pero con mood: "Anda ..."', () => {
    const v = msg();
    expect(v.message).toBe('Anda feliz 😄');
    const blank = msg({
      partnerMood: { emoji: '😄', note: '   ', created_at: '2026-10-30T17:35:00Z' },
    });
    expect(blank.message).toBe('Anda feliz 😄');
  });

  it('sin mood', () => {
    const v = msg({ partnerMood: null }, 'PartnerMessageFrost');
    expect(v.message).toBe('Todavía no te deja mensaje');
    expect(v.style).toBe('frost');
  });

  it('sin sesión o sin pareja', () => {
    const closed = widgetModel(emptyWidgetSnapshot('signed_out', NOW), NOW);
    const noCouple = widgetModel(emptyWidgetSnapshot('no_couple', NOW), NOW);
    expect(messageView('PartnerMessage', closed).message).toMatch(/^Abre /);
    expect(messageView('PartnerMessage', noCouple).message).toBe('Todavía no tienes pareja');
  });

  it('la inicial', () => {
    expect(initialOf('  ana')).toBe('A');
    expect(initialOf('')).toBe('·');
  });
});
