/** De dónde salió la foto que se está abriendo (D178): la tarjeta lo deja y el detalle lo toma. */
import type { HostInstance } from 'react-native';

import type { Rect } from '@/lib/photoExpand';

export type PhotoOrigin = { memoryId: string; rect: Rect; url: string };

let origin: PhotoOrigin | null = null;

/** Marco de una vista en la ventana; null si no se puede medir o no tiene tamaño. */
export function rectOf(view: HostInstance | null): Rect | null {
  const box = view?.getBoundingClientRect?.();
  if (!box || !(box.width > 0) || !(box.height > 0)) return null;
  return { x: box.x, y: box.y, width: box.width, height: box.height };
}

export function rememberOrigin(memoryId: string, view: HostInstance | null, url?: string): void {
  const rect = rectOf(view);
  origin = rect && url ? { memoryId, rect, url } : null;
}

/** Solo lee: React puede repetir el primer render, y la segunda vez tiene que estar todavía. */
export function originOf(memoryId: string): PhotoOrigin | null {
  return origin?.memoryId === memoryId ? origin : null;
}

/** Al montarse el detalle: abrir la misma memoria desde otro lado no parte de una tarjeta vieja. */
export function forgetOrigin(): void {
  origin = null;
}
