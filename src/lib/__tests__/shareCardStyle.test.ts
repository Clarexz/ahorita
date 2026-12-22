import { contrastRatio, FRUIT_KEYS, FRUITS } from '../fruits';
import { inkOver, shareCardColors } from '../shareCardStyle';
import { darkColors, lightColors } from '@/theme/tokens';

describe('shareCardColors', () => {
  it('claro y oscuro: fondo del tema, frutas de cada quien y sin borde', () => {
    expect(shareCardColors({ kind: 'light' }, 'sandia', 'mango')).toEqual({
      background: lightColors.bg,
      ink: lightColors.ink,
      muted: lightColors.inkMuted,
      mine: FRUITS.sandia.hex,
      theirs: FRUITS.mango.hex,
      border: null,
      solidWordmark: false,
    });
    const dark = shareCardColors({ kind: 'dark' }, 'sandia', 'mango');
    expect([dark.background, dark.ink]).toEqual([darkColors.bg, darkColors.ink]);
  });

  it('mitades: tú primero, y borde en la tinta', () => {
    const c = shareCardColors({ kind: 'halves', cut: 'diagonal' }, 'sandia', 'mango');
    expect(c.background).toEqual({
      cut: 'diagonal',
      first: FRUITS.sandia.hex,
      second: FRUITS.mango.hex,
    });
    expect(c.ink).toBe(lightColors.ink);
    expect(c.border).toBe(c.ink);
    expect(c.solidWordmark).toBe(true);
  });

  it('mitades: la tinta es la que mejor se lee en la fruta más difícil', () => {
    for (const a of FRUIT_KEYS) {
      for (const b of FRUIT_KEYS) {
        const bgs = [FRUITS[a].hex, FRUITS[b].hex];
        const ink = inkOver(...bgs);
        const other = ink === lightColors.ink ? lightColors.bg : lightColors.ink;
        const worst = (t: string) => Math.min(...bgs.map((bg) => contrastRatio(bg, t)));
        expect(worst(ink)).toBeGreaterThanOrEqual(worst(other));
      }
    }
    expect(inkOver(FRUITS.capulin.hex, FRUITS.zarzamora.hex)).toBe(lightColors.bg);
  });

  it('color: símbolo y puntos en la tinta', () => {
    const c = shareCardColors({ kind: 'color', fruit: 'capulin' }, 'sandia', 'mango');
    expect(c.background).toBe(FRUITS.capulin.hex);
    expect([c.ink, c.mine, c.theirs]).toEqual([lightColors.bg, lightColors.bg, lightColors.bg]);
    expect(c.border).toBeNull();
  });
});
