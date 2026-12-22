/**
 * Estilos de la tarjeta para compartir (DISENO §8): Claro, Oscuro, Mitades y Color. Puro: decide
 * fondo, tinta, colores del símbolo y los puntos, y su borde.
 */
import { darkColors, lightColors } from '@/theme/tokens';

import { contrastRatio, FRUITS, onColor, type FruitKey } from './fruits';

export const HALF_CUTS = ['vertical', 'horizontal', 'diagonal'] as const;
export type HalfCut = (typeof HALF_CUTS)[number];

export type ShareCardStyle =
  | { kind: 'light' }
  | { kind: 'dark' }
  | { kind: 'halves'; cut: HalfCut }
  | { kind: 'color'; fruit: FruitKey };

export type ShareCardStyleKind = ShareCardStyle['kind'];

export type ShareCardColors = {
  /** Color liso o las dos frutas partidas (tú primero: izquierda o arriba). */
  background: string | { cut: HalfCut; first: string; second: string };
  ink: string;
  /** Texto secundario (la etiqueta sobre el número). */
  muted: string;
  /** Símbolo y punto de cada quien. */
  mine: string;
  theirs: string;
  /** Borde del símbolo y los puntos; `null` sin borde. */
  border: string | null;
  /** La "o" del wordmark va entera en la tinta (fondo de fruta). */
  solidWordmark: boolean;
};

/**
 * Tinta u Hueso: la que mejor se lee en el fondo más difícil de los que se le pasan.
 */
export function inkOver(...backgrounds: string[]): string {
  const worst = (ink: string) => Math.min(...backgrounds.map((bg) => contrastRatio(bg, ink)));
  return worst(lightColors.ink) >= worst(lightColors.bg) ? lightColors.ink : lightColors.bg;
}

export function shareCardColors(
  style: ShareCardStyle,
  me: FruitKey,
  partner: FruitKey,
): ShareCardColors {
  const mine = FRUITS[me].hex;
  const theirs = FRUITS[partner].hex;
  switch (style.kind) {
    case 'light':
    case 'dark': {
      const c = style.kind === 'light' ? lightColors : darkColors;
      return {
        background: c.bg,
        ink: c.ink,
        muted: c.inkMuted,
        mine,
        theirs,
        border: null,
        solidWordmark: false,
      };
    }
    case 'halves': {
      const ink = inkOver(mine, theirs);
      return {
        background: { cut: style.cut, first: mine, second: theirs },
        ink,
        muted: ink,
        mine,
        theirs,
        border: ink,
        solidWordmark: true,
      };
    }
    case 'color': {
      const background = FRUITS[style.fruit].hex;
      const ink = onColor(background);
      return {
        background,
        ink,
        muted: ink,
        mine: ink,
        theirs: ink,
        border: null,
        solidWordmark: true,
      };
    }
  }
}
