/**
 * Lógica pura de las visitas: cada vez que la pareja se ve en persona (Fase 11B).
 *
 * Desde la v0.17 (D159) una visita es una sola cosa desde que se planea: puede estar en el
 * futuro (planeada), en curso o ya haber pasado, y `end_date` null es "hasta nuevo aviso". Las
 * memorias no se marcan como visita: caen en la visita que cubre su fecha (`visitForDate`).
 * Todas las fechas son 'YYYY-MM-DD' (día calendario de la pareja); "hoy" siempre se pasa de fuera.
 */
import { addDays, daysBetween, daysInMonth, parseIsoDate, toIsoDate, type IsoDate } from './dates';
import { MONTH_NAMES } from './dateParts';

/** Lo mínimo de una fila de `visits` que necesita la lógica. */
export type VisitLike = {
  id: string;
  start_date: string;
  /** null = hasta nuevo aviso. */
  end_date: string | null;
  title?: string | null;
  emoji?: string | null;
};

/** Máximo de días que dura una visita (igual que el servidor: end - start <= 365). */
export const MAX_VISIT_DAYS = 366;
export const VISIT_PLACE_MAX = 80;
export const VISIT_NOTE_MAX = 280;
export const VISIT_TITLE_MAX = 60;
export const VISIT_EMOJI_MAX = 16;

const day = (iso: string): IsoDate => iso.slice(0, 10);

/**
 * Último día que cuenta de la visita: su `end_date`, o si es abierta, hoy (y nunca antes de que
 * empiece). Así una visita "hasta nuevo aviso" cuenta hasta hoy en estadísticas y calendario.
 */
export function effectiveEnd(
  v: Pick<VisitLike, 'start_date' | 'end_date'>,
  today: string,
): IsoDate {
  const start = day(v.start_date);
  if (v.end_date) return day(v.end_date);
  const t = day(today);
  return t > start ? t : start;
}

/** Días que dura la visita, contando llegada y despedida (abierta: hasta hoy). */
export function visitLength(v: Pick<VisitLike, 'start_date' | 'end_date'>, today = ''): number {
  return daysBetween(day(v.start_date), effectiveEnd(v, today || day(v.start_date))) + 1;
}

/** ¿Se encimen dos rangos (extremos incluidos)? `end` null = sin fin. */
export function rangesOverlap(
  a: { start: string; end: string | null },
  b: { start: string; end: string | null },
): boolean {
  return (
    (b.end === null || day(a.start) <= day(b.end)) && (a.end === null || day(b.start) <= day(a.end))
  );
}

/**
 * Mismo criterio que `save_visit`: fecha de inicio real; si hay fin, real, >= inicio y <= 366
 * días. `end` null es "hasta nuevo aviso". Puede estar en el futuro (planeada).
 */
export function validateVisit(input: {
  start: string | null | undefined;
  end: string | null | undefined;
}): 'invalid_visit' | null {
  const { start, end } = input;
  if (!parseIsoDate(start)) return 'invalid_visit';
  if (end === null || end === undefined) return null;
  if (!parseIsoDate(end)) return 'invalid_visit';
  const s = day(start as string);
  const e = day(end);
  if (e < s) return 'invalid_visit';
  if (daysBetween(s, e) + 1 > MAX_VISIT_DAYS) return 'invalid_visit';
  return null;
}

/** ¿Con qué otra visita (distinta de `ignoreId`) se encima este rango? */
export function findOverlap<T extends VisitLike>(
  visits: readonly T[],
  range: { start: string; end: string | null },
  ignoreId?: string,
): T | null {
  return (
    visits.find(
      (v) =>
        v.id !== ignoreId &&
        rangesOverlap(range, {
          start: day(v.start_date),
          end: v.end_date ? day(v.end_date) : null,
        }),
    ) ?? null
  );
}

function byStart<T extends VisitLike>(visits: readonly T[]): T[] {
  const endKey = (v: VisitLike) => v.end_date ?? '9999-12-31';
  return [...visits].sort((a, b) =>
    a.start_date === b.start_date
      ? endKey(a) < endKey(b)
        ? -1
        : 1
      : a.start_date < b.start_date
        ? -1
        : 1,
  );
}

