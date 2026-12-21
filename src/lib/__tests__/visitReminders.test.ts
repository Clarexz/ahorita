import { routeForNotification } from '../notifications';
import {
  VISIT_BODY_MAX_LEN,
  VISIT_ID_PREFIX,
  VISIT_TITLE_MAX_LEN,
  visitReminderSchedule,
} from '../visitReminders';

const visit = (over = {}) => ({
  id: 'v1',
  start_date: '2026-12-25',
  end_date: '2026-12-30' as string | null,
  title: 'Vacaciones y besitos',
  emoji: '💋',
  ...over,
});
const NOW = new Date(2026, 11, 21, 12, 0, 0);

describe('visitReminderSchedule', () => {
  it('agenda víspera, primer día, último día y después, en orden', () => {
    const out = visitReminderSchedule([visit()], NOW);
    expect(out.map((r) => [r.kind, r.date.getDate(), r.date.getHours()])).toEqual([
      ['eve', 24, 20],
      ['start', 25, 9],
      ['last', 30, 9],
      ['after', 31, 19],
    ]);
    expect(out.map((r) => r.id)).toEqual([
      'visit-v1-eve',
      'visit-v1-start',
      'visit-v1-last',
      'visit-v1-after',
    ]);
    expect(out[0]).toMatchObject({
      title: 'Mañana se ven',
      body: 'Mañana empieza 💋 Vacaciones y besitos. Ya casi.',
    });
    expect(out[3].url).toBe('/memory/edit?date=2026-12-25');
    expect(out[3].date.getMonth()).toBe(11);
  });

  it('el aviso de "después" lleva a una ruta permitida', () => {
    const after = visitReminderSchedule([visit()], NOW)[3];
    expect(routeForNotification({ url: after.url })).toBe(after.url);
  });

  it('sin nombre usa "su visita"', () => {
    const [eve] = visitReminderSchedule([visit({ title: null, emoji: null })], NOW);
    expect(eve.body).toBe('Mañana empieza su visita. Ya casi.');
  });

  it('abierta: sin último día ni después; de un solo día: sin último día', () => {
    const open = visitReminderSchedule([visit({ end_date: null })], NOW);
    expect(open.map((r) => r.kind)).toEqual(['eve', 'start']);
    const one = visitReminderSchedule([visit({ end_date: '2026-12-25' })], NOW);
    expect(one.map((r) => r.kind)).toEqual(['eve', 'start', 'after']);
  });

  it('solo horas futuras: una visita en curso conserva el último día y el después', () => {
    const now = new Date(2026, 11, 26, 10, 0, 0);
    expect(visitReminderSchedule([visit()], now).map((r) => r.kind)).toEqual(['last', 'after']);
    // Hoy 9:00 ya pasó, pero la víspera de la visita es mañana a las 20:00.
    const later = new Date(2026, 11, 24, 21, 0, 0);
    expect(visitReminderSchedule([visit()], later).map((r) => r.kind)).toEqual([
      'start',
      'last',
      'after',
    ]);
  });

  it('respeta el horizonte de 60 días', () => {
    const far = visit({ start_date: '2027-03-10', end_date: '2027-03-12' });
    expect(visitReminderSchedule([far], NOW)).toEqual([]);
    const near = visit({ start_date: '2027-02-10', end_date: '2027-02-12' });
    expect(visitReminderSchedule([near], NOW).length).toBe(4);
  });

  it('ignora fechas inválidas y ordena varias visitas', () => {
    const out = visitReminderSchedule(
      [
        visit({ id: 'b', start_date: '2027-01-10', end_date: '2027-01-12' }),
        visit({ id: 'x', start_date: 'raro' }),
        visit({ id: 'a' }),
      ],
      NOW,
    );
    expect(out.every((r) => r.id.startsWith(VISIT_ID_PREFIX))).toBe(true);
    expect(out.map((r) => r.id.split('-')[1])).toEqual(['a', 'a', 'a', 'a', 'b', 'b', 'b', 'b']);
  });

  it('respeta los límites de longitud y nunca dice "null"', () => {
    const long = visit({ title: 'x'.repeat(60), emoji: '😀'.repeat(16) });
    for (const r of visitReminderSchedule([long, visit({ title: null })], NOW)) {
      expect(Array.from(r.title).length).toBeLessThanOrEqual(VISIT_TITLE_MAX_LEN);
      expect(Array.from(r.body).length).toBeLessThanOrEqual(VISIT_BODY_MAX_LEN);
      expect(`${r.title} ${r.body}`).not.toMatch(/null|undefined/);
    }
  });
});
