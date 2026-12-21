/**
 * Lógica pura de los widgets de Android (Fase 5).
 *
 * La app guarda un *snapshot* con los datos de entrada (aniversario, zona horaria, nombres,
 * cumpleaños, mood de tu pareja…) y los widgets derivan lo que muestran con `widgetModel` al
 * dibujarse. Así los días juntos y la cuenta regresiva avanzan solos con la actualización
 * periódica aunque nadie abra la app; solo el mood necesita volver a leer del servidor.
 */
import {
  daysBetween,
  daysTogether,
  formatNumber,
  parseIsoDate,
  todayIn,
  type IsoDate,
} from './dates';
import { simplifyStroke, type Stroke } from './drawing';
import { featuredCountdown, type CountdownKind, type EventInput } from './events';
import { DEFAULT_FRUITS, resolveFruits, type FruitKey } from './fruits';
import { moodLabel } from './mood';
import { isStoryActive, storyAgo, type StoryBg, type StoryFont, type StoryKind } from './stories';
import { DEFAULT_TIME_ZONE } from './timezone';
import { visitPhase, type VisitLike } from './visits';
import { waitProgress, type WaitProgress } from './waitProgress';

export { nextBirthday } from './events';

export const WIDGET_SNAPSHOT_VERSION = 6;
/** Versiones anteriores que aún se leen (se completan los campos nuevos al parsear). */
const COMPATIBLE_VERSIONS: readonly number[] = [4, 5, WIDGET_SNAPSHOT_VERSION];
/** Cuántas visitas ya terminadas se guardan (para "desde que se vieron" de la media luna). */
export const MAX_VISIT_ENDS = 5;
/** Cuántas visitas planeadas o en curso se guardan. */
export const MAX_SNAPSHOT_UPCOMING = 5;

/** Clases de widget: qué dato muestra cada uno (el orden es el del selector de Android). */
export const WIDGET_KINDS = [
  'DaysTogether',
  'PartnerMood',
  'Countdown',
  'PartnerStory',
  'Distance',
  'Streak',
  'PartnerMessage',
] as const;
export type WidgetKind = (typeof WIDGET_KINDS)[number];

/** Estilos de dibujo: formas de fruta (`tonal`) o blanco translúcido (`frost`, "Escarcha"). */
export const WIDGET_STYLES = ['tonal', 'frost'] as const;
export type WidgetStyle = (typeof WIDGET_STYLES)[number];

/** Sufijo del nombre registrado de la variante Escarcha (`DaysTogetherFrost`). */
export const FROST_SUFFIX = 'Frost';

/** Nombre con el que se registra un widget (app.config.ts y el task handler). */
export type WidgetName = WidgetKind | `${WidgetKind}${typeof FROST_SUFFIX}`;

/**
 * Todos los widgets registrados: cada clase en tonal y, justo después, en Escarcha. Los nombres
 * tonales no cambian nunca (los widgets ya puestos en la pantalla de inicio siguen funcionando).
 */
export const WIDGET_NAMES: readonly WidgetName[] = WIDGET_KINDS.flatMap((kind): WidgetName[] => [
  kind,
  `${kind}${FROST_SUFFIX}`,
]);

export function isWidgetName(name: string): name is WidgetName {
  return (WIDGET_NAMES as readonly string[]).includes(name);
}

/** Clase de un widget registrado (`PartnerMoodFrost` → `PartnerMood`). */
export function widgetKind(name: WidgetName): WidgetKind {
  return isKind(name) ? name : (name.slice(0, -FROST_SUFFIX.length) as WidgetKind);
}

function isKind(name: string): name is WidgetKind {
  return (WIDGET_KINDS as readonly string[]).includes(name);
}

export function widgetStyle(name: WidgetName): WidgetStyle {
  return isKind(name) ? 'tonal' : 'frost';
}

export function widgetNameFor(kind: WidgetKind, style: WidgetStyle): WidgetName {
  return style === 'frost' ? `${kind}${FROST_SUFFIX}` : kind;
}

/** A dónde lleva tocar cada clase de widget (deep link `ahorita://<ruta>`). */
export const WIDGET_ROUTES: Record<WidgetKind, string> = {
  DaysTogether: '/',
  PartnerMood: '/moods',
  Countdown: '/events',
  PartnerStory: '/stories',
  Distance: '/distance',
  Streak: '/questions',
  PartnerMessage: '/moods',
};

