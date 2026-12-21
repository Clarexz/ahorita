/**
 * Aviso local de "racha en riesgo" (D160): si ayer quedó pendiente y a mí todavía me falta
 * contestarla, una notificación por la tarde de hoy recuerda que hay hasta medianoche.
 * Función pura: el agendado vive en `src/features/notifications/push.ts`.
 */
import type { Streak } from './questions';

export const STREAK_RISK_ID_PREFIX = 'streak-risk-';
/** Horas locales en que se intenta avisar: la primera que todavía no pasó. */
export const STREAK_RISK_HOURS = [18, 21] as const;

export type StreakRiskReminder = {
  id: string;
  date: Date;
  title: string;
  body: string;
  url: string;
};

const pad = (n: number) => String(n).padStart(2, '0');
const localIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function streakRiskReminder(
  streak: Pick<
    Streak,
    'today' | 'repair_day' | 'repair_mine_done' | 'repairs_left' | 'current'
  > | null,
  now: Date,
): StreakRiskReminder | null {
  if (!streak || !streak.repair_day || streak.repair_mine_done) return null;
  if (streak.repairs_left <= 0 || streak.current <= 0) return null;
  // El día de la pareja y el del celular deben coincidir (si no, el aviso caería mal).
  if (localIso(now) !== streak.today) return null;
  const hour = STREAK_RISK_HOURS.find((h) => {
    const at = new Date(now);
    at.setHours(h, 0, 0, 0);
    return at.getTime() > now.getTime();
  });
  if (hour === undefined) return null;
  const date = new Date(now);
  date.setHours(hour, 0, 0, 0);
  const days = streak.current === 1 ? '1 día' : `${streak.current} días`;
  return {
    id: `${STREAK_RISK_ID_PREFIX}${streak.today}`,
    date,
    title: `Su racha de ${days} está en riesgo`,
    body: 'Contesta la de ayer antes de medianoche para salvarla.',
    url: `/question?day=${streak.repair_day}`,
  };
}
