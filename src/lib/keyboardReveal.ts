/**
 * Cuánto hay que desplazar un scroll para que un campo quede completo a la vista.
 *
 * `top` y `bottom` son la posición del campo dentro del contenido del scroll; `scrollY` es el
 * desplazamiento actual y `viewport` la altura visible (ya encogida por el teclado). Deja `margin`
 * de aire arriba y abajo. Devuelve el nuevo desplazamiento, o `null` si el campo ya se ve.
 */
export function revealScrollOffset({
  top,
  bottom,
  scrollY,
  viewport,
  margin = 0,
}: {
  top: number;
  bottom: number;
  scrollY: number;
  viewport: number;
  margin?: number;
}): number | null {
  if (viewport <= 0) return null;
  const wantTop = Math.max(0, top - margin);
  const wantBottom = bottom + margin;
  // Si el campo (con su aire) no cabe, manda su parte de arriba: ahí está lo que escribes.
  if (wantBottom - wantTop > viewport) {
    return Math.abs(wantTop - scrollY) < 1 ? null : wantTop;
  }
  if (wantBottom > scrollY + viewport) return wantBottom - viewport;
  if (wantTop < scrollY) return wantTop;
  return null;
}

/**
 * Cuánto subir algo pegado abajo (el composer de comentarios) para que quede justo arriba del
 * teclado. `keyboard` es la altura del teclado medida desde el borde inferior de la pantalla (en
 * edge-to-edge incluye la barra de navegación); `below` es lo que ya hay entre ese algo y el borde
 * (safe area + padding de la pantalla), y `air` el aire que se deja sobre el teclado. Con el
 * teclado cerrado no se sube nada. No mide posiciones en la ventana (D157).
 */
export function keyboardLift(keyboard: number, below: number, air = 0): number {
  'worklet';
  if (keyboard <= 0) return 0;
  return Math.max(0, keyboard - below + air);
}
