/**
 * La mascota en la app (v0.18, D161): datos puros de sus 16 medias caras y de cómo actúa cada una.
 *
 * Cada mood dibuja **media** cara en un lienzo de 46×100 (`viewBox 0 2 46 100`, la rendija está en
 * x = 46); la otra mitad es el espejo. Los movimientos se describen con cuadros clave, como en el
 * prototipo (`docs/design/inicio-v0.18/inicio.dc.html`), y `sampleMotion` los convierte en arreglos
 * de números: el hilo de UI solo interpola entre dos muestras, sin llamar funciones de JS (D144).
 */
import { MOOD_OPTIONS } from './mood';

// ---------------------------------------------------------------------------
// Trazos
// ---------------------------------------------------------------------------

const circ = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

function star(cx: number, cy: number, r: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${(cx + q * Math.sin(a)).toFixed(1)} ${(cy - q * Math.cos(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}

const tear = (x: number, y: number, k = 1) =>
  `M${x} ${y}c${[-4 * k, 7 * k, -5 * k, 9 * k, -5 * k, 11 * k].join(' ')}` +
  `a${5 * k} ${5 * k} 0 0 0 ${10 * k} 0` +
  `c${[0, -2 * k, -k, -4 * k, -5 * k, -11 * k].join(' ')}Z`;

/** Sonrisa de trazo: el extremo de afuera lleva una bolita y el de la rendija va al ras. */
const smile = (x: number, y: number, d: string) => ({ mouthFill: circ(x, y, 2.75), mouthLine: d });

const BLUSH = circ(16, 62, 5.5);
const GRIN = 'M24 60 Q31 79 46 80 L46 60 Z';
const HAPPY = 'M18 48 Q27 35 36 48';
const CLOSED = 'M18 43 Q27 52 36 43';
const HEART =
  'M27 55 C19 49 16 45 16 41 C16 36 23 34 27 40 C31 34 38 36 38 41 C38 45 35 49 27 55 Z';

const ZZ_LEFT = 'M5 -2h8l-8 8h8M-3 -13h5l-5 5h5';
const ZZ_RIGHT = 'M33 -2h8l-8 8h8M44 -13h5l-5 5h5';

/**
 * Gorrito de los días especiales: uno entero por mitad, de lado, sobre cualquier cara. (El del mood
 * "De fiesta" va partido en la rendija: con las mitades lejos parecen cuernos.)
 */
export const PARTY_HAT = {
  at: 'translate(29,9) rotate(-20)',
  cone: 'M0 -20 L11 1 Q0 4.5 -11 1 Z',
  band: 'M-5.6 -9.3 L5.6 -9.3 L8.2 -4.4 Q0 -2 -8.2 -4.4 Z',
  pompom: circ(0, -20, 3.6),
} as const;

/** La media luna, igual que en el símbolo. */
export const MASCOT_BODY = 'M46 4 A46 46 0 0 0 46 96 Z';

/** Los trazos de media cara; lo que falta no se dibuja. */
export type HalfFace = {
  eyeLine?: string;
  eyeFill?: string;
  /** Brillo blanco sobre el ojo. */
  glint?: string;
  mouthLine?: string;
  mouthFill?: string;
  tongue?: string;
  blush?: string;
  /** Lágrima, sudor o baba. */
  drop?: string;
  /** Bracito (trazo grueso, por fuera de la media luna). */
  arm?: string;
  /** Lo que escurre al derretirse. */
  melt?: string;
  hat?: string;
  /** Adorno flotante (zz, burbujitas de pensar); no se espeja, por eso hay uno por lado. */
  floatLeft?: string;
  floatRight?: string;
};

// ---------------------------------------------------------------------------
// Movimiento
// ---------------------------------------------------------------------------

/** Transformación en un instante (`at` de 0 a 1). Lo que falta vale reposo. */
type Frame = { at: number; x?: number; y?: number; sx?: number; sy?: number; r?: number };
type Fade = { at: number; o: number };
type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'ease';

export type Motion = {
  /** Lo que dura una vuelta, en ms. */
  ms: number;
  times?: number;
  delay?: number;
  ease: Ease;
  frames: readonly Frame[];
  fades?: readonly Fade[];
  /** Punto de apoyo, de 0 a 1 en cada eje. */
  origin?: readonly [number, number];
};

const REST = { x: 0, y: 0, sx: 1, sy: 1, r: 0 };
const BOTTOM = [0.5, 1] as const;

/** Movimientos del cuerpo, en el lienzo de referencia de 113×246. */
const BODY_MOTIONS = {
  hop: {
    ms: 700,
    times: 2,
    ease: 'out',
    origin: BOTTOM,
    frames: [
      { at: 0.2, sx: 1.12, sy: 0.84 },
      { at: 0.45, sx: 0.93, sy: 1.1, y: -11 },
      { at: 0.7, sx: 1.04, sy: 0.96 },
    ],
  },
  breathe: { ms: 2200, ease: 'inOut', origin: BOTTOM, frames: [{ at: 0.5, sx: 1.07, sy: 1.07 }] },
  sway: {
    ms: 1100,
    times: 2,
    ease: 'inOut',
    origin: BOTTOM,
    frames: [
      { at: 0.25, r: -5 },
      { at: 0.75, r: 5 },
    ],
  },
  hug: { ms: 1100, times: 2, ease: 'inOut', frames: [{ at: 0.5, x: -14, r: -4 }] },
  nod: {
    ms: 2400,
    ease: 'inOut',
    origin: [0, 1],
    frames: [
      { at: 0.32, y: -5, r: -3 },
      { at: 0.5, y: -5, r: -3 },
      { at: 0.76, y: 4, r: 9 },
      { at: 0.84, y: 4, r: 7 },
    ],
  },
  chew: {
    ms: 300,
    times: 4,
    delay: 850,
    ease: 'inOut',
    origin: BOTTOM,
    frames: [{ at: 0.5, sx: 1.04, sy: 0.94 }],
  },
  jump: {
    ms: 440,
    times: 5,
    ease: 'out',
    origin: BOTTOM,
    frames: [{ at: 0.45, y: -20, sx: 0.96, sy: 1.05 }],
  },
  tilt: {
    ms: 2200,
    ease: 'inOut',
    origin: BOTTOM,
    frames: [
      { at: 0.25, r: -8 },
      { at: 0.75, r: -8 },
    ],
  },
  shake: {
    ms: 130,
    times: 16,
    ease: 'linear',
    frames: [
      { at: 0.25, x: -4 },
      { at: 0.75, x: 4 },
    ],
  },
  sink: {
    ms: 2200,
    ease: 'inOut',
    origin: BOTTOM,
    frames: [
      { at: 0.3, y: 8, sx: 1.03, sy: 0.93 },
      { at: 0.8, y: 8, sx: 1.03, sy: 0.93 },
    ],
  },
  melt: {
    ms: 2200,
    ease: 'inOut',
    origin: BOTTOM,
    frames: [
      { at: 0.45, sx: 1.14, sy: 0.78 },
      { at: 0.75, sx: 1.14, sy: 0.78 },
    ],
  },
  still: { ms: 2400, ease: 'linear', frames: [] },
} satisfies Record<string, Motion>;

export type BodyMotion = keyof typeof BODY_MOTIONS;

/** Movimientos de una parte de la cara, en unidades del lienzo 46×100 (se espejan con la cara). */
const PART_MOTIONS = {
  wave: { ms: 620, times: 4, ease: 'inOut', frames: [{ at: 0.5, r: -42 }] },
  bigEye: {
    ms: 2400,
    ease: 'inOut',
    frames: [
      { at: 0.25, sx: 1.42, sy: 1.42 },
      { at: 0.35, sx: 1.36, sy: 1.36 },
      { at: 0.45, sx: 1.44, sy: 1.44 },
      { at: 0.55, sx: 1.36, sy: 1.36 },
      { at: 0.65, sx: 1.44, sy: 1.44 },
      { at: 0.8, sx: 1.42, sy: 1.42 },
    ],
  },
  sadEye: {
    ms: 2400,
    ease: 'inOut',
    frames: [
      { at: 0.25, y: 4, r: -16 },
      { at: 0.85, y: 4, r: -16 },
    ],
  },
  yawn: {
    ms: 2400,
    ease: 'inOut',
    frames: [
      { at: 0, sx: 0.45, sy: 0.45 },
      { at: 0.12, sx: 0.45, sy: 0.45 },
      { at: 0.32, sx: 1.25, sy: 1.35 },
      { at: 0.52, sx: 1.25, sy: 1.35 },
      { at: 0.72, sx: 0.45, sy: 0.45 },
      { at: 1, sx: 0.45, sy: 0.45 },
    ],
  },
  tearGrow: {
    ms: 2400,
    ease: 'in',
    frames: [
      { at: 0, sx: 0, sy: 0 },
      { at: 0.3, sx: 0, sy: 0 },
      { at: 0.6 },
      { at: 0.72 },
      { at: 1, y: 22 },
    ],
    fades: [
      { at: 0.72, o: 1 },
      { at: 1, o: 0 },
    ],
  },
  tearFall: {
    ms: 1200,
    times: 2,
    ease: 'in',
    frames: [{ at: 0, sx: 0, sy: 0 }, { at: 0.35 }, { at: 1, y: 27 }],
    fades: [
      { at: 0.85, o: 1 },
      { at: 1, o: 0 },
    ],
  },
} satisfies Record<string, Motion>;

export type PartMotion = keyof typeof PART_MOTIONS;

/** Una parte que se mueve al reaccionar y su punto de apoyo en el lienzo 46×100. */
export type MovingPart = { motion: PartMotion; at: readonly [number, number] };

/** Lo que sale de la mascota, en px del lienzo de referencia. */
const PARTICLE_MOTIONS = {
  rise: {
    ms: 1600,
    ease: 'out',
    frames: [
      { at: 0, y: 20, sx: 0.3, sy: 0.3 },
      { at: 0.65, x: 7, y: -16 },
      { at: 1, x: -3, y: -34 },
    ],
    fades: [
      { at: 0, o: 0 },
      { at: 0.25, o: 1 },
      { at: 0.65, o: 1 },
      { at: 1, o: 0 },
    ],
  },
  fall: {
    ms: 1100,
    ease: 'in',
    frames: [{ at: 0, sx: 0.3, sy: 0.3 }, { at: 0.2 }, { at: 1, y: 105 }],
    fades: [
      { at: 0, o: 0 },
      { at: 0.2, o: 1 },
      { at: 0.85, o: 1 },
      { at: 1, o: 0 },
    ],
  },
  pop: {
    ms: 1000,
    ease: 'out',
    frames: [
      { at: 0, sx: 0, sy: 0, r: -40 },
      { at: 0.4, sx: 1.15, sy: 1.15 },
      { at: 0.7 },
      { at: 1, sx: 1.1, sy: 1.1 },
    ],
    fades: [
      { at: 0.7, o: 1 },
      { at: 1, o: 0 },
    ],
  },
  /** La rebanada llega desde afuera y se come a mordidas (la recorta su ventana). */
  bite: {
    ms: 2100,
    ease: 'ease',
    frames: [
      { at: 0, x: 120 },
      { at: 0.38 },
      { at: 0.46 },
      { at: 0.5, x: -22 },
      { at: 0.6, x: -22 },
      { at: 0.64, x: -44 },
      { at: 0.74, x: -44 },
      { at: 0.78, x: -66 },
      { at: 1, x: -66 },
    ],
    fades: [
      { at: 0, o: 0 },
      { at: 0.1, o: 1 },
      { at: 0.78, o: 1 },
      { at: 0.79, o: 0 },
      { at: 1, o: 0 },
    ],
  },
  smoke: {
    ms: 1300,
    ease: 'out',
    frames: [
      { at: 0, x: -18, y: 14, sx: 0.25, sy: 0.25 },
      { at: 1, x: 26, y: -22, sx: 1.25, sy: 1.25 },
    ],
    fades: [
      { at: 0, o: 0 },
      { at: 0.2, o: 1 },
      { at: 0.65, o: 1 },
      { at: 1, o: 0 },
    ],
  },
} satisfies Record<string, Motion>;

export type ParticleMotion = keyof typeof PARTICLE_MOTIONS;

/** Formas en retícula de 24: rellenos (con color propio si lo llevan) y un trazo. */
export type ParticleShape = {
  fills?: readonly { d: string; color?: string }[];
  line?: string;
  lineColor?: string;
  lineWidth?: number;
};

const INK = '#1B1B1F';

const PARTICLE_SHAPES = {
  heart: { fills: [{ d: 'M12 21C4 15 1 11 1 7C1 1 9 0 12 6C15 0 23 1 23 7C23 11 20 15 12 21Z' }] },
  drop: { fills: [{ d: 'M12 2C7 10 5 13 5 16a7 7 0 0 0 14 0c0-3-2-6-7-14Z' }] },
  star: { fills: [{ d: star(12, 12, 11) }] },
  spark: {
    fills: [{ d: 'M12 1Q13.5 10.5 23 12Q13.5 13.5 12 23Q10.5 13.5 1 12Q10.5 10.5 12 1Z' }],
  },
  dot: { fills: [{ d: circ(12, 12, 9) }] },
  paper: { fills: [{ d: 'M6 6h12v12h-12Z' }] },
  zed: { line: 'M5 5h14l-14 14h14' },
  ask: { line: 'M7 8a5 5 0 1 1 7.5 4.3c-1.7 1-2.5 1.9-2.5 3.7M12 21h.1' },
  ring: { line: circ(12, 12, 9) },
  ray: { line: 'M12 3v18' },
  slash: { line: 'M4 20 20 4' },
  backslash: { line: 'M4 4 20 20' },
  smoke: { fills: [{ d: circ(8, 14, 6.5) + circ(15, 9.5, 7) + circ(17.5, 15.5, 5.5) }] },
  pizza: {
    fills: [
      { d: 'M1 12 L18 3 Q20 12 18 21Z' },
      { d: 'M17 2.6 Q23 3 22.6 12 Q23 21 17 21.4 Q20 12 17 2.6Z', color: '#B5622B' },
      { d: circ(14, 8.5, 2.1) + circ(14.5, 15.5, 2.1) + circ(8.5, 12, 1.8), color: '#D8324A' },
    ],
    line: 'M1 12 L17 3 Q23 3 22.6 12 Q23 21 17 21Z',
    lineColor: INK,
    lineWidth: 1,
  },
} satisfies Record<string, ParticleShape>;

/** `own`: la fruta de esa mitad; `other`: la de la otra; `ink`/`smoke`: según claro u oscuro. */
export type ParticleColor = 'own' | 'other' | 'ink' | 'smoke' | `#${string}`;

export type Particle = {
  shape: keyof typeof PARTICLE_SHAPES;
  /** Desde la rendija hacia afuera, en px del lienzo de referencia. */
  x: number;
  y: number;
  size: number;
  /** Segundos de espera. */
  delay: number;
  color: ParticleColor;
  motion: ParticleMotion;
};

type ParticleRow = [
  Particle['shape'],
  number,
  number,
  number,
  number,
  ParticleColor,
  ParticleMotion,
];

const particles = (...rows: ParticleRow[]): Particle[] =>
  rows.map(([shape, x, y, size, delay, color, motion]) => ({
    shape,
    x,
    y,
    size,
    delay,
    color,
    motion,
  }));

// ---------------------------------------------------------------------------
// Las 16 caras (más la tranquila y la dormida)
// ---------------------------------------------------------------------------

export type MascotMood = {
  face: HalfFace;
  /** Los lentes no parpadean. */
  noBlink?: boolean;
  body: BodyMotion;
  /** Cambios de la cara mientras actúa (`undefined` quita el trazo). */
  acting?: Partial<HalfFace>;
  eye?: MovingPart;
  mouth?: MovingPart;
  arm?: MovingPart;
  drop?: MovingPart;
  particles: Particle[];
};

const FACES = {
  calm: {
    face: { eyeFill: circ(28, 46, 5.5), ...smile(33, 65, 'M33 65 Q38 71 46 71') },
    body: 'breathe',
    particles: [],
  },
  happy: {
    face: { eyeLine: HAPPY, mouthFill: GRIN, blush: BLUSH },
    body: 'hop',
    particles: particles(
      ['spark', 96, 6, 24, 0, 'other', 'pop'],
      ['spark', 112, 60, 16, 0.25, 'ink', 'pop'],
      ['spark', 50, -26, 18, 0.45, 'ink', 'pop'],
      ['spark', 88, -14, 20, 0.9, 'other', 'pop'],
    ),
  },
  peaceful: {
    face: { eyeLine: CLOSED, ...smile(32, 65, 'M32 65 Q38 71 46 71') },
    body: 'breathe',
    particles: particles(
      ['ring', 70, -4, 18, 0, 'ink', 'rise'],
      ['ring', 40, -10, 12, 0.4, 'ink', 'rise'],
      ['ring', 84, 10, 10, 0.7, 'ink', 'rise'],
    ),
  },
  smitten: {
    face: { eyeFill: HEART, ...smile(28, 63, 'M28 63 Q35 73 46 73'), blush: BLUSH },
    body: 'sway',
    acting: { eyeFill: undefined, eyeLine: CLOSED },
    particles: particles(
      ['heart', 62, 4, 28, 0, 'other', 'rise'],
      ['heart', 30, -8, 18, 0.25, 'other', 'rise'],
      ['heart', 90, 26, 20, 0.45, 'other', 'rise'],
      ['heart', 48, 0, 24, 0.7, 'other', 'rise'],
      ['heart', 78, 10, 16, 0.9, 'other', 'rise'],
    ),
  },
  cuddly: {
    face: {
      eyeLine: HAPPY,
      ...smile(30, 63, 'M30 63 Q36 72 46 72'),
      blush: BLUSH,
      arm: 'M9 68 Q-6 65 -9 48',
    },
    body: 'hug',
    arm: { motion: 'wave', at: [9, 68] },
    particles: particles(
      ['heart', 10, 0, 20, 0.5, 'other', 'rise'],
      ['heart', 30, -6, 15, 1.1, 'other', 'rise'],
    ),
  },
  sleepy: {
    face: {
      eyeLine: 'M18 46 Q27 52 36 46',
      mouthFill: 'M46 59 A6 7 0 0 0 46 73 Z',
      floatLeft: ZZ_LEFT,
      floatRight: ZZ_RIGHT,
    },
    body: 'nod',
    acting: {
      eyeLine: 'M17 45 Q27 53 37 45',
      mouthFill: 'M46 57 A9 10 0 0 0 46 77 Z',
      floatLeft: undefined,
      floatRight: undefined,
    },
    mouth: { motion: 'yawn', at: [46, 67] },
    particles: particles(
      ['zed', 66, 6, 14, 1.0, 'ink', 'rise'],
      ['zed', 82, 6, 20, 1.2, 'ink', 'rise'],
      ['zed', 98, 8, 26, 1.4, 'ink', 'rise'],
    ),
  },
  hungry: {
    face: {
      eyeLine: HAPPY,
      mouthFill: GRIN,
      tongue: 'M46 70 Q37 69 35 75 Q40 79 46 79 Z',
      drop: tear(29, 67),
    },
    body: 'chew',
    acting: { drop: undefined },
    particles: particles(['pizza', 22, 132, 66, 0, '#FFE08A', 'bite']),
  },
  excited: {
    face: { eyeFill: star(27, 45, 10), mouthFill: GRIN },
    body: 'jump',
    particles: particles(
      ['star', 92, -4, 24, 0, 'other', 'pop'],
      ['star', 112, 70, 18, 0.3, 'ink', 'pop'],
      ['star', 40, -30, 20, 0.6, 'other', 'pop'],
      ['star', 104, 24, 16, 0.9, 'ink', 'pop'],
      ['star', 66, -22, 22, 1.1, 'other', 'pop'],
    ),
  },
  cool: {
    face: {
      eyeFill: 'M16 38 H40 V46 A10 10 0 0 1 30 56 H26 A10 10 0 0 1 16 46 Z M38 39 H46 V43 H38Z',
      ...smile(34, 68, 'M34 68 Q39 72 46 72'),
    },
    noBlink: true,
    body: 'tilt',
    acting: { glint: 'M21 50 L30 41 L34 41 L24 52Z' },
    particles: particles(
      ['spark', 74, 68, 30, 0.35, '#FFFFFF', 'pop'],
      ['spark', 100, 20, 18, 0.8, 'ink', 'pop'],
    ),
  },
  party: {
    face: {
      eyeLine: HAPPY,
      mouthFill: GRIN,
      blush: BLUSH,
      hat: 'M46 -16 L30 8 Q38 4.5 46 4 Z',
    },
    body: 'jump',
    particles: particles(
      ['paper', 20, -40, 13, 0, 'other', 'fall'],
      ['dot', 52, -34, 11, 0.12, 'ink', 'fall'],
      ['paper', 84, -20, 12, 0.24, 'own', 'fall'],
      ['dot', 108, 10, 11, 0.36, 'other', 'fall'],
      ['paper', 66, -44, 12, 0.55, 'ink', 'fall'],
      ['dot', 34, -30, 12, 0.7, 'own', 'fall'],
      ['paper', 100, -10, 14, 0.85, 'other', 'fall'],
    ),
  },
  thinking: {
    face: {
      eyeFill: circ(31, 41, 5.5),
      ...smile(33, 67, 'M33 67 L46 67'),
      floatLeft: circ(4, 6, 1) + circ(-2, -5, 2),
      floatRight: circ(42, 6, 1) + circ(48, -5, 2),
    },
    body: 'tilt',
    acting: { floatLeft: undefined, floatRight: undefined, eyeFill: circ(23, 41, 5.5) },
    particles: particles(
      ['ask', 72, -30, 34, 0.1, 'ink', 'pop'],
      ['ask', 104, 4, 22, 0.55, 'ink', 'pop'],
      ['spark', 70, -34, 40, 1.15, 'other', 'pop'],
    ),
  },
  soSo: {
    face: {
      eyeFill: circ(27, 46, 5.5),
      ...smile(33, 66, 'M33 66 Q38 70 46 70'),
      drop: tear(14.5, 19),
    },
    body: 'sway',
    drop: { motion: 'tearFall', at: [14.5, 19] },
    particles: [],
  },
  angry: {
    face: {
      eyeLine: 'M17 36 L35 43',
      eyeFill: circ(27, 51, 5),
      ...smile(33, 73, 'M33 73 Q37 66 46 66'),
    },
    body: 'shake',
    acting: { blush: circ(15, 62, 8), eyeLine: 'M16 38 L36 47' },
    particles: particles(
      ['smoke', 66, -8, 44, 0, 'smoke', 'smoke'],
      ['smoke', 88, 18, 38, 0.25, 'smoke', 'smoke'],
      ['smoke', 58, -10, 48, 0.6, 'smoke', 'smoke'],
      ['smoke', 86, 14, 44, 0.9, 'smoke', 'smoke'],
      ['smoke', 70, -6, 40, 1.1, 'smoke', 'smoke'],
    ),
  },
  stressed: {
    face: {
      eyeLine: 'M19 39 L34 46 L19 53',
      mouthLine: 'M30 70 L34.5 65 L39 70 L43 66 L46 66',
    },
    body: 'shake',
    particles: particles(
      ['ray', 34, -34, 24, 0, 'ink', 'pop'],
      ['backslash', 76, -20, 24, 0.15, 'ink', 'pop'],
      ['slash', 104, 8, 22, 0.3, 'ink', 'pop'],
      ['ray', 50, -36, 22, 0.8, 'ink', 'pop'],
      ['slash', 92, -10, 22, 0.95, 'ink', 'pop'],
    ),
  },
  tender: {
    face: {
      eyeFill: circ(27, 47, 8.5),
      glint: circ(24, 43, 2.8),
      ...smile(32, 71, 'M32 71 Q37 67 46 67'),
      blush: BLUSH,
    },
    body: 'still',
    acting: { glint: circ(24, 43, 3.2) + circ(30.5, 50.5, 1.6), drop: tear(27, 58, 0.62) },
    eye: { motion: 'bigEye', at: [27, 47] },
    drop: { motion: 'tearGrow', at: [27, 57] },
    particles: [],
  },
  teary: {
    face: {
      eyeLine: 'M18 47 Q27 40 36 47',
      ...smile(33, 73, 'M33 73 Q38 65 46 65'),
      drop: tear(24, 53),
    },
    body: 'sink',
    eye: { motion: 'sadEye', at: [27, 45] },
    drop: { motion: 'tearFall', at: [24, 53] },
    particles: [],
  },
  melting: {
    face: {
      eyeLine: 'M18 48 Q27 41 36 48',
      ...smile(27, 70, 'M27 70 C30 64 34 64 37 68 C40 72 42 72 46 72'),
      // Mismo sentido que la media luna: unidas en un solo trazo (widget) no dejan huecos.
      melt: 'M14 81 v17 a3.5 3.5 0 0 0 7 0 v-17Z M31 92 v10 a3.5 3.5 0 0 0 7 0 v-10Z',
    },
    body: 'melt',
    eye: { motion: 'sadEye', at: [27, 45] },
    particles: particles(
      ['drop', 16, 205, 20, 0.5, 'own', 'fall'],
      ['drop', 62, 195, 24, 0.8, 'own', 'fall'],
      ['drop', 40, 210, 16, 1.05, 'own', 'fall'],
    ),
  },
  /** De noche (v0.18.1): no es un mood, solo cómo descansa. Al tocarla actúa el suyo y se duerme. */
  asleep: {
    face: {
      eyeLine: CLOSED,
      ...smile(37, 66, 'M37 66 Q41 69 46 69'),
      blush: BLUSH,
      floatLeft: ZZ_LEFT,
      floatRight: ZZ_RIGHT,
    },
    noBlink: true,
    body: 'breathe',
    particles: [],
  },
} satisfies Record<string, MascotMood>;

export type MascotFaceKey = keyof typeof FACES;

/** Cara de cada mood, en el orden de `MOOD_OPTIONS`. */
const FACE_BY_EMOJI: Record<string, MascotFaceKey> = {
  '😄': 'happy',
  '😌': 'peaceful',
  '🥰': 'smitten',
  '🤗': 'cuddly',
  '😴': 'sleepy',
  '🤤': 'hungry',
  '🤩': 'excited',
  '😎': 'cool',
  '🥳': 'party',
  '🤔': 'thinking',
  '😅': 'soSo',
  '😤': 'angry',
  '😫': 'stressed',
  '🥺': 'tender',
  '😢': 'teary',
  '🫠': 'melting',
};

export const MASCOT_MOODS: readonly { emoji: string; label: string; face: MascotFaceKey }[] =
  MOOD_OPTIONS.map((o) => ({ ...o, face: FACE_BY_EMOJI[o.emoji] ?? 'calm' }));

/** La cara de un mood; sin mood (o con un emoji desconocido), la tranquila. */
export function faceForMood(emoji: string | null | undefined): MascotFaceKey {
  return (emoji && FACE_BY_EMOJI[emoji]) || 'calm';
}

/**
 * Lo que se ve sobre cada mitad según la pregunta de hoy: una palomita si ya contestó y, cuando ya
 * están los dos, un corazón en cada una.
 */
export type QuestionMark = 'check' | 'heart';

export function questionMarks(answered: { me: boolean; partner: boolean }): {
  me: QuestionMark | undefined;
  partner: QuestionMark | undefined;
} {
  const mark: QuestionMark = answered.me && answered.partner ? 'heart' : 'check';
  return {
    me: answered.me ? mark : undefined,
    partner: answered.partner ? mark : undefined,
  };
}

/** Globito de la mitad derecha (el de la izquierda va en espejo): afuera, con el pico hacia ella. */
export const MARK_BUBBLE =
  'M46 9 h10 a6 6 0 0 1 6 6 v5 a6 6 0 0 1 -6 6 h-7 l-6 5 v-5.4 a6 6 0 0 1 -3 -5.6 v-5 a6 6 0 0 1 6 -6Z';
/** Centro del globito derecho; el izquierdo está en `46 - x`. */
export const MARK_CENTER = [51, 17.5] as const;

export function mascotMood(key: MascotFaceKey): MascotMood {
  return FACES[key];
}

/** Trazos de la cara: en reposo o mientras actúa. */
export function halfFace(key: MascotFaceKey, acting = false): HalfFace {
  const mood = mascotMood(key);
  return acting && mood.acting ? { ...mood.face, ...mood.acting } : mood.face;
}

export function particleShape(shape: Particle['shape']): ParticleShape {
  return PARTICLE_SHAPES[shape];
}

// ---------------------------------------------------------------------------
// Separación
// ---------------------------------------------------------------------------

const GAP_TOGETHER = 7;
const GAP_NEAR = 9;
const GAP_PER_DAY = 0.5;
export const GAP_MAX = 37;

/**
 * Rendija entre las dos mitades, en dp: juntos, 7; esperando, 9 más medio por día; con tope de 37.
 * Sin visita a la vista (`daysUntil` null) quedan en el tope.
 */
export function mascotGap(opts: { together: boolean; daysUntil: number | null }): number {
  if (opts.together) return GAP_TOGETHER;
  if (opts.daysUntil === null || !Number.isFinite(opts.daysUntil)) return GAP_MAX;
  return Math.min(GAP_MAX, GAP_NEAR + Math.max(0, opts.daysUntil) * GAP_PER_DAY);
}

// ---------------------------------------------------------------------------
// De cuadros clave a muestras
// ---------------------------------------------------------------------------

/** Lienzo de referencia de los movimientos (una mitad de 46×100 a este tamaño). */
export const REF_WIDTH = 113;
export const REF_HEIGHT = 246;
/** Cada cuánto se toma una muestra, en ms. */
export const SAMPLE_MS = 20;
/** Lo mínimo que dura una reacción. */
export const REACTION_MS = 2400;

/** Valores listos para el hilo de UI: uno cada `SAMPLE_MS`, todos del mismo largo. */
export type Track = {
  x: number[];
  y: number[];
  sx: number[];
  sy: number[];
  /** Grados. */
  r: number[];
  o: number[];
};

const EASE_POINTS: Record<Exclude<Ease, 'linear'>, readonly [number, number, number, number]> = {
  in: [0.42, 0, 1, 1],
  out: [0, 0, 0.58, 1],
  inOut: [0.42, 0, 0.58, 1],
  ease: [0.25, 0.1, 0.25, 1],
};

/** Curva de Bézier de CSS, resuelta por bisección (solo corre al preparar las muestras). */
function easeAt(ease: Ease, p: number): number {
  if (ease === 'linear' || p <= 0 || p >= 1) return Math.min(1, Math.max(0, p));
  const [x1, y1, x2, y2] = EASE_POINTS[ease];
  const curve = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (curve(x1, x2, mid) < p) lo = mid;
    else hi = mid;
  }
  return curve(y1, y2, (lo + hi) / 2);
}

/** Valor de una propiedad en `p` (0 a 1), con la curva aplicada entre cada par de cuadros. */
function valueAt(points: readonly { at: number; v: number }[], p: number, ease: Ease): number {
  const next = points.findIndex((k) => k.at >= p);
  if (next === 0) return points[0]!.v;
  if (next < 0) return points[points.length - 1]!.v;
  const a = points[next - 1]!;
  const b = points[next]!;
  return a.v + (b.v - a.v) * easeAt(ease, (p - a.at) / (b.at - a.at || 1));
}

/** Completa los extremos: lo que no diga nada en 0 o en 1 está en reposo. */
function closed(points: { at: number; v: number }[], rest: number) {
  const out = [...points];
  if (out[0]?.at !== 0) out.unshift({ at: 0, v: rest });
  if (out[out.length - 1]?.at !== 1) out.push({ at: 1, v: rest });
  return out;
}

export function motionEnd(m: Motion): number {
  return (m.delay ?? 0) + m.ms * (m.times ?? 1);
}

/**
 * Muestrea un movimiento sobre `total` ms. `hold` deja el primer y el último cuadro puestos antes
 * y después (partículas); sin él, fuera del movimiento todo está en reposo.
 */
export function sampleMotion(m: Motion, total: number, hold = false): Track {
  const keys = ['x', 'y', 'sx', 'sy', 'r'] as const;
  const points = Object.fromEntries(
    keys.map((k) => [
      k,
      closed(
        m.frames.map((f) => ({ at: f.at, v: f[k] ?? REST[k] })),
        REST[k],
      ),
    ]),
  ) as Record<(typeof keys)[number], { at: number; v: number }[]>;
  const fades = closed(
    (m.fades ?? []).map((f) => ({ at: f.at, v: f.o })),
    1,
  );
  const delay = m.delay ?? 0;
  const end = motionEnd(m);
  const track: Track = { x: [], y: [], sx: [], sy: [], r: [], o: [] };
  const n = Math.ceil(total / SAMPLE_MS);
  for (let i = 0; i <= n; i++) {
    const t = i * SAMPLE_MS;
    const outside = t < delay || t >= end;
    if (outside && !hold) {
      for (const k of keys) track[k].push(REST[k]);
      track.o.push(1);
      continue;
    }
    const p = t < delay ? 0 : t >= end ? 1 : ((t - delay) % m.ms) / m.ms;
    for (const k of keys) track[k].push(valueAt(points[k], p, m.ease));
    track.o.push(valueAt(fades, p, m.ease));
  }
  return track;
}

/** Lo que dura la reacción de una cara: hasta que se va lo último que salió de ella. */
export function reactionMs(key: MascotFaceKey): number {
  const ends = mascotMood(key).particles.map((p) => p.delay * 1000 + PARTICLE_MOTIONS[p.motion].ms);
  return Math.max(REACTION_MS, ...ends);
}

export type Side = 'left' | 'right';

/** Lo mínimo que queda de rendija mientras actúa, en dp. */
export const GAP_MIN = 3;

/** El borde recto de la media luna (con su sombra), en px de referencia. */
const EDGE_TOP = ((4 - 2) * REF_HEIGHT) / 100;
const EDGE_BOTTOM = ((100 - 2) * REF_HEIGHT) / 100;

/**
 * El movimiento del cuerpo de una mitad. La rendija nunca se cierra: si un gesto empuja el borde
 * recto más allá de `room` (px de referencia que hay hacia la otra mitad), la mitad se recorre
 * hacia afuera lo que haga falta en ese instante.
 */
export function bodyTrack(key: MascotFaceKey, side: Side, room: number): Track {
  const name = mascotMood(key).body;
  const motion: Motion = BODY_MOTIONS[name];
  const track = sampleMotion(motion, reactionMs(key));
  const [ox, oy] = bodyOrigin(key, side);
  // `hug` y `nod` están escritos para la derecha; en la izquierda van en espejo.
  if (side === 'left' && (name === 'hug' || name === 'nod')) {
    track.x = track.x.map((v) => -v);
    track.r = track.r.map((v) => -v);
  }
  const inward = side === 'left' ? 1 : -1;
  const edgeX = (side === 'left' ? 1 - ox : -ox) * REF_WIDTH;
  track.x = track.x.map((x, i) => {
    const rad = (track.r[i]! * Math.PI) / 180;
    const reach = Math.max(
      ...[EDGE_TOP, EDGE_BOTTOM].map((edgeY) => {
        const px = edgeX * track.sx[i]!;
        const py = (edgeY - oy * REF_HEIGHT) * track.sy[i]!;
        return (x + px * Math.cos(rad) - py * Math.sin(rad) - edgeX) * inward;
      }),
    );
    return reach > room ? x - (reach - room) * inward : x;
  });
  return track;
}

/** Punto de apoyo del cuerpo (0 a 1) para `transformOrigin`. */
export function bodyOrigin(key: MascotFaceKey, side: Side): readonly [number, number] {
  const motion: Motion = BODY_MOTIONS[mascotMood(key).body];
  const [x, y] = motion.origin ?? [0.5, 0.5];
  return [side === 'left' ? 1 - x : x, y];
}

/** El movimiento de una parte de la cara, en unidades del lienzo y ya espejado para la derecha. */
export function partTrack(part: MovingPart, side: Side, total: number): Track {
  const track = sampleMotion(PART_MOTIONS[part.motion], total);
  if (side === 'left') return track;
  return { ...track, x: track.x.map((v) => -v), r: track.r.map((v) => -v) };
}

export function particleTrack(p: Particle, total: number): Track {
  return sampleMotion({ ...PARTICLE_MOTIONS[p.motion], delay: p.delay * 1000 }, total, true);
}
