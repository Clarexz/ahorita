import { DEFAULT_TIME_ZONE } from './timezone';

/** La mascota duerme de las 11 de la noche a las 7 de la mañana, en la hora de cada quien. */
const SLEEP_FROM = 23;
const WAKE_AT = 7;

function hourIn(timeZone: string, now: Date): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      hour: '2-digit',
    }).formatToParts(now);
    const hour = Number(parts.find((p) => p.type === 'hour')?.value);
    return Number.isNaN(hour) ? null : hour % 24;
  } catch {
    return null;
  }
}

/** ¿Es de noche en `timeZone`? Con una zona nula o inválida se usa la de la pareja (`fallback`). */
export function isNight(
  timeZone: string | null | undefined,
  fallback: string,
  now: Date = new Date(),
): boolean {
  const hour =
    (timeZone ? hourIn(timeZone, now) : null) ??
    hourIn(fallback, now) ??
    hourIn(DEFAULT_TIME_ZONE, now);
  return hour !== null && (hour >= SLEEP_FROM || hour < WAKE_AT);
}
