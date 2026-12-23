import { petFace, petLook, petStage, type PetStage } from '../streakPet';

describe('la chispa de la racha', () => {
  it('cambia de etapa justo en 1, 7, 30, 100 y 365 días', () => {
    const at = [0, 1, 6, 7, 29, 30, 99, 100, 364, 365, 4000];
    expect(at.map(petStage)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it('cada etapa es más grande y trae al menos lo de la anterior', () => {
    for (let s = 2; s <= 5; s++) {
      const now = petLook(s as PetStage);
      const before = petLook((s - 1) as PetStage);
      expect(now.scale).toBeGreaterThan(before.scale);
      expect(now.sparks.length).toBeGreaterThanOrEqual(before.sparks.length);
    }
  });

  it('duerme sin racha, espera la de hoy y se alegra al completarla', () => {
    expect(petFace(0, false)).toBe('asleep');
    expect(petFace(12, false)).toBe('calm');
    expect(petFace(12, true)).toBe('happy');
  });
});
