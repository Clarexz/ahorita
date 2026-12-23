// Color propio de cada categoría, tema y juego (docs/DISENO.md §2.2.1, D174). Funciones puras.
// Una fruta es una persona; un tono de aquí es una cosa: por eso van suaves (OKLCH con claridad e
// intensidad fijas) y solo cambia el tono. Las frutas son vivas y van en círculos y puntos.

/** Tono (grados OKLCH) por llave: slug de categoría o tema, o id de juego. */
export const TOPIC_HUES = {
  // Categorías
  conocernos: 228,
  recuerdos: 75,
  'a-distancia': 255,
  amor: 345,
  futuro: 178,
  divertidas: 48,
  hipoteticas: 305,
  gustos: 98,
  'dia-a-dia': 325,
  valores: 280,
  'por-dentro': 148,
  viajes: 203,
  familia: 122,
  picantes: 22,
  // Temas
  'pack-36-preguntas': 345,
  'pack-antes-de-vernos': 255,
  'pack-aniversario': 75,
  'pack-navidad': 148,
  'pack-vivir-juntos': 305,
  'pack-dinero': 122,
  'pack-hijos': 203,
  'pack-deseo': 22,
  // Juegos
  wyr: 285,
  nhie: 160,
  most_likely: 50,
  agree: 235,
  drawing: 350,
} as const satisfies Record<string, number>;

export type TopicPalette = {
  /** Fondo de la tarjeta o del encabezado. Encima, `ink`. */
  bg: string;
  /** El dibujo grande y la pista de una barra. */
  art: string;
  /** Texto secundario sobre `bg` (en lugar de `inkMuted`). */
  muted: string;
};

/** Una llave que no conocemos (categoría agregada después en el servidor) toma siempre el mismo tono. */
export function topicHue(key: string): number {
  if (Object.hasOwn(TOPIC_HUES, key)) return TOPIC_HUES[key as keyof typeof TOPIC_HUES];
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) % 3600;
  return (hash % 15) * 24;
}

/** OKLCH a `#RRGGBB` (React Native no entiende `oklch()`); lo que no cabe en sRGB se recorta. */
export function oklchToHex(l: number, c: number, hue: number): string {
  const h = (hue * Math.PI) / 180;
  const a = c * Math.cos(h);
  const b = c * Math.sin(h);
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ];
  const hex = linear.map((v) => {
    const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, s)) * 255)
      .toString(16)
      .padStart(2, '0');
  });
  return `#${hex.join('')}`.toUpperCase();
}

const cache = new Map<string, TopicPalette>();

/** Los tres colores de una cosa en claro u oscuro. */
export function topicPalette(key: string, isDark: boolean): TopicPalette {
  const hue = topicHue(key);
  const id = `${hue}-${isDark}`;
  let palette = cache.get(id);
  if (!palette) {
    palette = isDark
      ? {
          bg: oklchToHex(0.35, 0.072, hue),
          art: oklchToHex(0.46, 0.095, hue),
          muted: oklchToHex(0.84, 0.035, hue),
        }
      : {
          bg: oklchToHex(0.905, 0.06, hue),
          art: oklchToHex(0.81, 0.095, hue),
          muted: oklchToHex(0.4, 0.05, hue),
        };
    cache.set(id, palette);
  }
  return palette;
}