export type VisitStats<T extends VisitLike = VisitLike> = {
  /** Visitas que ya empezaron (las planeadas no cuentan). */
  count: number;
  daysTogether: number;
  daysApart: number;
  /** 0–100 entero; null si no hay periodo que medir. */
  pctTogether: number | null;
  longestVisit: number | null;
  /** Días entre una visita y la siguiente (sin contar las visitas). */
  longestGap: number | null;
  averageGap: number | null;
  /** La que está en curso hoy. */
  current: T | null;
  /** La planeada más próxima (empieza después de hoy). */
  next: T | null;
  /** La más reciente que ya empezó. */
  last: T | null;
  /** 0 si están juntos; null si nunca se han visto. */
  daysSinceLast: number | null;
};

/**
 * Estadísticas dentro de [inicio, hoy]. Inicio = `start` (aniversario) o, si no hay o es posterior
 * a la primera visita, la primera visita. Una visita en curso cuenta hasta hoy.
 */
export function visitStats<T extends VisitLike>(
  visits: readonly T[],
  opts: { start: string | null; today: string },
): VisitStats<T> {
  const { today } = opts;
  const started = byStart(visits).filter((v) => day(v.start_date) <= today);
  const first = started[0];
  const anniversary = opts.start && parseIsoDate(opts.start) ? day(opts.start) : null;
  let periodStart: IsoDate | null = anniversary;
  if (first && (!periodStart || periodStart > day(first.start_date))) {
    periodStart = day(first.start_date);
  }
  const periodDays = periodStart && periodStart <= today ? daysBetween(periodStart, today) + 1 : 0;

  // Rangos recortados a hoy, fusionando traslapes por si llegara algo inconsistente.
  const clipped: { start: IsoDate; end: IsoDate }[] = [];
  for (const v of started) {
    const end = effectiveEnd(v, today);
    const range = { start: day(v.start_date), end: end > today ? today : end };
    const prev = clipped[clipped.length - 1];
    if (prev && range.start <= prev.end) {
      if (range.end > prev.end) prev.end = range.end;
    } else clipped.push(range);
  }

  let together = 0;
  const gaps: number[] = [];
  let longestVisit: number | null = null;
  clipped.forEach((r, i) => {
    const len = daysBetween(r.start, r.end) + 1;
    together += len;
    if (longestVisit === null || len > longestVisit) longestVisit = len;
    const prev = clipped[i - 1];
    if (prev) {
      const gap = daysBetween(prev.end, r.start) - 1;
      if (gap > 0) gaps.push(gap);
    }
  });

  const current = started.find((v) => effectiveEnd(v, today) >= today);
  // La más reciente por inicio (con el mismo inicio, la que termina después).
  const last = started[started.length - 1] ?? null;
  const lastEnd = clipped[clipped.length - 1]?.end ?? null;

  return {
    count: started.length,
    daysTogether: together,
    daysApart: Math.max(0, periodDays - together),
    pctTogether: periodDays > 0 ? Math.round((together * 100) / periodDays) : null,
    longestVisit,
    longestGap: gaps.length ? Math.max(...gaps) : null,
    averageGap: gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
    current: current ?? null,
    next: byStart(visits).find((v) => day(v.start_date) > today) ?? null,
    last,
    daysSinceLast: current ? 0 : lastEnd ? daysBetween(lastEnd, today) : null,
  };
}

export type CalendarDay = {
  day: number;
  iso: IsoDate;
  /** Día de una visita que ya pasó o que es hoy. */
  together: boolean;
  /** Día de una visita planeada (todavía no llega). */
  planned: boolean;
  future: boolean;
  today: boolean;
};
export type CalendarMonth = {
  /** 1–12 */
  month: number;
  /** "ene", "feb"… */
  label: string;
  /** Casillas vacías antes del día 1 (semana que empieza en lunes). */
  offset: number;
  days: CalendarDay[];
};

const SHORT_MONTHS = MONTH_NAMES.map((m) => m.slice(0, 3));

