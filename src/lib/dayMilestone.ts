/** Hito de días juntos de hoy, con los mismos hitos que `upcomingMilestones` (`kinds: ['days']`). */
import { addDays, parseIsoDate, upcomingMilestones, type IsoDate } from './dates';

/** Si hoy (día `days` de la relación) es un hito, lo devuelve; si no, `null`. */
export function dayMilestone(days: number, today: IsoDate): number | null {
  if (!Number.isInteger(days) || days < 1 || !parseIsoDate(today)) return null;
  const start = addDays(today, 1 - days);
  const [next] = upcomingMilestones(start, today, { kinds: ['days'], limit: 1 });
  return next && next.daysUntil === 0 ? next.value : null;
}
