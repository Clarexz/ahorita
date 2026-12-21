/** Textos y decisiones de presentación de las preguntas (funciones puras, es-MX). */
import { MONTH_NAMES } from '@/lib/dateParts';
import { daysBetween, parseIsoDate } from '@/lib/dates';
import type { PackStatus } from '@/lib/packs';
import { OTHER_CHOICE, type QuestionCard, type Streak, type StreakMissing } from '@/lib/questions';

export function pluralDays(n: number): string {
  return n === 1 ? '1 día' : `${n} días`;
}

/** "<n> días seguidos contestando." */
export function streakLine(current: number): string {
  if (current <= 0) return 'Todavía no hay racha. Contesten hoy y empieza la cuenta.';
  return `${current === 1 ? '1 día seguido' : `${current} días seguidos`} contestando.`;
}

/** "29 de octubre" a partir de 'YYYY-MM-DD'. */
function dayMonth(iso: string): string {
  const p = parseIsoDate(iso);
  return p ? `${p.day} de ${MONTH_NAMES[p.month - 1]}` : iso;
}

/** Aviso de la racha en riesgo: ayer quedó sin contestar y todavía se puede recuperar (D160). */
export function repairPrompt(
  view: Pick<Extract<RepairView, { kind: 'repair' }>, 'current' | 'who'>,
  partnerName: string,
): string {
  const racha = `su racha de ${pluralDays(view.current)}`;
  switch (view.who) {
    case 'me':
      return `Ya hiciste tu parte. Falta ${partnerName}: tiene hasta medianoche para contestar la de ayer y salvar ${racha}.`;
    case 'partner':
      return `${partnerName} ya hizo su parte. Contesta la de ayer antes de medianoche para salvar ${racha}.`;
    default:
      return `Se les pasó la de ayer. Contéstenla los dos antes de medianoche para salvar ${racha}.`;
  }
}

/** Texto del botón del aviso: contestar si me falta, o solo ver la de ayer. */
export function repairButtonLabel(who: RepairWho): string {
  return who === 'me' ? 'Ver la de ayer' : 'Contestar la de ayer';
}

/** "Les quedan 3 de 5 recuperaciones este mes". */
export function repairsLeftLine(left: number, perMonth: number): string {
  if (left <= 0) return 'Ya no les quedan recuperaciones este mes.';
  return `${left === 1 ? 'Les queda' : 'Les quedan'} ${left} de ${perMonth} ${left === 1 ? 'recuperación' : 'recuperaciones'} este mes`;
}

/** Hoy es el día siguiente a una recuperación: la racha se salvó y la de hoy también suma. */
export function repairedTodayNote(current: number, todayDone: boolean): string {
  return todayDone
    ? `¡Racha salvada! Van ${pluralDays(current)} seguidos.`
    : `¡Racha salvada! Siguen con ${pluralDays(current)}; contesten la de hoy para sumar uno más.`;
}

/** Por qué se rompió la racha, sin culpar: qué día, cuánto y la regla para la próxima. */
export function brokenNote(
  view: Extract<RepairView, { kind: 'broken' }>,
  partnerName: string,
): string {
  const lost = `Se les rompió su racha de ${pluralDays(view.from)}`;
  const day = `la del ${dayMonth(view.day)}`;
  const why =
    view.missing === 'me'
      ? `faltó tu respuesta en ${day}`
      : view.missing === 'partner'
        ? `faltó la respuesta de ${partnerName} en ${day}`
        : `${day} se quedó sin contestar`;
  return `${lost}: ${why}. Para la próxima: si se les pasa un día, tienen hasta la medianoche del día siguiente para recuperarlo.`;
}

export type RepairWho = 'none' | 'me' | 'partner';

export type RepairView =
  | {
      kind: 'repair';
      day: string;
      current: number;
      left: number;
      perMonth: number;
      /** Quién ya contestó la de ayer. */
      who: RepairWho;
    }
  | { kind: 'repaired_today'; current: number; todayDone: boolean }
  | { kind: 'broken'; day: string; from: number; missing: StreakMissing | null }
  | { kind: 'none' };

/** Días que se sigue explicando una racha rota. */
export const BROKEN_NOTE_DAYS = 3;

