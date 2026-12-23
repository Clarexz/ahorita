/** Cuentas de las fotos que se expanden y del visor con zoom (v0.18.4, D178). Medidas en dp. */

export type Rect = { x: number; y: number; width: number; height: number };
export type Point = { x: number; y: number };

export const MAX_ZOOM = 4;
/** Zoom del doble toque. */
export const DOUBLE_TAP_ZOOM = 2.5;

/** Proporción ancho/alto real de la foto; cuadrada si no se sabe. */
export function naturalAspect(photo: { width: number | null; height: number | null }): number {
  return photo.width && photo.height ? photo.width / photo.height : 1;
}

/** La foto completa, centrada en el espacio disponible. */
export function containRect(aspect: number, width: number, height: number): Rect {
  const w = Math.min(width, height * aspect);
  const h = w / aspect;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

/** Hasta dónde se puede mover la foto con zoom sin que se despegue de la orilla. */
export function clampPan(
  offset: Point,
  zoom: number,
  photo: Rect,
  width: number,
  height: number,
): Point {
  const limit = (size: number, room: number) => Math.max(0, (size * zoom - room) / 2);
  const maxX = limit(photo.width, width);
  const maxY = limit(photo.height, height);
  return {
    x: Math.min(maxX, Math.max(-maxX, offset.x)) + 0,
    y: Math.min(maxY, Math.max(-maxY, offset.y)) + 0,
  };
}

/**
 * Nuevo desplazamiento para que lo que estaba bajo los dedos (`from`) quede bajo ellos (`to`) al pasar
 * de un zoom a otro. Los puntos van medidos desde el centro de la pantalla.
 */
export function zoomAround(offset: Point, from: Point, to: Point, ratio: number): Point {
  return {
    x: to.x - (from.x - offset.x) * ratio,
    y: to.y - (from.y - offset.y) * ratio,
  };
}

/** A qué foto ir al soltar: con un cuarto de pantalla o un gesto rápido, a la de al lado. */
export function swipeTarget(
  index: number,
  count: number,
  dx: number,
  velocityX: number,
  width: number,
): number {
  const far = Math.abs(dx) > width / 4;
  const fast = Math.abs(velocityX) > 500 && Math.sign(velocityX) === Math.sign(dx);
  if (!far && !fast) return index;
  return Math.min(count - 1, Math.max(0, index - Math.sign(dx)));
}

/** ¿Cierra al soltar? Deslizar hacia abajo (o arriba) lo suficiente, o rápido. */
export function dismisses(dy: number, velocityY: number): boolean {
  return Math.abs(dy) > 110 || (Math.abs(dy) > 30 && Math.abs(velocityY) > 900);
}
