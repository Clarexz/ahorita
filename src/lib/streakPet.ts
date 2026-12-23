/**
 * La chispa de la racha (v0.18.4, D176): un personaje que crece con los días que llevan. Aquí van las
 * etapas y los trazos, en un lienzo de 100×100; la dibuja `StreakPet`.
 */

/** Día en que empieza cada etapa. */
export const PET_STAGE_DAYS = [1, 7, 30, 100, 365] as const;

/** 0 es dormida (sin racha); de 1 a 5, cada vez más grande. */
export type PetStage = 0 | 1 | 2 | 3 | 4 | 5;

export function petStage(days: number): PetStage {
  return PET_STAGE_DAYS.filter((from) => days >= from).length as PetStage;
}

export type PetFace = 'asleep' | 'calm' | 'happy';

/** Sin racha duerme; tranquila mientras falta la de hoy y feliz cuando ya contestaron los dos. */
export function petFace(days: number, todayDone: boolean): PetFace {
  if (days <= 0) return 'asleep';
  return todayDone ? 'happy' : 'calm';
}

/** Una chispita que la acompaña: su centro, su tamaño y de quién es la fruta. */
export type PetSpark = { x: number; y: number; size: number; paint: 'me' | 'partner' };

export type PetLook = {
  /** Tamaño del cuerpo, creciendo desde el piso. */
  scale: number;
  blush: boolean;
  sparks: readonly PetSpark[];
  /** Una segunda chispa detrás, en la fruta de tu pareja. */
  halo: boolean;
  crown: boolean;
};

const S1: PetSpark = { x: 96, y: 14, size: 30, paint: 'partner' };
const S2: PetSpark = { x: 5, y: 22, size: 24, paint: 'partner' };
const S3: PetSpark = { x: 103, y: 46, size: 16, paint: 'me' };

const LOOKS: Record<PetStage, PetLook> = {
  0: { scale: 0.6, blush: false, sparks: [], halo: false, crown: false },
  1: { scale: 0.6, blush: false, sparks: [], halo: false, crown: false },
  2: {
    scale: 0.74,
    blush: true,
    sparks: [{ x: 88, y: 26, size: 28, paint: 'partner' }],
    halo: false,
    crown: false,
  },
  3: { scale: 0.88, blush: true, sparks: [S1, S2], halo: false, crown: false },
  4: { scale: 0.96, blush: true, sparks: [S1, S2, S3], halo: true, crown: false },
  5: { scale: 1, blush: true, sparks: [S1, S2, S3], halo: true, crown: true },
};

export const petLook = (stage: PetStage): PetLook => LOOKS[stage];

/** Chispa de cuatro puntas, más gordita que la del ícono para que le quepa la cara. */
export const PET_BODY =
  'M50 4C55 28 72 45 96 50C72 55 55 72 50 96C45 72 28 55 4 50C28 45 45 28 50 4Z';
/** Chispita centrada en 0,0 y de 24 de lado. */
export const PET_SPARK =
  'M0-12C1.4-4 4-1.4 12 0C4 1.4 1.4 4 0 12C-1.4 4-4 1.4-12 0C-4-1.4-1.4-4 0-12Z';
/** Se apoya en la punta de arriba. */
export const PET_CROWN = 'M36 15L31-5L42 3L50-10L58 3L69-5L64 15Z';

export type PetFacePaths = { lines: string[]; fills: string[]; glints: string[] };

const dot = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export const PET_FACES: Record<PetFace, PetFacePaths> = {
  asleep: {
    lines: ['M33 48q5 5 10 0', 'M57 48q5 5 10 0', 'M47 60h6'],
    fills: [],
    glints: [],
  },
  calm: {
    lines: ['M43 58q7 6 14 0'],
    fills: [dot(38, 47, 5), dot(62, 47, 5)],
    glints: [dot(39.8, 45.2, 1.6), dot(63.8, 45.2, 1.6)],
  },
  happy: {
    lines: ['M32 49q6-8 12 0', 'M56 49q6-8 12 0'],
    fills: ['M41 56H59Q58 68 50 68Q42 68 41 56Z'],
    glints: [],
  },
};

export const PET_CHEEKS = [dot(30, 56, 4.5), dot(70, 56, 4.5)];
