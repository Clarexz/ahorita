import {
  GAP_MAX,
  GAP_MIN,
  MASCOT_MOODS,
  REACTION_MS,
  REF_HEIGHT,
  REF_WIDTH,
  SAMPLE_MS,
  bodyOrigin,
  bodyTrack,
  faceForMood,
  halfFace,
  mascotGap,
  mascotMood,
  partTrack,
  particleShape,
  particleTrack,
  questionMarks,
  reactionMs,
  sampleMotion,
  type Side,
} from '../mascot';
import { MOOD_OPTIONS } from '../mood';

describe('caras', () => {
  it('cada mood tiene su propia cara', () => {
    expect(MASCOT_MOODS.map((m) => m.emoji)).toEqual(MOOD_OPTIONS.map((o) => o.emoji));
    const faces = MASCOT_MOODS.map((m) => m.face);
    expect(faces).not.toContain('calm');
    expect(new Set(faces).size).toBe(16);
  });

  it('sin mood o con un emoji desconocido, la tranquila', () => {
    expect(faceForMood(null)).toBe('calm');
    expect(faceForMood('🦖')).toBe('calm');
    expect(faceForMood('😴')).toBe('sleepy');
  });

  it('todas tienen ojo y boca, en reposo y actuando', () => {
    for (const { face } of [...MASCOT_MOODS, { face: 'calm' as const }]) {
      for (const acting of [false, true]) {
        const f = halfFace(face, acting);
        expect(f.eyeLine ?? f.eyeFill).toBeTruthy();
        expect(f.mouthLine ?? f.mouthFill).toBeTruthy();
      }
    }
  });

  it('al actuar cambia la cara y quita lo que sobra', () => {
    expect(halfFace('smitten').eyeFill).toBeTruthy();
    expect(halfFace('smitten', true).eyeFill).toBeUndefined();
    expect(halfFace('sleepy', true).floatRight).toBeUndefined();
  });
});

describe('mascotGap', () => {
  it('juntos 7, esperando 9 más medio por día, tope de 37', () => {
    expect(mascotGap({ together: true, daysUntil: null })).toBe(7);
    expect(mascotGap({ together: false, daysUntil: 0 })).toBe(9);
    expect(mascotGap({ together: false, daysUntil: 12 })).toBe(15);
    expect(mascotGap({ together: false, daysUntil: 56 })).toBe(37);
    expect(mascotGap({ together: false, daysUntil: 400 })).toBe(GAP_MAX);
    expect(mascotGap({ together: false, daysUntil: null })).toBe(GAP_MAX);
  });
});

describe('movimiento', () => {
  it('toma una muestra cada SAMPLE_MS y termina en reposo', () => {
    for (const { face } of MASCOT_MOODS) {
      const total = reactionMs(face);
      expect(total).toBeGreaterThanOrEqual(REACTION_MS);
      for (const side of ['left', 'right'] as const) {
        const t = bodyTrack(face, side, 100);
        const n = Math.ceil(total / SAMPLE_MS) + 1;
        for (const values of Object.values(t)) {
          expect(values).toHaveLength(n);
          expect(values.every(Number.isFinite)).toBe(true);
        }
        expect(t.x.at(-1)).toBeCloseTo(0);
        expect(t.y.at(-1)).toBeCloseTo(0);
        expect(t.sx.at(-1)).toBeCloseTo(1);
        expect(t.r.at(-1)).toBeCloseTo(0);
      }
    }
  });

  it('pasa por sus cuadros clave', () => {
    const t = sampleMotion(
      { ms: 1000, ease: 'inOut', frames: [{ at: 0.5, y: -10 }], delay: 200 },
      1400,
    );
    expect(t.y[0]).toBe(0);
    expect(t.y[(200 + 500) / SAMPLE_MS]).toBeCloseTo(-10);
    expect(t.y.at(-1)).toBe(0);
  });

  it('la rendija nunca se cierra: ningún gesto empuja más de lo que hay', () => {
    const scale = 187 / REF_HEIGHT;
    for (const gap of [7, 9, 15, 37]) {
      const room = (gap - GAP_MIN) / scale;
      for (const { face } of MASCOT_MOODS) {
        for (const side of ['left', 'right'] as Side[]) {
          const t = bodyTrack(face, side, room);
          const [ox, oy] = bodyOrigin(face, side);
          const edge = (side === 'left' ? 1 - ox : -ox) * REF_WIDTH;
          const inward = side === 'left' ? 1 : -1;
          t.x.forEach((x, i) => {
            const rad = (t.r[i]! * Math.PI) / 180;
            for (const y of [0.02, 0.98]) {
              const py = (y - oy) * REF_HEIGHT * t.sy[i]!;
              const moved = x + edge * t.sx[i]! * Math.cos(rad) - py * Math.sin(rad) - edge;
              expect(moved * inward).toBeLessThanOrEqual(room + 0.001);
            }
          });
        }
      }
    }
  });

  it('las partes de la derecha van en espejo', () => {
    const arm = mascotMood('cuddly').arm!;
    const left = partTrack(arm, 'left', REACTION_MS);
    const right = partTrack(arm, 'right', REACTION_MS);
    expect(Math.min(...left.r)).toBeLessThan(-40);
    expect(right.r).toEqual(left.r.map((v) => -v));
  });

  it('lo que sale espera invisible su turno y se va antes de terminar', () => {
    for (const { face } of MASCOT_MOODS) {
      const total = reactionMs(face);
      for (const p of mascotMood(face).particles) {
        const shape = particleShape(p.shape);
        expect((shape.fills?.length ?? 0) > 0 || !!shape.line).toBe(true);
        const t = particleTrack(p, total);
        // `pop` arranca en tamaño 0; lo demás, transparente.
        expect(t.o[0]! * t.sx[0]!).toBeCloseTo(0);
        expect(t.o.at(-1)).toBeCloseTo(0);
      }
    }
  });
});

describe('la pregunta y la noche', () => {
  it('palomita para quien ya contestó y corazones cuando están los dos', () => {
    expect(questionMarks({ me: false, partner: false })).toEqual({});
    expect(questionMarks({ me: false, partner: true })).toEqual({ partner: 'check' });
    expect(questionMarks({ me: true, partner: false })).toEqual({ me: 'check' });
    expect(questionMarks({ me: true, partner: true })).toEqual({ me: 'heart', partner: 'heart' });
  });

  it('la dormida no es un mood, pero se dibuja completa', () => {
    expect(MASCOT_MOODS.map((m) => m.face)).not.toContain('asleep');
    const face = halfFace('asleep');
    expect(face.eyeLine && face.mouthLine && face.floatLeft && face.floatRight).toBeTruthy();
  });
});