/** Los 12 meses de un año con cada día marcado (juntos, futuro, hoy). */
export function visitCalendar(
  visits: readonly VisitLike[],
  year: number,
  today: string,
): CalendarMonth[] {
  const ranges = visits.map((v) => ({ start: day(v.start_date), end: effectiveEnd(v, today) }));
  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const first = new Date(0);
    first.setUTCFullYear(year, i, 1);
    const offset = (first.getUTCDay() + 6) % 7;
    const days: CalendarDay[] = [];
    for (let d = 1; d <= daysInMonth(year, month); d++) {
      const iso = toIsoDate({ year, month, day: d });
      days.push({
        day: d,
        iso,
        together: iso <= today && ranges.some((r) => r.start <= iso && iso <= r.end),
        planned: iso > today && ranges.some((r) => r.start <= iso && iso <= r.end),
        future: iso > today,
        today: iso === today,
      });
    }
    return { month, label: SHORT_MONTHS[i] ?? '', offset, days };
  });
}

/** Años que mostrar en el calendario, de menor a mayor, sin huecos; siempre incluye el de hoy. */
export function visitYears(visits: readonly VisitLike[], today: string): number[] {
  const currentYear = Number(today.slice(0, 4));
  let min = currentYear;
  let max = currentYear;
  for (const v of visits) {
    const a = Number(v.start_date.slice(0, 4));
    const b = Number((v.end_date ?? v.start_date).slice(0, 4));
    if (Number.isFinite(a)) min = Math.min(min, a);
    if (Number.isFinite(b)) max = Math.max(max, b);
  }
  return Array.from({ length: max - min + 1 }, (_, i) => min + i);
}

/**
 * "12–18 oct 2026" · "28 sep – 2 oct 2026" · "28 dic 2026 – 3 ene 2027" · "12 oct 2026" ·
 * "Desde el 12 oct 2026" (hasta nuevo aviso).
 */
export function visitRangeLabel(v: Pick<VisitLike, 'start_date' | 'end_date'>): string {
  const s = parseIsoDate(v.start_date);
  if (!s) return '';
  const mon = (m: number) => SHORT_MONTHS[m - 1] ?? '';
  if (v.end_date === null) return `Desde el ${s.day} ${mon(s.month)} ${s.year}`;
  const e = parseIsoDate(v.end_date);
  if (!e) return '';
  if (s.year === e.year && s.month === e.month && s.day === e.day) {
    return `${s.day} ${mon(s.month)} ${s.year}`;
  }
  if (s.year === e.year && s.month === e.month) {
    return `${s.day}–${e.day} ${mon(s.month)} ${s.year}`;
  }
  if (s.year === e.year) return `${s.day} ${mon(s.month)} – ${e.day} ${mon(e.month)} ${s.year}`;
  return `${s.day} ${mon(s.month)} ${s.year} – ${e.day} ${mon(e.month)} ${e.year}`;
}

/** Fecha más tardía a la que puede terminar una visita que empieza en `start` (para ayudas). */
export function maxVisitEnd(start: string): string {
  return addDays(day(start), MAX_VISIT_DAYS - 1);
}

/**
 * La visita en la que cae una fecha (para agrupar memorias): la que cubre ese día, con las
 * abiertas cubriendo hasta hoy. null si ese día no estaban juntos.
 */
export function visitForDate<T extends VisitLike>(
  visits: readonly T[],
  date: string,
  today: string,
): T | null {
  const d = day(date);
  return visits.find((v) => day(v.start_date) <= d && d <= effectiveEnd(v, today)) ?? null;
}

/** Nombre a mostrar: "💋 Vacaciones y besitos", o el respaldo si no tiene nombre. */
export function visitTitle(v: Pick<VisitLike, 'title' | 'emoji'>, fallback = 'Su visita'): string {
  const title = v.title?.trim() || fallback;
  const emoji = v.emoji?.trim();
  return emoji ? `${emoji} ${title}` : title;
}

/** En qué momento están: juntos en una visita, esperando una planeada o separados sin plan. */
export type VisitPhase<T extends VisitLike = VisitLike> =
  | {
      phase: 'together';
      visit: T;
      /** Día de la visita (llegada = 1). */
      day: number;
      /** Días que dura; null si es hasta nuevo aviso. */
      totalDays: number | null;
      /** Días que quedan después de hoy; null si es hasta nuevo aviso. */
      daysLeft: number | null;
    }
  | {
      phase: 'planned';
      visit: T;
      daysUntil: number;
      /** Último día que se vieron antes (para medir la espera); null si nunca. */
      lastEnd: IsoDate | null;
    }
  | {
      phase: 'apart';
      /** La última visita que ya terminó; null si nunca se han visto. */
      last: T | null;
      /** Días desde que se despidieron; null si nunca. */
      daysSince: number | null;
    };

