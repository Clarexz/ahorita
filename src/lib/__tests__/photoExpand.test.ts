import {
  clampPan,
  containRect,
  dismisses,
  naturalAspect,
  swipeTarget,
  zoomAround,
} from '../photoExpand';

describe('fotos que se expanden', () => {
  it('la foto cabe completa y centrada', () => {
    expect(containRect(0.75, 400, 800)).toEqual({
      x: 0,
      y: 400 - 800 / 3,
      width: 400,
      height: 1600 / 3,
    });
    expect(containRect(0.25, 400, 800)).toEqual({ x: 100, y: 0, width: 200, height: 800 });
    expect(naturalAspect({ width: null, height: 300 })).toBe(1);
  });

  it('con zoom no se despega de la orilla; sin zoom no se mueve', () => {
    const photo = containRect(0.5, 400, 800);
    expect(clampPan({ x: 90, y: -90 }, 1, photo, 400, 800)).toEqual({ x: 0, y: 0 });
    expect(clampPan({ x: 999, y: -999 }, 2, photo, 400, 800)).toEqual({ x: 200, y: -400 });
    // Una foto apaisada con poco zoom sigue centrada a lo alto.
    expect(clampPan({ x: 0, y: 50 }, 2, containRect(2, 400, 800), 400, 800).y).toBe(0);
  });

  it('lo que está bajo los dedos se queda bajo los dedos', () => {
    const at = { x: 100, y: -50 };
    const offset = zoomAround({ x: 0, y: 0 }, at, at, 2.5);
    // El punto de la foto que estaba en `at` se dibuja en offset + punto × zoom.
    expect(offset.x + at.x * 2.5).toBe(at.x);
    expect(offset.y + at.y * 2.5).toBe(at.y);
  });

  it('desliza a la de al lado sin pasarse de las orillas', () => {
    expect(swipeTarget(1, 3, -150, 0, 400)).toBe(2);
    expect(swipeTarget(1, 3, 150, 0, 400)).toBe(0);
    expect(swipeTarget(1, 3, -40, 0, 400)).toBe(1);
    expect(swipeTarget(1, 3, -40, -900, 400)).toBe(2);
    // Un regreso rápido al final cancela.
    expect(swipeTarget(1, 3, -40, 900, 400)).toBe(1);
    expect(swipeTarget(2, 3, -300, 0, 400)).toBe(2);
    expect(swipeTarget(0, 3, 300, 0, 400)).toBe(0);
  });

  it('cierra al deslizar bastante o rápido', () => {
    expect(dismisses(120, 0)).toBe(true);
    expect(dismisses(-120, 0)).toBe(true);
    expect(dismisses(50, 1200)).toBe(true);
    expect(dismisses(50, 100)).toBe(false);
    expect(dismisses(5, 2000)).toBe(false);
  });
});