/** Pasado este tiempo el snapshot se considera viejo y el widget intenta refrescar del servidor. */
export const SNAPSHOT_STALE_MS = 60 * 60 * 1000;

export type SnapshotPerson = { name: string; birthday: IsoDate | null };
export type SnapshotMood = { emoji: string; note: string | null; at: string };

/** Tolerancia (en unidades del lienzo 900x1600) con la que se simplifican los trazos del widget. */
export const WIDGET_STROKE_TOLERANCE = 4;

/** Story activa más nueva de tu pareja, tal como se guarda en el snapshot. */
export type SnapshotStory = {
  id: string;
  kind: StoryKind;
  createdAt: string;
  expiresAt: string;
  /** `data:image/jpeg;base64,…` de la miniatura (solo photo, y solo si pesa poco). */
  thumb: string | null;
  /** text: el texto; photo: el pie de foto (si hay). */
  text: string | null;
  bg: StoryBg | null;
  font: StoryFont | null;
  /** drawing: trazos ya simplificados. */
  strokes: Stroke[] | null;
  /** v5: ¿ya la vi yo? Ausente en snapshots viejos (se toma como no vista). */
  seen?: boolean;
};

/** Un lado de la distancia: null = esa persona no comparte su ubicación. */
export type SnapshotPlace = { city: string | null; at: string } | null;

/** Fase 8: distancia entre los dos (km solo si los dos comparten). */
export type SnapshotDistance = {
  me: SnapshotPlace;
  partner: SnapshotPlace;
  km: number | null;
  /** v0.13.4: están en el mismo lugar (`isTogether`); ausente en snapshots viejos. */
  together?: boolean;
};

/** Evento guardado en el snapshot: `createdAt` sirve para el avance de La próxima vez. */
export type SnapshotEvent = EventInput & { createdAt?: string | null };

/** v6: una visita tal como se guarda en el snapshot (`end` null = hasta nuevo aviso). */
export type SnapshotVisit = {
  id: string;
  start: IsoDate;
  end: IsoDate | null;
  title: string | null;
  emoji: string | null;
};

/** Fase 12A: racha de preguntas (null = aún no se lee). */
export type SnapshotStreak = { current: number; answeredToday: boolean };

/** Fruta de cada quien, ya resuelta con `resolveFruits` (partner null = sin pareja). */
export type SnapshotFruits = { me: FruitKey; partner: FruitKey | null };

export type WidgetStatus = 'ready' | 'signed_out' | 'no_couple';

export type WidgetSnapshot = {
  version: typeof WIDGET_SNAPSHOT_VERSION;
  status: WidgetStatus;
  anniversary: IsoDate | null;
  timezone: string;
  me: SnapshotPerson | null;
  partner: SnapshotPerson | null;
  partnerMood: SnapshotMood | null;
  /** Fase 8: eventos de la pareja (fechas propias y visitas) para la cuenta regresiva. */
  events: SnapshotEvent[];
  /** Fase 8: distancia (null si nadie comparte o aún no se lee). */
  distance: SnapshotDistance | null;
  /** Id de tu pareja (para abrir su story desde el widget). */
  partnerId: string | null;
  /** Fase 6: la story activa más nueva de tu pareja. */
  partnerStory: SnapshotStory | null;
  /** Fase 12A: frutas de los dos (v4). */
  fruits: SnapshotFruits;
  /** Fase 12A: racha de preguntas (v4). */
  streak: SnapshotStreak | null;
  /**
   * v6: visitas (tabla `visits`): las planeadas o en curso y las últimas ya terminadas. En v5 solo
   * existía `visitEnds`; al leerlo se derivan visitas sin nombre.
   */
  visits: SnapshotVisit[];
  /** ISO del momento en que se armó el snapshot. */
  updatedAt: string;
};

export type { CountdownKind };
export type WidgetCountdown = {
  kind: CountdownKind;
  title: string;
  emoji: string | null;
  date: IsoDate;
  daysUntil: number;
  /** 0 a 1: qué tanto de la espera ya pasó (ver `waitProgress`). */
  progress: number;
  /** Con qué se midió el avance (desde cuándo, cuántos días). */
  wait: WaitProgress;
};

