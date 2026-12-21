/**
 * Textos y reglas puras de la tarjeta "La próxima vez" de Inicio (v0.17, D159): según estén
 * juntos, esperando una visita o separados, y el bloque "¿Cómo les fue?" tras una visita.
 */
import { formatNumber } from './dates';
import type { Countdown } from './events';
import type { VisitLike } from './visits';

const plural = (n: number, one: string, many: string) =>
  `${formatNumber(n)} ${n === 1 ? one : many}`;

/** Número grande de la fase "planeada": "12 días", "Mañana" u "Hoy". */
export function plannedValue(daysUntil: number): string {
  if (daysUntil <= 0) return 'Hoy';
  if (daysUntil === 1) return 'Mañana';
  return plural(daysUntil, 'día', 'días');
}

/** Nota de la fase "juntos": "de 7 · les quedan 3 días", "Último día juntos", "Hasta nuevo aviso". */
export function togetherNote(totalDays: number | null, daysLeft: number | null): string {
  if (totalDays === null || daysLeft === null) return 'Hasta nuevo aviso';
  if (daysLeft <= 0) return 'Último día juntos';
  return `de ${formatNumber(totalDays)} · les ${daysLeft === 1 ? 'queda' : 'quedan'} ${plural(daysLeft, 'día', 'días')}`;
}

/** Nota de la fase "separados": los días sin verse, o la invitación a la primera visita. */
export function apartNote(daysSince: number | null): string {
  if (daysSince === null) return 'Apunten su primera visita y vayan contando los días.';
  if (daysSince <= 0) return 'Hoy se despidieron.';
  return `Llevan ${plural(daysSince, 'día', 'días')} sin verse.`;
}

/** Línea chica de la fecha especial próxima: "Mesario en 28 días", "Aniversario mañana". */
export function specialLine(c: Pick<Countdown, 'title' | 'emoji' | 'daysUntil'>): string {
  const title = c.emoji ? `${c.emoji} ${c.title}` : c.title;
  if (c.daysUntil <= 0) return `${title} hoy`;
  if (c.daysUntil === 1) return `${title} mañana`;
  return `${title} en ${formatNumber(c.daysUntil)} días`;
}

/** La primera cuenta que no es una visita (aniversario, mesario, cumpleaños, fechas propias). */
export function firstSpecial(countdowns: readonly Countdown[]): Countdown | null {
  return countdowns.find((c) => c.kind !== 'visit') ?? null;
}

/**
 * ¿Mostrar "¿Cómo les fue?" tras la visita? No si la descartaron ni si ya hay una memoria con
 * fecha dentro del rango de la visita.
 */
export function showAfterVisitPrompt(
  visit: Pick<VisitLike, 'id' | 'start_date' | 'end_date'> | null,
  dismissedIds: readonly string[],
  memoryDates: readonly string[],
): boolean {
  if (!visit) return false;
  if (dismissedIds.includes(visit.id)) return false;
  const start = visit.start_date.slice(0, 10);
  const end = (visit.end_date ?? visit.start_date).slice(0, 10);
  return !memoryDates.some((d) => {
    const day = d.slice(0, 10);
    return day >= start && day <= end;
  });
}
