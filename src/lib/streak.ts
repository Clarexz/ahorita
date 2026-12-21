/**
 * Racha de la pareja: espejo puro de `private.compute_streak` + `get_streak` (servidor).
 * Todas las fechas son días calendario locales de la pareja, 'YYYY-MM-DD'.
 *
 * Reglas (estilo TikTok), recorriendo CADA día desde `startDay` hasta hoy:
 *  - completedOn <= día: la racha suma.
 *  - completedOn = día + 1, con racha > 0 y menos de 5 recuperaciones usadas en el mes de
 *    día + 1: recuperación. El día perdido cuenta y se gasta 1. Día + 1 es de gracia (D160):
 *    suma si también lo contestaron a tiempo y nunca rompe.
 *  - Cualquier otro caso en días anteriores a ayer: la racha vuelve a 0 (y se anota en
 *    `brokenDay`/`brokenFrom` qué día y cuánta racha se perdió).
 *  - Ayer sin completar y recuperable: `repairDay` pendiente, la racha queda "en riesgo"; hoy
 *    contestado cuenta como hecho pero no suma hasta recuperar ayer.
 */
import { addDays } from './dates';

/** Recuperaciones disponibles por mes calendario. */
export const REPAIRS_PER_MONTH = 5;

export type StreakCompletion = {
  /** Día de la pregunta del día. */
  day: string;
  /** Día local en que los dos miembros ya habían contestado; null si falta alguno. */
  completedOn: string | null;
};

export type StreakInput = {
  completions: StreakCompletion[];
  today: string;
  startDay: string | null;
  memberCount: number;
};

export type StreakResult = {
  current: number;
  best: number;
  todayDone: boolean;
  todayIsRepair: boolean;
  repairDay: string | null;
  repairsUsed: number;
  repairsLeft: number;
  /** Último día que quedó sin contestar y rompió una racha; null si nunca. */
  brokenDay: string | null;
  /** La racha que se perdió ese día. */
  brokenFrom: number | null;
};

const monthOf = (iso: string): string => iso.slice(0, 7);

export function computeStreak(input: StreakInput): StreakResult {
  const { today, memberCount } = input;
  const start = input.startDay ?? today; // como `coalesce(start, today)` del servidor
  const completedOn = new Map<string, string>();
  for (const c of input.completions) {
    if (c.completedOn !== null && c.day <= today) completedOn.set(c.day, c.completedOn);
  }

  let run = 0;
  let best = 0;
  const repairs: string[] = []; // días (día + 1) en que se gastó una recuperación
  let grace: string | null = null; // día siguiente a una recuperación: suma si se contestó, no rompe
  let repairDay: string | null = null;
  let todayDone = false;
  let todayIsRepair = false;
  let brokenDay: string | null = null;
  let brokenFrom: number | null = null;
  const usedIn = (month: string) => repairs.filter((r) => monthOf(r) === month).length;

  for (let d = start; d <= today; d = addDays(d, 1)) {
    const c = completedOn.get(d) ?? null;

    if (grace === d) {
      if (d === today) todayIsRepair = true;
      if (c !== null && c <= d) {
        run += 1;
        if (d === today) todayDone = true;
        if (run > best) best = run;
      }
      continue;
    }

    if (d < today) {
      const used = usedIn(monthOf(addDays(d, 1)));
      if (c !== null && c <= d) {
        run += 1;
      } else if (c !== null && c === addDays(d, 1) && run > 0 && used < REPAIRS_PER_MONTH) {
        run += 1;
        repairs.push(addDays(d, 1));
        grace = addDays(d, 1);
      } else if (
        d === addDays(today, -1) &&
        run > 0 &&
        memberCount === 2 &&
        used < REPAIRS_PER_MONTH
      ) {
        repairDay = d; // ayer pendiente: todavía se puede recuperar hoy
      } else {
        if (run > 0) {
          brokenDay = d;
          brokenFrom = run;
        }
        run = 0;
      }
      if (run > best) best = run;
    } else if (c !== null && c <= d) {
      // Hoy contestado: hecho, pero con ayer pendiente no suma hasta recuperarlo.
      todayDone = true;
      if (repairDay === null) {
        run += 1;
        if (run > best) best = run;
      }
    }
  }

  const repairsUsed = usedIn(monthOf(today));
  return {
    current: run,
    best,
    todayDone,
    todayIsRepair,
    repairDay,
    repairsUsed,
    repairsLeft: Math.max(REPAIRS_PER_MONTH - repairsUsed, 0),
    brokenDay,
    brokenFrom,
  };
}