/** Están juntos en una visita (en lugar de una cuenta regresiva). */
export type WidgetTogether = {
  title: string;
  emoji: string | null;
  /** Día de la visita (llegada = 1). */
  day: number;
  /** null = hasta nuevo aviso. */
  totalDays: number | null;
  /** Días que quedan después de hoy; null = hasta nuevo aviso. */
  daysLeft: number | null;
};

export type WidgetDistance = {
  km: number | null;
  /** Están en el mismo lugar (solo si los dos comparten). */
  together: boolean;
  myCity: string | null;
  partnerCity: string | null;
  /** ¿Compartes tú / tu pareja? */
  meSharing: boolean;
  partnerSharing: boolean;
  /** "hace 2 h" de la última ubicación de tu pareja ('' si no comparte). */
  partnerAgo: string;
};

export type WidgetStory = Pick<
  SnapshotStory,
  'id' | 'kind' | 'thumb' | 'text' | 'bg' | 'font' | 'strokes'
> & { ago: string; /** ¿Ya la viste? */ seen: boolean };

export type WidgetModel = {
  status: WidgetStatus;
  today: IsoDate;
  /** Día de relación (aniversario = día 1); null sin aniversario o si aún no llega. */
  daysTogether: number | null;
  /** Días que faltan para el aniversario si todavía no llega (si no, null). */
  daysUntilStart: number | null;
  partnerName: string;
  partnerMood: { emoji: string; label: string | null; note: string | null; ago: string } | null;
  fruits: SnapshotFruits;
  streak: SnapshotStreak | null;
  nextEvent: WidgetCountdown | null;
  /** Si están juntos en una visita hoy; el widget de cuenta regresiva muestra esto. */
  together: WidgetTogether | null;
  distance: WidgetDistance | null;
  partnerId: string | null;
  /** Solo si sigue activa al dibujar. */
  partnerStory: WidgetStory | null;
  stale: boolean;
};

/** Fila de `visits` (o lo mínimo de ella) que acepta el snapshot. */
export type VisitInput = {
  id: string;
  start_date: string;
  end_date: string | null;
  title?: string | null;
  emoji?: string | null;
};

export type SnapshotInput = {
  anniversary: string | null | undefined;
  timezone: string | null | undefined;
  me: { name: string | null | undefined; birthday: string | null | undefined } | null;
  partner: { name: string | null | undefined; birthday: string | null | undefined } | null;
  partnerMood: { emoji: string; note: string | null; created_at: string } | null;
  events?: readonly (EventInput & { created_at?: string | null })[];
  /** Visitas de la tabla `visits`. */
  visits?: readonly VisitInput[];
  distance?: SnapshotDistance | null;
  fruits?: SnapshotFruits;
  streak?: SnapshotStreak | null;
  partnerId?: string | null;
  partnerStory?: {
    id: string;
    kind: StoryKind;
    created_at: string;
    expires_at: string;
    thumb?: string | null;
    text?: string | null;
    bg?: StoryBg | null;
    font?: StoryFont | null;
    strokes?: Stroke[] | null;
    /** ¿Ya la vi yo (story_views con mi user_id)? */
    seen?: boolean;
  } | null;
  now?: Date;
};

const cleanDate = (d: string | null | undefined): IsoDate | null =>
  parseIsoDate(d) ? (d as string).slice(0, 10) : null;

const cleanName = (n: string | null | undefined, fallback: string): string =>
  n && n.trim() ? n.trim() : fallback;

function person(p: SnapshotInput['me'], fallback: string): SnapshotPerson | null {
  if (!p) return null;
  return { name: cleanName(p.name, fallback), birthday: cleanDate(p.birthday) };
}

function cleanStory(v: SnapshotInput['partnerStory']): SnapshotStory | null {
  if (!v) return null;
  return {
    id: v.id,
    kind: v.kind,
    createdAt: v.created_at,
    expiresAt: v.expires_at,
    thumb: v.kind === 'photo' ? (v.thumb ?? null) : null,
    text: v.text?.trim() || null,
    bg: v.bg ?? null,
    font: v.font ?? null,
    strokes:
      v.kind === 'drawing' && v.strokes
        ? v.strokes.map((st) => ({ ...st, p: simplifyStroke(st.p, WIDGET_STROKE_TOLERANCE) }))
        : null,
    seen: v.seen === true,
  };
}