export function visitPhase<T extends VisitLike>(
  visits: readonly T[],
  today: string,
): VisitPhase<T> {
  const t = day(today);
  const sorted = byStart(visits);
  const current = sorted.find((v) => day(v.start_date) <= t && effectiveEnd(v, t) >= t);
  if (current) {
    const start = day(current.start_date);
    const totalDays = current.end_date ? visitLength(current) : null;
    return {
      phase: 'together',
      visit: current,
      day: daysBetween(start, t) + 1,
      totalDays,
      daysLeft: current.end_date ? daysBetween(t, day(current.end_date)) : null,
    };
  }
  const past = sorted.filter((v) => day(v.start_date) <= t);
  const lastPast = past[past.length - 1] ?? null;
  const lastEnd = lastPast ? effectiveEnd(lastPast, t) : null;
  const next = sorted.find((v) => day(v.start_date) > t);
  if (next) {
    return {
      phase: 'planned',
      visit: next,
      daysUntil: daysBetween(t, day(next.start_date)),
      lastEnd,
    };
  }
  return { phase: 'apart', last: lastPast, daysSince: lastEnd ? daysBetween(lastEnd, t) : null };
}

/** Días después de despedirse en que se invita a guardar la memoria de la visita. */
export const AFTER_VISIT_DAYS = 3;

/**
 * La visita que acaba de terminar (hace 1 a `AFTER_VISIT_DAYS` días), para invitar a guardar su
 * memoria. null si no hay o si ya empezó otra.
 */
export function justEndedVisit<T extends VisitLike>(visits: readonly T[], today: string): T | null {
  const t = day(today);
  if (visitPhase(visits, t).phase === 'together') return null;
  const ended = byStart(visits).filter((v) => v.end_date !== null && day(v.end_date) < t);
  const last = ended[ended.length - 1];
  if (!last?.end_date) return null;
  const since = daysBetween(day(last.end_date), t);
  return since >= 1 && since <= AFTER_VISIT_DAYS ? last : null;
}

export type VisitsHighlight = { value: string; label: string };

/**
 * El dato protagonista del bloque de visitas en Memorias: "Juntos" si están en una visita,
 * los días sin verse si ya se vieron alguna vez, o nada si aún no hay visitas.
 */
export function visitsHighlight(
  stats: Pick<VisitStats, 'count' | 'current' | 'daysSinceLast' | 'daysTogether'>,
  today: string,
): VisitsHighlight | null {
  if (stats.count === 0) return null;
  if (stats.current) {
    const n = daysBetween(day(stats.current.start_date), today) + 1;
    return { value: 'Juntos', label: `Día ${n} de esta visita` };
  }
  const since = stats.daysSinceLast ?? 0;
  return {
    value: String(since),
    label: since === 1 ? 'día sin verse' : 'días sin verse',
  };
}

export type VisitDraftIssue<T extends VisitLike = VisitLike> =
  | { field: 'start' | 'end'; code: 'invalid' | 'end_before_start' | 'too_long' }
  | { field: 'end'; code: 'overlap'; clash: T };

/**
 * Primer problema de un borrador de visita (el que el editor muestra antes de guardar), con el
 * mismo criterio que el servidor. `end` null = hasta nuevo aviso. null si todo está bien.
 */
export function visitDraftIssue<T extends VisitLike>(
  visits: readonly T[],
  range: { start: string | null | undefined; end: string | null | undefined },
  ignoreId?: string,
): VisitDraftIssue<T> | null {
  const { start, end } = range;
  if (!parseIsoDate(start)) return { field: 'start', code: 'invalid' };
  const s = day(start as string);
  if (end !== null && end !== undefined) {
    if (!parseIsoDate(end)) return { field: 'end', code: 'invalid' };
    if (day(end) < s) return { field: 'end', code: 'end_before_start' };
    if (daysBetween(s, day(end)) + 1 > MAX_VISIT_DAYS) return { field: 'end', code: 'too_long' };
  }
  const clash = findOverlap(visits, { start: s, end: end ? day(end) : null }, ignoreId);
  return clash ? { field: 'end', code: 'overlap', clash } : null;
}
