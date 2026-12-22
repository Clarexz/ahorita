/**
 * Qué se festeja hoy (v0.18.2, D171): el día de verse, aniversario, hito de días, récord de racha
 * y mesario. Cada uno sale solo una vez y, si coinciden varios, solo el más importante.
 */
import {
  daysBetween,
  daysTogether,
  parseIsoDate,
  upcomingMilestones,
  type IsoDate,
  type MilestoneKind,
} from './dates';
import { visitPhase, type VisitLike } from './visits';

/** Del más al menos importante. */
export const CELEBRATION_KINDS = [
  'visit',
  'anniversary',
  'days',
  'record',
  'monthiversary',
] as const;
export type CelebrationKind = (typeof CELEBRATION_KINDS)[number];

export function isCelebrationKind(x: unknown): x is CelebrationKind {
  return (CELEBRATION_KINDS as readonly unknown[]).includes(x);
}

/** `id` distingue dos festejos del mismo tipo (otra visita, otro número). */
export type Celebration = { kind: CelebrationKind; id: string; previous?: number };

/** El hito de ese tipo que cae justo hoy: 1,000 días, 46 meses, 3 años; si no, null. */
export function milestoneToday(
  anniversary: IsoDate | null | undefined,
  today: IsoDate,
  kind: MilestoneKind,
): number | null {
  if (!anniversary || !parseIsoDate(anniversary) || !parseIsoDate(today)) return null;
  if (daysTogether(anniversary, today) < 1) return null;
  const [next] = upcomingMilestones(anniversary, today, { kinds: [kind], limit: 1 });
  return next?.daysUntil === 0 ? next.value : null;
}

export type ReunionDay = {
  start: IsoDate;
  /** Días desde que se despidieron la vez anterior; null si es la primera visita apuntada. */
  waited: number | null;
};

/** Si hoy empieza una visita (el día de verse), cuánto esperaron; si no, null. */
export function reunionToday(visits: readonly VisitLike[], today: IsoDate): ReunionDay | null {
  const phase = visitPhase(visits, today);
  if (phase.phase !== 'together' || phase.day !== 1) return null;
  const ends = visits
    .filter((v) => v !== phase.visit && v.start_date < today)
    .map((v) => v.end_date ?? v.start_date)
    .sort();
  const last = ends[ends.length - 1];
  return { start: today, waited: last ? daysBetween(last, today) : null };
}

/** Los festejos que tocan por la fecha (todo menos el récord). */
export function datedCelebrations(input: {
  anniversary: IsoDate | null;
  visits: readonly VisitLike[];
  today: IsoDate;
}): Celebration[] {
  const { anniversary, visits, today } = input;
  const out: Celebration[] = [];
  if (reunionToday(visits, today)) out.push({ kind: 'visit', id: today });
  for (const kind of ['anniversary', 'days', 'monthiversary'] as const) {
    const value = milestoneToday(anniversary, today, kind);
    if (value !== null) out.push({ kind, id: String(value) });
  }
  return out;
}

/**
 * Lo que este celular recuerda del récord. El servidor solo da la racha y la mejor de todas, que
 * suben juntas mientras la racha es récord: por eso se guarda la marca que hay que superar.
 */
export type RecordState = {
  best: number;
  /** La racha de hoy ya es el récord (y ya se festejó, o ya lo era al instalar). */
  riding: boolean;
};

export function trackRecord(
  prev: RecordState | null,
  streak: { current: number; best: number },
): { state: RecordState; broke: { days: number; previous: number } | null } {
  const { current, best } = streak;
  // Caché vieja: el récord nunca baja, así que esta lectura ya no cuenta.
  if (prev && best < prev.best) return { state: prev, broke: null };
  if (current < best) return { state: { best, riding: false }, broke: null };
  if (prev && !prev.riding) {
    if (current <= prev.best) return { state: prev, broke: null };
    if (prev.best > 0) {
      return {
        state: { best, riding: true },
        broke: { days: current, previous: prev.best },
      };
    }
  }
  return { state: { best, riding: true }, broke: null };
}

export type CelebrationMemory = {
  coupleId: string;
  record: RecordState | null;
  shown: { date: IsoDate; kind: CelebrationKind; id: string } | null;
};

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** Lee lo guardado; si viene roto o es de otra pareja, empieza de cero. */
export function parseCelebrationMemory(raw: string | null, coupleId: string): CelebrationMemory {
  const empty: CelebrationMemory = { coupleId, record: null, shown: null };
  let value: unknown;
  try {
    value = JSON.parse(raw ?? '');
  } catch {
    return empty;
  }
  if (!isObject(value) || value.coupleId !== coupleId) return empty;
  const { record, shown } = value;
  return {
    coupleId,
    record:
      isObject(record) && Number.isInteger(record.best) && typeof record.riding === 'boolean'
        ? { best: record.best as number, riding: record.riding }
        : null,
    shown:
      isObject(shown) &&
      typeof shown.date === 'string' &&
      typeof shown.id === 'string' &&
      isCelebrationKind(shown.kind)
        ? { date: shown.date, kind: shown.kind, id: shown.id }
        : null,
  };
}

const rank = (kind: CelebrationKind) => CELEBRATION_KINDS.indexOf(kind);

/**
 * Decide si toca festejar. Los que pierden contra uno más importante no quedan pendientes. Si más
 * tarde el mismo día llega uno **más** importante (p. ej. apuntan la visita), ese sí sale.
 */
export function decideCelebration(
  memory: CelebrationMemory,
  input: {
    today: IsoDate;
    dated: readonly Celebration[];
    streak: { current: number; best: number } | null;
  },
): { memory: CelebrationMemory; show: Celebration | null } {
  const { today, dated, streak } = input;
  const tracked = streak ? trackRecord(memory.record, streak) : null;
  const candidates = [...dated];
  if (tracked?.broke) {
    const { days, previous } = tracked.broke;
    candidates.push({ kind: 'record', id: String(days), previous });
  }
  candidates.sort((a, b) => rank(a.kind) - rank(b.kind));
  const top = candidates[0] ?? null;
  const shown = memory.shown?.date === today ? memory.shown : null;
  const show =
    top &&
    (!shown ||
      rank(top.kind) < rank(shown.kind) ||
      (top.kind === shown.kind && top.id !== shown.id))
      ? top
      : null;
  return {
    memory: {
      coupleId: memory.coupleId,
      record: tracked ? tracked.state : memory.record,
      shown: show ? { date: today, kind: show.kind, id: show.id } : memory.shown,
    },
    show,
  };
}