/** Una fila de `visits` ya limpia para el snapshot (null si la fecha de inicio no es válida). */
function cleanVisit(v: VisitInput): SnapshotVisit | null {
  const start = cleanDate(v.start_date);
  if (!start) return null;
  const end = cleanDate(v.end_date);
  return {
    id: v.id,
    start,
    // Un fin anterior al inicio no tiene sentido: se trata como un solo día.
    end: end && end < start ? start : end,
    title: v.title?.trim() || null,
    emoji: v.emoji?.trim() || null,
  };
}

/**
 * Las visitas que guarda el snapshot: hasta `MAX_SNAPSHOT_UPCOMING` planeadas o en curso (las más
 * próximas) y las últimas `MAX_VISIT_ENDS` ya terminadas, de la más antigua a la más nueva.
 */
export function snapshotVisits(
  visits: readonly VisitInput[] | undefined,
  today: IsoDate,
): SnapshotVisit[] {
  const clean = (visits ?? [])
    .map(cleanVisit)
    .filter((v): v is SnapshotVisit => v !== null)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const ended = (v: SnapshotVisit) => v.end !== null && v.end < today;
  return [
    ...clean.filter(ended).slice(-MAX_VISIT_ENDS),
    ...clean.filter((v) => !ended(v)).slice(0, MAX_SNAPSHOT_UPCOMING),
  ];
}

/** `end` de las visitas ya terminadas (<= hoy), de la más nueva a la más vieja. */
export function pastVisitEnds(visits: readonly SnapshotVisit[], today: IsoDate): IsoDate[] {
  return visits
    .map((v) => v.end)
    .filter((d): d is IsoDate => d !== null && d <= today)
    .sort()
    .reverse();
}

const toVisitLike = (v: SnapshotVisit): VisitLike => ({
  id: v.id,
  start_date: v.start,
  end_date: v.end,
  title: v.title,
  emoji: v.emoji,
});

/** La story activa más nueva de `userId` (null si no hay). */
export function latestActiveStory<
  T extends { user_id: string; created_at: string; expires_at: string; deleted_at: string | null },
>(stories: readonly T[], userId: string | null | undefined, now: Date): T | null {
  if (!userId) return null;
  let best: T | null = null;
  for (const s of stories) {
    if (s.user_id !== userId || !isStoryActive(s, now)) continue;
    if (!best || Date.parse(s.created_at) > Date.parse(best.created_at)) best = s;
  }
  return best;
}

const defaultFruits = (hasPartner: boolean): SnapshotFruits => ({
  me: DEFAULT_FRUITS[0],
  partner: hasPartner ? DEFAULT_FRUITS[1] : null,
});

function cleanStreak(v: SnapshotStreak | null | undefined): SnapshotStreak | null {
  if (!v || !Number.isFinite(v.current)) return null;
  return { current: Math.max(0, Math.trunc(v.current)), answeredToday: Boolean(v.answeredToday) };
}

type FruitProfile = { id: string; fruit?: string | null };

/**
 * Frutas de los dos con `resolveFruits`. `profiles.fruit` puede no existir aún en el servidor:
 * se lee de forma defensiva y, si falta, caen Sandía / Mango.
 */
export function snapshotFruits(
  me: FruitProfile | null | undefined,
  partner: FruitProfile | null | undefined,
): SnapshotFruits {
  if (!me) return { me: DEFAULT_FRUITS[0], partner: partner ? DEFAULT_FRUITS[1] : null };
  return resolveFruits(
    { id: me.id, fruit: me.fruit },
    partner ? { id: partner.id, fruit: partner.fruit } : null,
  );
}

/** Lee `fruit` de una fila de `profiles` sin depender de que el tipo ya lo traiga. */
export function profileFruit(row: object | null | undefined): FruitProfile | null {
  if (!row || !('id' in row) || typeof row.id !== 'string') return null;
  const fruit = (row as { fruit?: unknown }).fruit;
  return { id: row.id, fruit: typeof fruit === 'string' ? fruit : null };
}

