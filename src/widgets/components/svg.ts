// Formas de los widgets 1×1 (docs/DISENO.md §9, D128). Dos estilos con la misma geometría:
// - tonal: color de fruta al 100 % y una copia más oscura de la misma fruta desplazada hacia
//   abajo, sin brillos ni transparencias.
// - frost ("Escarcha"): monocromático, blanco translúcido plano con un contorno fino. Android no
//   deja desenfocar lo que hay detrás de un widget, así que es solo transparencia: "tú" y "tu
//   pareja" se distinguen por la opacidad, no por el color.
// El widget de mood es la **mascota**: el símbolo de la app con cara, que reacciona al mood.
// Cadenas SVG puras, sin React. Las dibuja `SvgWidget` (AndroidSVG), así que se evita
// `paint-order`, `rgba()`, `<text>` y `href` sin espacio de nombres: el dato va aparte, en un
// `TextWidget` con sombra.
import { FRUITS, tint, type FruitKey } from '@/lib/fruits';
import { halfFace, type HalfFace, type MascotFaceKey } from '@/lib/mascot';
import type { WidgetStyle } from '@/lib/widgets';

/** Lienzo de las formas: 100×100 con margen para la sombra tonal. */
const VIEWBOX = '-2 -2 104 104';
/** La mascota necesita aire alrededor para inclinarse y para sus detalles (zz, confeti, …). */
const MASCOT_VIEWBOX = '-15 -18 130 130';

export type WidgetShapeOptions = {
  /** Fruta de cada quien (tú / tu pareja). */
  me: FruitKey;
  partner: FruitKey;
  /** Tamaño en dp del cuadrado de la forma. */
  size: number;
  /** Sufijo para los ids de degradados y recortes (únicos por SVG). */
  id?: string;
  /** Estilo de dibujo (tonal si se omite). */
  style?: WidgetStyle;
};

const hex = (key: FruitKey): string => FRUITS[key].hex;

const WHITE = '#FFFFFF';
/** Tinta del tema claro: la cara de la mascota se lee sobre las 7 frutas. */
const INK = '#1B1B1F';
/** Gotas (lágrimas, sudor, baba). */
const DROP = '#9FD3FF';
const CHEEK = '#D4124A';
const TONGUE = '#FF7A8A';

/** Desplazamiento (en unidades del lienzo) y oscurecimiento de la sombra tonal. */
export const TONAL_OFFSET = 4;
export const TONAL_SHADE = 0.3;

/** La misma fruta, más oscura: el color de su sombra tonal. */
export const shade = (color: string): string => tint(color, '#000000', 1 - TONAL_SHADE);

/** Una pieza tonal: sombra más oscura desplazada hacia abajo y la fruta encima. */
export function tonal(d: string, fill: string, clip = ''): string {
  const body =
    `<path d="${d}" transform="translate(0,${TONAL_OFFSET})" fill="${shade(fill)}"/>` +
    `<path d="${d}" fill="${fill}"/>`;
  return clip ? `<g clip-path="url(#${clip})">${body}</g>` : body;
}

/** Opacidades y trazo del estilo Escarcha (blanco sobre el fondo de pantalla). */
export const FROST = {
  /** Gris neutro del relleno: se lee sobre fondos claros y oscuros. */
  base: '#8A8A90',
  /** Relleno de una pieza que no es ni tuya ni de tu pareja. */
  fill: 0.38,
  /** Tu pieza: un poco más cargada. */
  me: 0.45,
  /** La pieza de tu pareja: más tenue. */
  partner: 0.32,
  /** Contorno fino de toda pieza. */
  stroke: 0.5,
  /** Grosor del contorno en el lienzo de 100. */
  strokeWidth: 1.8,
  /** Relleno de avance (media luna) sobre la base translúcida. */
  progress: 0.75,
  /** Aro de la story. */
  ring: 0.38,
  /** Rastro oscuro (lágrima, brillo) que sustituye a los detalles de color. */
  glint: 0.3,
} as const;

/** Una pieza Escarcha: blanco translúcido con contorno blanco fino, sin sombra desplazada. */
export function frostPiece(d: string, alpha: number, clip = ''): string {
  const body =
    `<path d="${d}" fill="${FROST.base}" fill-opacity="${alpha}" stroke="${WHITE}" ` +
    `stroke-opacity="${FROST.stroke}" stroke-width="${FROST.strokeWidth}" stroke-linejoin="round"/>`;
  return clip ? `<g clip-path="url(#${clip})">${body}</g>` : body;
}