/** Qué mostrar de la recuperación (D160). */
export function repairView(streak: Streak): RepairView {
  if (streak.today_is_repair) {
    return { kind: 'repaired_today', current: streak.current, todayDone: streak.today_done };
  }
  if (streak.repair_day && streak.repairs_left > 0) {
    return {
      kind: 'repair',
      day: streak.repair_day,
      current: streak.current,
      left: streak.repairs_left,
      perMonth: streak.repairs_per_month,
      who: streak.repair_mine_done ? 'me' : streak.repair_partner_done ? 'partner' : 'none',
    };
  }
  if (
    streak.broken_day &&
    streak.broken_from !== null &&
    streak.broken_from >= 2 &&
    streak.current < streak.broken_from &&
    daysBetween(streak.broken_day, streak.today) <= BROKEN_NOTE_DAYS
  ) {
    return {
      kind: 'broken',
      day: streak.broken_day,
      from: streak.broken_from,
      missing: streak.broken_missing,
    };
  }
  return { kind: 'none' };
}

export function commentCountLabel(n: number): string {
  if (n <= 0) return 'Sin comentarios todavía';
  return n === 1 ? '1 comentario' : `${n} comentarios`;
}

/** Texto de la respuesta doblada de la pareja cuando aún no se puede leer. */
export function partnerFoldedLabel(name: string, partnerAnswered: boolean): string {
  return partnerAnswered
    ? `${name} ya escribió y la dobló. Te toca.`
    : `${name} todavía no contesta`;
}

/** En una pregunta de opciones, los dos eligieron la misma. */
export function sameChoice(card: Pick<QuestionCard, 'mine' | 'partner'>): boolean {
  const a = card.mine?.choice;
  const b = card.partner?.choice;
  // "Otra" (-1) nunca es coincidencia: cada quien escribió algo distinto.
  return typeof a === 'number' && a !== OTHER_CHOICE && a === b;
}

export type QuestionErrorKind = 'no_questions' | 'not_found' | 'other';

/** Clasifica el error de las RPC de pregunta (el código viaja en `message` o `code`). */
export function questionErrorKind(error: unknown): QuestionErrorKind {
  if (typeof error !== 'object' || error === null) return 'other';
  const e = error as { message?: unknown; code?: unknown };
  const tokens = [e.message, e.code].filter((v): v is string => typeof v === 'string');
  if (tokens.includes('no_questions')) return 'no_questions';
  if (tokens.includes('question_not_found')) return 'not_found';
  return 'other';
}

export type StreakView =
  { kind: 'streak'; current: number; missing: number } | { kind: 'start'; missing: number };

export function streakView(streak: Streak): StreakView {
  const missing = streak.missing_days.length;
  return streak.current > 0
    ? { kind: 'streak', current: streak.current, missing }
    : { kind: 'start', missing };
}

// ---------------------------------------------------------------------------
// Temas (packs), voto y preguntas propias
// ---------------------------------------------------------------------------

export const FEEDBACK_TITLE = '¿Qué tal esta pregunta?';
export const FEEDBACK_UP_LABEL = '👍 Me gustó';
export const FEEDBACK_DOWN_LABEL = '👎 Mejor no';
export const FEEDBACK_DOWN_NOTE = 'No les volverá a salir como pregunta del día.';

/** Nota de una tarjeta de tema en la pestaña. */
export function packCardNote(
  status: PackStatus,
  progress: { total: number; answered_by_both: number },
): string {
  if (status === 'locked') return 'Se abre cuando los dos quieran.';
  if (status === 'empty') return 'Pronto habrá preguntas aquí.';
  const { total, answered_by_both: both } = progress;
  if (both >= total) return `Las ${total} contestadas por los dos.`;
  return `${both} de ${total} contestadas por los dos`;
}

/** Nota corta para las tarjetas compactas de temas ("3 de 12"). */
export function packCompactNote(
  status: PackStatus,
  progress: { total: number; answered_by_both: number },
): string {
  if (status === 'locked') return 'Con candado';
  if (status === 'empty') return 'Pronto';
  return `${progress.answered_by_both} de ${progress.total}`;
}

export const PACK_FINISHED_LINE = 'Ya contestaste todas.';
export const PACK_NEXT_LABEL = 'Siguiente del tema';
export const PACK_DONE_TITLE = 'Terminaste el tema';
export const PACK_DONE_BODY = 'Ya contestaste todas. Si a tu pareja le faltan, aquí las alcanzas.';

export const ADD_QUESTION_NOTE =
  'Las preguntas que agreguen aparecen en su categoría para que las contesten cuando quieran.';
export const ADD_QUESTION_SPICY_NOTE =
  'Las picantes se abren solo cuando los dos las activan en sus ajustes.';