/** Snapshot de una sesión con pareja lista. */
export function buildWidgetSnapshot(input: SnapshotInput): WidgetSnapshot {
  return {
    version: WIDGET_SNAPSHOT_VERSION,
    status: 'ready',
    anniversary: cleanDate(input.anniversary),
    timezone: input.timezone || DEFAULT_TIME_ZONE,
    me: person(input.me, 'Tú'),
    partner: person(input.partner, 'Tu pareja'),
    partnerMood: input.partnerMood
      ? {
          emoji: input.partnerMood.emoji,
          note: input.partnerMood.note?.trim() || null,
          at: input.partnerMood.created_at,
        }
      : null,
    events: (input.events ?? []).map((e) => ({
      id: e.id,
      kind: e.kind,
      title: e.title,
      emoji: e.emoji,
      date: e.date.slice(0, 10),
      recurring_yearly: e.recurring_yearly,
      createdAt: e.created_at ?? null,
    })),
    distance: input.distance ?? null,
    fruits: input.fruits ?? defaultFruits(input.partner !== null),
    streak: cleanStreak(input.streak),
    partnerId: input.partnerId ?? null,
    partnerStory: cleanStory(input.partnerStory),
    visits: snapshotVisits(
      input.visits,
      todayIn(input.timezone || DEFAULT_TIME_ZONE, input.now ?? new Date()),
    ),
    updatedAt: (input.now ?? new Date()).toISOString(),
  };
}

/** Snapshot vacío (sin sesión o sin pareja): los widgets invitan a abrir la app. */
export function emptyWidgetSnapshot(status: Exclude<WidgetStatus, 'ready'>, now = new Date()) {
  const s: WidgetSnapshot = {
    version: WIDGET_SNAPSHOT_VERSION,
    status,
    anniversary: null,
    timezone: DEFAULT_TIME_ZONE,
    me: null,
    partner: null,
    partnerMood: null,
    events: [],
    distance: null,
    fruits: defaultFruits(false),
    streak: null,
    partnerId: null,
    partnerStory: null,
    visits: [],
    updatedAt: now.toISOString(),
  };
  return s;
}

/** Valida lo que se leyó del almacenamiento (JSON de otra versión o corrupto → null). */
export function parseWidgetSnapshot(raw: string | null | undefined): WidgetSnapshot | null {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const s = v as Partial<WidgetSnapshot>;
    if (typeof s.version !== 'number' || !COMPATIBLE_VERSIONS.includes(s.version)) return null;
    if (s.status !== 'ready' && s.status !== 'signed_out' && s.status !== 'no_couple') return null;
    if (typeof s.updatedAt !== 'string' || typeof s.timezone !== 'string') return null;
    // Un snapshot de la versión anterior no trae los campos nuevos: se completan. El v5 solo
    // traía `visitEnds`: de ahí salen visitas sin nombre (alcanzan para medir la espera).
    const legacyEnds = (s as { visitEnds?: unknown }).visitEnds;
    const visits: SnapshotVisit[] = Array.isArray(s.visits)
      ? s.visits
      : Array.isArray(legacyEnds)
        ? legacyEnds
            .filter((d): d is string => typeof d === 'string' && parseIsoDate(d) !== null)
            .map((d) => ({ id: `end-${d}`, start: d, end: d, title: null, emoji: null }))
        : [];
    const { visitEnds: _legacy, ...rest } = s as Partial<WidgetSnapshot> & { visitEnds?: unknown };
    return { ...rest, version: WIDGET_SNAPSHOT_VERSION, visits } as WidgetSnapshot;
  } catch {
    return null;
  }
}

/**
 * Marca como vista la story de tu pareja en el snapshot (sin ir al servidor). Devuelve el mismo
 * snapshot si no hay nada que cambiar (otra story, ya vista o sin snapshot).
 */
export function markStorySeenInSnapshot(
  s: WidgetSnapshot | null,
  storyId: string,
): WidgetSnapshot | null {
  const story = s?.partnerStory;
  if (!s || !story || story.id !== storyId || story.seen === true) return s;
  return { ...s, partnerStory: { ...story, seen: true } };
}

/** ¿Cambió algo que se vea en un widget? (ignora `updatedAt`). */
export function snapshotChanged(a: WidgetSnapshot | null, b: WidgetSnapshot): boolean {
  if (!a) return true;
  const strip = (s: WidgetSnapshot) => JSON.stringify({ ...s, updatedAt: '' });
  return strip(a) !== strip(b);
}

/**
 * Lo que muestra el widget de cuenta regresiva: la próxima visita si hay (D4), si no lo más
 * próximo entre hitos, cumpleaños y fechas propias. Hoy cuenta (daysUntil 0).
 */
