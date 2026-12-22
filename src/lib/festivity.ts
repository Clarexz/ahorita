/** Lo que dice el festejo a pantalla completa y su tarjeta, según lo que se celebra. Puro. */
import {
  daysTogether,
  elapsedBreakdown,
  formatBreakdown,
  formatNumber,
  type IsoDate,
} from './dates';
import { milestoneToday, reunionToday, type CelebrationKind } from './celebrations';
import type { MascotFaceKey } from './mascot';
import type { ShareCardData } from './shareCard';
import type { VisitLike } from './visits';

export type Festivity = {
  /** El número que sube, o la palabra fija ("Hoy"). */
  big: number | string;
  /** Lo que va debajo, una palabra en la mitad de cada quien. */
  left: string;
  right: string;
  /** Globito arriba del número. */
  line: string | null;
  face: MascotFaceKey;
  confetti: 'paper' | 'hearts';
  share: ShareCardData;
};

export type FestivityInput = {
  anniversary: IsoDate | null;
  today: IsoDate;
  visits: readonly VisitLike[];
  streak: { current: number; best: number } | null;
  /** Récord que se acaba de superar, si se sabe. */
  previousRecord: number | null;
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** null si hoy no hay nada que festejar de ese tipo (la pantalla se cierra). */
export function festivityFor(kind: CelebrationKind, input: FestivityInput): Festivity | null {
  const { anniversary, today, visits, streak, previousRecord } = input;
  const base = { line: null, face: 'happy', confetti: 'paper' } as const;
  switch (kind) {
    case 'days': {
      const days = anniversary ? daysTogether(anniversary, today) : 0;
      if (!anniversary || days < 1) return null;
      return {
        ...base,
        big: days,
        left: plural(days, 'día', 'días'),
        right: 'juntos',
        share: {
          kind: 'together',
          days,
          breakdown: formatBreakdown(elapsedBreakdown(anniversary, today)),
        },
      };
    }
    case 'visit': {
      const day = reunionToday(visits, today);
      if (!day) return null;
      const waited = day.waited !== null && day.waited > 1 ? day.waited : null;
      return {
        big: 'Hoy',
        left: 'se',
        right: 'ven',
        line: waited ? `Esperaron ${formatNumber(waited)} días` : 'Por fin',
        face: 'smitten',
        confetti: 'hearts',
        share: { kind: 'visit', waited },
      };
    }
    case 'anniversary': {
      const years = milestoneToday(anniversary, today, 'anniversary');
      if (!anniversary || years === null) return null;
      return {
        big: years,
        left: plural(years, 'año', 'años'),
        right: 'juntos',
        line: 'Feliz aniversario',
        face: 'smitten',
        confetti: 'hearts',
        share: { kind: 'anniversary', years, days: daysTogether(anniversary, today) },
      };
    }
    case 'monthiversary': {
      const months = milestoneToday(anniversary, today, 'monthiversary');
      if (!anniversary || months === null) return null;
      return {
        ...base,
        big: months,
        left: plural(months, 'mes', 'meses'),
        right: 'juntos',
        line: 'Feliz mesario',
        share: { kind: 'monthiversary', months, days: daysTogether(anniversary, today) },
      };
    }
    case 'record': {
      // Solo mientras la racha de hoy es la mejor de todas.
      if (!streak || streak.current < 1 || streak.current < streak.best) return null;
      const days = streak.current;
      const known = previousRecord !== null && previousRecord > 0 && previousRecord < days;
      return {
        ...base,
        big: days,
        left: plural(days, 'día', 'días'),
        right: 'al hilo',
        line: known ? `Nuevo récord, antes ${formatNumber(previousRecord)}` : 'Nuevo récord',
        face: 'excited',
        share: { kind: 'streak', days, record: true },
      };
    }
  }
}
