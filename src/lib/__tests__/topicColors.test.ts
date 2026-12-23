import categoriesFile from '../../../content/categories.json';
import packsFile from '../../../content/packs.json';
import { FRUITS, contrastRatio } from '../fruits';
import { GAME_IDS } from '../games';
import { TOPIC_HUES, oklchToHex, topicHue, topicPalette } from '../topicColors';

const { categories } = categoriesFile;
const { packs } = packsFile;
const KEYS = Object.keys(TOPIC_HUES);
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const distance = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));

describe('topicColors', () => {
  it('convierte OKLCH a hex', () => {
    expect(oklchToHex(1, 0, 0)).toBe('#FFFFFF');
    expect(oklchToHex(0, 0, 0)).toBe('#000000');
    // Rojo puro de sRGB.
    expect(distance(oklchToHex(0.62796, 0.25768, 29.234), '#FF0000')).toBeLessThan(3);
  });

  it('todas las categorías, temas y juegos tienen tono', () => {
    const slugs = [...categories, ...packs].map((c) => c.slug);
    expect([...slugs, ...GAME_IDS, 'drawing'].filter((k) => !KEYS.includes(k))).toEqual([]);
  });

  it('ninguna categoría repite tono, ni un juego el de otro', () => {
    const cats = categories.map((c) => topicHue(c.slug));
    const games = [...GAME_IDS, 'drawing'].map(topicHue);
    expect(new Set(cats).size).toBe(cats.length);
    expect(new Set(games).size).toBe(games.length);
  });

  it('una llave desconocida siempre da el mismo tono válido', () => {
    expect(topicHue('nueva')).toBe(topicHue('nueva'));
    expect(topicHue('toString')).toBeGreaterThanOrEqual(0);
    expect(topicHue('toString')).toBeLessThan(360);
  });

  it.each([
    [false, '#1B1B1F'],
    [true, '#FFFDF8'],
  ])('el texto se lee encima (oscuro: %s)', (isDark, ink) => {
    for (const key of KEYS) {
      const p = topicPalette(key, isDark);
      expect(contrastRatio(p.bg, ink)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(p.bg, p.muted)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // Capulín y Zarzamora son casi tan oscuras como los fondos de noche: ahí solo las distingue la forma.
  it('ningún fondo se confunde con una fruta', () => {
    for (const key of KEYS) {
      for (const isDark of [false, true]) {
        for (const fruit of Object.values(FRUITS)) {
          if (isDark && ['capulin', 'zarzamora'].includes(fruit.key)) continue;
          expect(distance(topicPalette(key, isDark).bg, fruit.hex)).toBeGreaterThan(30);
        }
      }
    }
  });
});
