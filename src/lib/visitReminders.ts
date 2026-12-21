/**
 * Avisos locales de una visita (v0.17, D159): qué notificaciones agendar y a qué hora.
 *
 * Función pura: recibe las visitas (fechas 'YYYY-MM-DD' del día de la pareja) y "ahora", y
 * devuelve los avisos futuros dentro del horizonte, ya con texto, hora local del celular e
 * identificador estable (`visit-<id>-<tipo>`). Quien agenda (push.ts) solo los pasa a Android.
 */
import { addDays, parseIsoDate, type IsoDate } from './dates';
import { visitTitle, type VisitLike } from './visits';

export const VISIT_REMINDER_CHANNEL = 'visitas';
export const VISIT_ID_PREFIX = 'visit-';
/** Cuántos días hacia adelante se agendan avisos. */
export const VISIT_REMINDER_DAYS = 60;

export const VISIT_NAME_FALLBACK = 'su visita';
/** Máximo de caracteres del nombre dentro del texto (el cuerpo debe quedar en <= 120). */
const NAME_MAX = 50;
export const VISIT_TITLE_MAX_LEN = 40;
export const VISIT_BODY_MAX_LEN = 120;

export type VisitReminderKind = 'eve' | 'start' | 'last' | 'after';

export type VisitReminder = {
  id: string;
  kind: VisitReminderKind;
  /** Momento en la hora local del celular. */
  date: Date;
  title: string;
  body: string;
  /** Ruta a la que lleva tocar el aviso. */
  url: string;
};

const HOURS: Record<VisitReminderKind, number> = { eve: 20, start: 9, last: 9, after: 19 };

function localAt(day: IsoDate, hour: number): Date | null {
  const p = parseIsoDate(day);
  return p ? new Date(p.year, p.month - 1, p.day, hour, 0, 0, 0) : null;
}

/** Recorta el nombre (por caracteres, no por unidades UTF-16) para que el texto quepa. */
function shortTitle(v: Pick<VisitLike, 'title' | 'emoji'>): string {
  const full = visitTitle(v, VISIT_NAME_FALLBACK);
  const chars = Array.from(full);
  return chars.length <= NAME_MAX ? full : `${chars.slice(0, NAME_MAX - 1).join('')}…`;
}

const day = (iso: string): IsoDate => iso.slice(0, 10);

/**
 * Avisos de las visitas dentro de los próximos `VISIT_REMINDER_DAYS` días, en orden de fecha:
 * víspera (20:00), primer día (9:00), último día (9:00, solo si dura más de un día y tiene fin)
 * y el día siguiente al fin (19:00) para invitar a guardar la memoria. Solo horas futuras.
 */
export function visitReminderSchedule(
  visits: readonly VisitLike[],
  now: Date,
  days: number = VISIT_REMINDER_DAYS,
): VisitReminder[] {
  const limit = now.getTime() + days * 86_400_000;
  const out: VisitReminder[] = [];
  const push = (
    v: VisitLike,
    kind: VisitReminderKind,
    on: IsoDate,
    title: string,
    body: string,
    url = '/visits',
  ) => {
    const date = localAt(on, HOURS[kind]);
    if (!date || date.getTime() <= now.getTime() || date.getTime() > limit) return;
    out.push({ id: `${VISIT_ID_PREFIX}${v.id}-${kind}`, kind, date, title, body, url });
  };

  for (const v of visits) {
    const start = day(v.start_date);
    if (!parseIsoDate(start)) continue;
    const end = v.end_date && parseIsoDate(day(v.end_date)) ? day(v.end_date) : null;
    const name = shortTitle(v);
    push(v, 'eve', addDays(start, -1), 'Mañana se ven', `Mañana empieza ${name}. Ya casi.`);
    push(v, 'start', start, 'Hoy se ven', `Hoy empieza ${name}. Disfrútense mucho.`);
    if (end && end > start) {
      push(v, 'last', end, 'Último día juntos', `Aprovechen ${name}.`);
    }
    if (end && end >= start) {
      push(
        v,
        'after',
        addDays(end, 1),
        '¿Cómo les fue?',
        `Guarden la memoria de ${name} mientras está fresquita.`,
        `/memory/edit?date=${start}`,
      );
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}