const isFrost = (o: WidgetShapeOptions): boolean => o.style === 'frost';

/** Pieza de "tú" (`me`) o de tu pareja (`partner`) en el estilo de `o`. */
function piece(o: WidgetShapeOptions, role: 'me' | 'partner', d: string, clip = ''): string {
  return isFrost(o) ? frostPiece(d, FROST[role], clip) : tonal(d, hex(o[role]), clip);
}

function wrap(o: WidgetShapeOptions, defs: string, inner: string, viewBox = VIEWBOX): string {
  const px = Math.max(1, Math.round(o.size));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" ` +
    `width="${px}" height="${px}" viewBox="${viewBox}">` +
    (defs ? `<defs>${defs}</defs>` : '') +
    `${inner}</svg>`
  );
}

const idOf = (o: WidgetShapeOptions, base: string): string => `${base}${o.id ?? ''}`;

/** Círculo como trazo `path`. */
const circle = (cx: number, cy: number, r: number): string =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

// ---------------------------------------------------------------------------
// Días juntos: corazón partido (mitad izquierda tu pareja, derecha tú).
// ---------------------------------------------------------------------------

const HEART =
  'M50 90 C18 68 8 48 8 32 C8 18 19 8 32 8 C40 8 47 12 50 19 C53 12 60 8 68 8 C81 8 92 18 92 32 C92 48 82 68 50 90 Z';

export function daysShapeSvg(o: WidgetShapeOptions): string {
  const id = idOf(o, 'd');
  const defs =
    `<clipPath id="cl${id}"><rect x="-2" y="-2" width="49.5" height="104"/></clipPath>` +
    `<clipPath id="cr${id}"><rect x="52.5" y="-2" width="49.5" height="104"/></clipPath>`;
  return wrap(o, defs, piece(o, 'partner', HEART, `cl${id}`) + piece(o, 'me', HEART, `cr${id}`));
}

// ---------------------------------------------------------------------------
// Mascota: el símbolo (dos medias lunas, izquierda tú, derecha tu pareja) con cara. En el widget de
// mood siente lo que siente tu pareja, con **la misma cara que en la app** (`src/lib/mascot.ts`):
// media cara por mitad, en espejo, y la rendija libre. Cambia la postura de la mascota completa.
// ---------------------------------------------------------------------------

const HALF_LEFT = 'M46 4 A46 46 0 0 0 46 96 Z';
/** Lleva los trazos de la mitad izquierda a la derecha (rendija de 46 a 54). */
const MIRROR = 'translate(100,0) scale(-1,1)';
/** Lo que flota a la derecha se dibuja desde su rendija (en la app cada mitad es su lienzo). */
const FLOAT_RIGHT = 'translate(54,0)';
const FACE_LINE = 5.5;

type Posture = {
  /** Inclinación de toda la mascota, en grados. */
  tilt?: number;
  /** Brinco (negativo) o caída (positivo). */
  y?: number;
  /** Cuánto se separa cada mitad de la rendija; nunca se acercan. */
  gap?: number;
};

export const MASCOT_POSTURES: Partial<Record<MascotFaceKey, Posture>> = {
  happy: { y: -3 },
  sleepy: { tilt: 8, y: 2 },
  excited: { y: -4 },
  cool: { tilt: -4 },
  thinking: { tilt: -6 },
  angry: { gap: 4 },
  stressed: { gap: 3 },
  teary: { y: 3 },
};

