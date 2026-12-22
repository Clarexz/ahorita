import { displayLineRatio } from '@/lib/displayLine';

/** Medidas y tiempos puros del festejo a pantalla completa (prototipo v0.18). */

export const COUNT_MS = 1800;
export const ENTER_MS = 700;
export const ENTER_OFFSET = 90;
/** Rendija Hueso entre los dos paneles. */
export const PANEL_GAP = 8;
/** Globito arriba del número ("Feliz aniversario"). */
export const LINE_HEIGHT = 38;
export const LINE_GAP = 10;
export const CONFETTI_MS = 2600;
export const CONFETTI_FROM = -140;
export const CONFETTI_TO = 1000;

/** Cuánto marca el número a los `elapsed` ms: sube con ease-out cúbico. */
export function countAt(total: number, elapsed: number, duration = COUNT_MS): number {
  const p = Math.min(1, Math.max(0, elapsed / duration));
  return Math.round(total * (1 - (1 - p) ** 3));
}

/** Tamaño del número para que quepa en el ancho (136 como máximo, el del prototipo). */
export function numberSizeFor(text: string, width: number): number {
  // Anchos aproximados de Bricolage ExtraBold, en em.
  const em = [...text].reduce((sum, ch) => sum + (/[\d\p{L}]/u.test(ch) ? 0.64 : 0.32), 0);
  return Math.floor(Math.min(136, (width - 40) / Math.max(em, 0.64)));
}

export type FestivalLayout = {
  numberSize: number;
  numberLine: number;
  faceHeight: number;
  faceTop: number;
  bottom: number;
};

/** Reparte el alto: el bloque de abajo manda y la carita se achica antes que chocar con él. */
export function festivalLayout(
  text: string,
  width: number,
  height: number,
  insets: { top: number; bottom: number },
  withLine = false,
): FestivalLayout {
  const short = height < 720;
  const numberSize = numberSizeFor(text, width);
  const numberLine = Math.round(numberSize * displayLineRatio(text));
  const bottom = insets.bottom + (short ? 20 : 32);
  // Número + "días juntos" (con su margen de 36) + dos botones de 50 separados 10.
  const block = numberLine + 4 + 36 + 36 + 110 + bottom + (withLine ? LINE_HEIGHT + LINE_GAP : 0);
  const free = height - insets.top - block - 16;
  const panel = (width - PANEL_GAP) / 2;
  const faceHeight = Math.max(72, Math.floor(Math.min((panel * 70) / 46, free)));
  const faceTop = insets.top + Math.max(0, Math.min(90, (free - faceHeight) / 2));
  return { numberSize, numberLine, faceHeight, faceTop, bottom };
}

export type ConfettiPiece = {
  x: number;
  y: number;
  size: number;
  round: boolean;
  /** Hueso (`true`) o Tinta. */
  light: boolean;
  /** En qué parte de la caída empieza (0–1). */
  phase: number;
};

/** Las 14 piezas del prototipo (lienzo de 412 de ancho). */
export const CONFETTI: readonly ConfettiPiece[] = Array.from({ length: 14 }, (_, i) => ({
  x: (i * 83 + 14) % 396,
  y: (i * 137) % 480,
  size: 10 + (i % 3) * 4,
  round: i % 2 === 1,
  light: i % 3 !== 0,
  phase: ((i * 0.37) % (CONFETTI_MS / 1000)) / (CONFETTI_MS / 1000),
}));
