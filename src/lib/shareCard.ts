/**
 * Textos de la tarjeta-imagen compartible (racha, tiempo juntos, juegos). Puro: la tarjeta y el
 * hook solo los dibujan. Voz del manual: nosotros, corto, mexicano, sin "¡Bienvenido…!".
 */
import { APP_NAME } from '@/constants/app';

import { formatNumber } from './dates';

export type ShareCardData =
  | {
      kind: 'streak';
      days: number;
      /** Es su racha más larga. */
      record?: boolean;
    }
  /** El día de verse; `waited` son los días que esperaron, si se saben. */
  | { kind: 'visit'; waited: number | null }
  | { kind: 'anniversary'; years: number; days: number }
  | { kind: 'monthiversary'; months: number; days: number }
  | {
      kind: 'together';
      days: number;
      /** "3 años, 8 meses y 16 días"; vacío el primer día. */
      breakdown: string;
    }
  | { kind: 'game'; pct: number; matches: number; total: number; gameName: string };

export type ShareCardCopy = {
  /** Etiqueta sobre el número ("Racha"); la tarjeta la pone en MAYÚSCULAS. */
  label: string;
  /** El número protagonista ("12", "1,284", "87"). */
  value: string;
  /** Lo que va pegado al número ("días", "%"). */
  unit: string;
  /** La unidad siempre va debajo (el valor es una palabra). */
  stacked?: boolean;
  /** Línea secundaria. */
  line: string;
  /** Texto de respaldo para `Share.share` cuando no se puede mandar la imagen. */
  text: string;
  /** Título de la hoja de compartir del sistema. */
  dialogTitle: string;
};

/** "1 día", "12 días", "1,284 días". */
export function daysLabel(n: number): string {
  return n === 1 ? '1 día' : `${formatNumber(n)} días`;
}

function safeDays(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
}

export function shareCardCopy(data: ShareCardData): ShareCardCopy {
  const signature = `Hecho en ${APP_NAME}`;
  switch (data.kind) {
    case 'streak': {
      const days = safeDays(data.days);
      const line = `Llevamos ${daysLabel(days)} contestando juntos`;
      return {
        label: data.record ? 'Récord de racha' : 'Racha',
        value: formatNumber(days),
        unit: days === 1 ? 'día' : 'días',
        line,
        text: `${line}${data.record ? ', nuestro récord' : ''}. ${signature}.`,
        dialogTitle: 'Compartir nuestra racha',
      };
    }
    case 'visit': {
      const waited = data.waited === null ? 0 : safeDays(data.waited);
      return {
        label: 'Por fin',
        value: 'Hoy',
        unit: 'nos vemos',
        stacked: true,
        line: waited > 0 ? `Después de esperar ${daysLabel(waited)}` : 'Ya no falta nada',
        text: `Hoy nos vemos${waited > 0 ? ` después de esperar ${daysLabel(waited)}` : ''}. ${signature}.`,
        dialogTitle: 'Compartir que hoy nos vemos',
      };
    }
    case 'anniversary':
    case 'monthiversary': {
      const yearly = data.kind === 'anniversary';
      const n = safeDays(data.kind === 'anniversary' ? data.years : data.months);
      const unit = yearly ? (n === 1 ? 'año' : 'años') : n === 1 ? 'mes' : 'meses';
      const name = yearly ? 'Aniversario' : 'Mesario';
      return {
        label: name,
        value: formatNumber(n),
        unit,
        line: `${daysLabel(safeDays(data.days))} juntos`,
        text: `Hoy cumplimos ${formatNumber(n)} ${unit} juntos. ${signature}.`,
        dialogTitle: `Compartir nuestro ${name.toLowerCase()}`,
      };
    }
    case 'together': {
      const days = safeDays(data.days);
      const line = data.breakdown || 'Hoy empieza todo';
      return {
        label: 'Tiempo juntos',
        value: formatNumber(days),
        unit: days === 1 ? 'día' : 'días',
        line,
        text:
          days === 0
            ? `Hoy empieza todo. ${signature}.`
            : `Llevamos ${daysLabel(days)} juntos${data.breakdown ? ` (${data.breakdown})` : ''}. ${signature}.`,
        dialogTitle: 'Compartir nuestro tiempo juntos',
      };
    }
    case 'game': {
      const pct = Math.min(100, Math.max(0, Math.round(data.pct)));
      const line = `Coincidimos en ${data.matches} de ${data.total}`;
      return {
        label: data.gameName,
        value: String(pct),
        unit: '%',
        line,
        text: `${data.gameName}: coincidimos en ${pct}%. ${line}. ${signature}.`,
        dialogTitle: 'Compartir nuestro resultado',
      };
    }
  }
}

/** La tarjeta como parámetros de la ruta `/share` (todo texto). */
export function shareCardParams(data: ShareCardData): Record<string, string> {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, v]) => v !== null && v !== undefined)
      .map(([k, v]) => [k, String(v)]),
  );
}

/** Lee los parámetros de `/share`; null si no alcanzan para armar una tarjeta. */
export function parseShareCardParams(
  params: Record<string, string | string[] | undefined>,
): ShareCardData | null {
  const text = (key: string): string => {
    const v = params[key];
    return typeof v === 'string' ? v : '';
  };
  const num = (key: string): number | null =>
    /^\d{1,6}$/.test(text(key)) ? Number(text(key)) : null;
  const days = num('days');
  switch (text('kind')) {
    case 'streak':
      return days === null ? null : { kind: 'streak', days, record: text('record') === 'true' };
    case 'together':
      return days === null ? null : { kind: 'together', days, breakdown: text('breakdown') };
    case 'visit':
      return { kind: 'visit', waited: num('waited') };
    case 'anniversary': {
      const years = num('years');
      return years === null || days === null ? null : { kind: 'anniversary', years, days };
    }
    case 'monthiversary': {
      const months = num('months');
      return months === null || days === null ? null : { kind: 'monthiversary', months, days };
    }
    case 'game': {
      const [pct, matches, total] = [num('pct'), num('matches'), num('total')];
      const gameName = text('gameName');
      if (pct === null || matches === null || total === null || !gameName) return null;
      return { kind: 'game', pct, matches, total, gameName };
    }
    default:
      return null;
  }
}