const stroke = (d: string, color: string, width: number, extra = ''): string =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" ` +
  `stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const filled = (d: string, color: string, extra = ''): string =>
  `<path d="${d}" fill="${color}"${extra}/>`;
/** Detalle blanco con contorno oscuro fino: se lee sobre fondos claros y oscuros. */
const outlined = (d: string, width = 3.2): string =>
  stroke(d, '#000000', width + 2.4, ' stroke-opacity="0.35"') + stroke(d, WHITE, width);

/** Los trazos de media cara. En Escarcha la tinta pasa a blanco y no queda nada de color. */
function faceSvg(face: HalfFace, frost: boolean): string {
  const ink = frost ? WHITE : INK;
  /** Lo que va encima de la tinta (brillo, lengua): en Escarcha, un rastro oscuro. */
  const over = (d: string, color: string) =>
    frost ? filled(d, '#000000', ` fill-opacity="${FROST.glint}"`) : filled(d, color);
  return (
    (face.blush ? filled(face.blush, frost ? WHITE : CHEEK, ' fill-opacity="0.4"') : '') +
    (face.eyeLine ? stroke(face.eyeLine, ink, FACE_LINE) : '') +
    (face.eyeFill ? filled(face.eyeFill, ink) : '') +
    (face.glint ? over(face.glint, WHITE) : '') +
    // `butt`: la boca termina al ras de la rendija y nunca la cruza.
    (face.mouthLine
      ? `<path d="${face.mouthLine}" stroke="${ink}" stroke-width="${FACE_LINE}" fill="none" ` +
        `stroke-linecap="butt"/>`
      : '') +
    (face.mouthFill ? filled(face.mouthFill, ink) : '') +
    (face.tongue ? over(face.tongue, TONGUE) : '') +
    (face.drop
      ? frost
        ? filled(face.drop, WHITE)
        : filled(face.drop, DROP, ` stroke="${INK}" stroke-width="1.5"`)
      : '')
  );
}

/** Bracito: en tonal lleva su sombra; en Escarcha, translúcido. */
function armSvg(o: WidgetShapeOptions, role: 'me' | 'partner', d: string): string {
  if (isFrost(o)) return stroke(d, FROST.base, 10, ` stroke-opacity="${FROST[role]}"`);
  const color = hex(o[role]);
  return `<g transform="translate(0,3)">${stroke(d, shade(color), 10)}</g>` + stroke(d, color, 10);
}

export function mascotSvg(o: WidgetShapeOptions & { mood?: MascotFaceKey }): string {
  const frost = isFrost(o);
  const key = o.mood ?? 'calm';
  const face = halfFace(key);
  const { tilt = 0, y = 0, gap = 0 } = MASCOT_POSTURES[key] ?? {};
  const half = (role: 'me' | 'partner') => {
    const art =
      (face.arm ? armSvg(o, role, face.arm) : '') +
      piece(o, role, HALF_LEFT + (face.melt ? ` ${face.melt}` : '')) +
      // Sobre el fondo de pantalla la tinta se pierde: el gorro va en blanco, como los zz.
      (face.hat
        ? filled(face.hat, WHITE, ' stroke="#000000" stroke-opacity="0.35" stroke-width="1.2"')
        : '') +
      faceSvg(face, frost);
    const placed = `<g transform="translate(${-gap},0)">${art}</g>`;
    return role === 'me' ? placed : `<g transform="${MIRROR}">${placed}</g>`;
  };
  const float =
    (face.floatLeft ? outlined(face.floatLeft) : '') +
    (face.floatRight ? `<g transform="${FLOAT_RIGHT}">${outlined(face.floatRight)}</g>` : '');
  return wrap(
    o,
    '',
    `<g transform="translate(0,${y}) rotate(${tilt} 50 96)">${half('me')}${half('partner')}</g>` +
      float,
    MASCOT_VIEWBOX,
  );
}

// ---------------------------------------------------------------------------
// La próxima vez: media luna de tu fruta que se llena con la de tu pareja.
// ---------------------------------------------------------------------------

export const MOON = 'M6 76 A44 44 0 0 1 94 76 Z';
export const MOON_BASE = 76;
export const MOON_RADIUS = 44;

/** Nivel de llenado (0 a 1) con el que se dibuja la media luna. */
export const clampProgress = (p: number): number =>
  Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0.5;

/** Coordenada Y del borde superior del llenado. */
export const fillTop = (progress: number): number =>
  MOON_BASE - MOON_RADIUS * clampProgress(progress);

export function nextShapeSvg(o: WidgetShapeOptions & { progress: number }): string {
  const id = idOf(o, 'n');
  const top = fillTop(o.progress);
  const height = MOON_BASE - top;
  const defs = `<clipPath id="cd${id}"><path d="${MOON}"/></clipPath>`;
  return wrap(
    o,
    defs,
    piece(o, 'me', MOON) +
      `<rect x="0" y="${top}" width="100" height="${height}" ` +
      (isFrost(o)
        ? `fill="${WHITE}" fill-opacity="${FROST.progress}" `
        : `fill="${hex(o.partner)}" `) +
      `clip-path="url(#cd${id})"/>` +
      `<path d="M2 82 H98" stroke="${WHITE}" stroke-width="3.5" stroke-linecap="round"/>`,
  );
}

// ---------------------------------------------------------------------------
// Distancia: dos círculos, más juntos mientras más cerca.
// ---------------------------------------------------------------------------

const DIST_R = 22;
const DIST_NEAR = 36;
const DIST_FAR = 56;
const DIST_CAP_KM = 3000;

/** Separación de los centros: de 36 (0 km) a 56 (3,000 km o más), en escala logarítmica. */
export function distanceSeparation(km: number | null | undefined): number {
  if (km == null || !Number.isFinite(km) || km < 0) return DIST_FAR - 4;
  const t = Math.min(1, Math.log10(1 + km) / Math.log10(1 + DIST_CAP_KM));
  return DIST_NEAR + (DIST_FAR - DIST_NEAR) * t;
}

export function distShapeSvg(o: WidgetShapeOptions & { km: number | null }): string {
  const sep = distanceSeparation(o.km);
  const ax = 50 - sep / 2;
  const bx = 50 + sep / 2;
  const cy = 52;
  return wrap(
    o,
    '',
    piece(o, 'me', circle(ax, cy, DIST_R)) +
      piece(o, 'partner', circle(bx, cy, DIST_R)) +
      `<path d="M${ax} ${cy - 28} Q50 ${cy - 50} ${bx} ${cy - 28}" fill="none" stroke="${WHITE}" ` +
      `stroke-width="3.6" stroke-linecap="round" stroke-dasharray="0.1 7"/>`,
  );
}

// ---------------------------------------------------------------------------
// Story de tu pareja: foto en círculo con aro de las dos frutas y punto si hay nueva.
// ---------------------------------------------------------------------------

export function storyShapeSvg(
  o: WidgetShapeOptions & { photo: string | null; dot: boolean },
): string {
  const id = idOf(o, 's');
  const frost = isFrost(o);
  const p = hex(o.partner);
  const m = hex(o.me);
  const gradient = (gid: string, a: string, b: string) =>
    `<linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
  const defs =
    (frost ? '' : gradient(`g${id}`, p, m) + gradient(`h${id}`, shade(p), shade(m))) +
    `<clipPath id="cs${id}"><circle cx="50" cy="50" r="34"/></clipPath>`;
  // Sin foto el círculo queda en la fruta de tu pareja. La foto es contenido: siempre en color.
  const inner = o.photo
    ? `<image xlink:href="${o.photo}" x="16" y="16" width="68" height="68" ` +
      `preserveAspectRatio="xMidYMid slice" clip-path="url(#cs${id})"/>`
    : piece(o, 'partner', circle(50, 50, 30));
  const newDot = o.dot
    ? frost
      ? `<circle cx="84" cy="16" r="8" fill="${WHITE}"/>`
      : `<circle cx="84" cy="16" r="8" fill="${p}" stroke="${WHITE}" stroke-width="2.5"/>`
    : '';
  const ring = frost
    ? `<circle cx="50" cy="50" r="42" fill="none" stroke="${FROST.base}" stroke-opacity="${FROST.ring}" ` +
      `stroke-width="8"/>`
    : `<circle cx="50" cy="${50 + TONAL_OFFSET}" r="42" fill="none" stroke="url(#h${id})" stroke-width="8"/>` +
      `<circle cx="50" cy="50" r="42" fill="none" stroke="url(#g${id})" stroke-width="8"/>`;
  return wrap(o, defs, ring + inner + newDot);
}