export function nextCountdown(s: WidgetSnapshot, today: IsoDate): WidgetCountdown | null {
  const c = featuredCountdown({
    anniversary: s.anniversary,
    me: s.me,
    partner: s.partner,
    events: s.events ?? [],
    visits: (s.visits ?? []).map(toVisitLike),
    today,
  });
  if (!c) return null;
  const events = s.events ?? [];
  const own = c.key.startsWith('event:') ? events.find((e) => `event:${e.id}` === c.key) : null;
  const wait = waitProgress({
    today,
    target: c.date,
    visitEnds: pastVisitEnds(s.visits ?? [], today),
    createdAt: own?.createdAt ?? null,
  });
  return {
    kind: c.kind,
    title: c.title,
    emoji: c.emoji,
    date: c.date,
    daysUntil: c.daysUntil,
    progress: wait.progress,
    wait,
  };
}

/** Si están juntos en una visita hoy (null si no, o si la visita aún no empieza). */
export function togetherNow(
  visits: readonly SnapshotVisit[] | undefined,
  today: IsoDate,
): WidgetTogether | null {
  const phase = visitPhase((visits ?? []).map(toVisitLike), today);
  if (phase.phase !== 'together') return null;
  return {
    title: phase.visit.title?.trim() || 'Su visita',
    emoji: phase.visit.emoji?.trim() || null,
    day: phase.day,
    totalDays: phase.totalDays,
    daysLeft: phase.daysLeft,
  };
}

/** "ahorita", "hace 5 min", "hace 2 h", "ayer", "hace 3 días". */
export function formatAgo(fromIso: string, now: Date): string {
  const t = Date.parse(fromIso);
  if (Number.isNaN(t)) return '';
  const min = Math.floor((now.getTime() - t) / 60_000);
  if (min < 1) return 'ahorita';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ayer' : `hace ${formatNumber(d)} días`;
}

/** Distancia lista para dibujar. */
export function distanceModel(d: SnapshotDistance, now: Date): WidgetDistance {
  return {
    km: d.me && d.partner ? d.km : null,
    together: !!(d.me && d.partner && d.km !== null && d.together),
    myCity: d.me?.city ?? null,
    partnerCity: d.partner?.city ?? null,
    meSharing: d.me !== null,
    partnerSharing: d.partner !== null,
    partnerAgo: d.partner ? formatAgo(d.partner.at, now) : '',
  };
}

/** Lo que dibuja cada widget, calculado "ahora" a partir del snapshot. */
export function widgetModel(s: WidgetSnapshot | null, now: Date = new Date()): WidgetModel {
  const snap = s ?? emptyWidgetSnapshot('signed_out', now);
  const today = todayIn(snap.timezone, now);
  const ready = snap.status === 'ready';
  const diff = ready && snap.anniversary ? daysBetween(today, snap.anniversary) : null;
  const mood = ready ? snap.partnerMood : null;
  const story = ready ? snap.partnerStory : null;
  return {
    status: snap.status,
    today,
    daysTogether:
      diff !== null && diff <= 0 ? daysTogether(snap.anniversary as IsoDate, today) : null,
    daysUntilStart: diff !== null && diff > 0 ? diff : null,
    partnerName: snap.partner?.name ?? 'Tu pareja',
    partnerMood: mood
      ? {
          emoji: mood.emoji,
          label: moodLabel(mood.emoji),
          note: mood.note,
          ago: formatAgo(mood.at, now),
        }
      : null,
    fruits: snap.fruits,
    streak: ready ? snap.streak : null,
    nextEvent: ready ? nextCountdown(snap, today) : null,
    together: ready ? togetherNow(snap.visits, today) : null,
    distance: ready && snap.distance ? distanceModel(snap.distance, now) : null,
    partnerId: ready ? snap.partnerId : null,
    partnerStory:
      story && isStoryActive({ expires_at: story.expiresAt, deleted_at: null }, now)
        ? {
            id: story.id,
            kind: story.kind,
            thumb: story.thumb,
            text: story.text,
            bg: story.bg,
            font: story.font,
            strokes: story.strokes,
            ago: storyAgo(story.createdAt, now),
            seen: story.seen === true,
          }
        : null,
    stale: now.getTime() - Date.parse(snap.updatedAt) > SNAPSHOT_STALE_MS,
  };
}