// ---------------------------------------------------------------------------
// Racha: chispa grande (tu fruta) y chica (la de tu pareja).
// ---------------------------------------------------------------------------

const SPARK_BIG =
  'M46 4 C51 30 66 46 92 52 C66 58 51 74 46 100 C41 74 26 58 0 52 C26 46 41 30 46 4Z';
const SPARK_SMALL =
  'M80 6 C81 16 85 20 95 22 C85 24 81 28 80 38 C79 28 75 24 65 22 C75 20 79 16 80 6Z';

/** Opacidad de la chispa apagada (racha en 0). */
export const SPARK_OFF_OPACITY = 0.35;

export function streakShapeSvg(o: WidgetShapeOptions & { active: boolean }): string {
  const group = o.active ? '<g>' : `<g opacity="${SPARK_OFF_OPACITY}">`;
  return wrap(
    o,
    '',
    `${group}<g transform="translate(5,-4) scale(0.9)">${piece(o, 'me', SPARK_BIG)}</g>` +
      `<g transform="translate(2,10)">${piece(o, 'partner', SPARK_SMALL)}</g></g>`,
  );
}

// ---------------------------------------------------------------------------
// Estado vacío: la mascota tranquila.
// ---------------------------------------------------------------------------

export function emptyShapeSvg(o: WidgetShapeOptions): string {
  return mascotSvg({ ...o, mood: 'calm' });
}
