import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { BackHandler, useWindowDimensions, type HostInstance } from 'react-native';
import {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { bezierOf } from '@/components/motion';
import type { Rect } from '@/lib/photoExpand';
import { useTheme } from '@/theme';

import { forgetOrigin, originOf, rectOf } from './photoOrigin';

const OPEN_MS = 320;
const CLOSE_MS = 240;
/** Si el carrusel no aparece en este tiempo, la memoria se muestra sin animación. */
const GIVE_UP_MS = 600;

type Phase = 'waiting' | 'opening' | 'open' | 'closing';

/**
 * La portada crece desde su tarjeta del diario hasta el carrusel y, al salir, regresa a su lugar.
 * Sin tarjeta de origen (mapa, avisos) o con "reducir movimiento", la memoria solo aparece.
 */
export function usePhotoOpening({
  id,
  /** Ancho/alto del marco de la portada en el carrusel. */
  frameAspect,
  carousel,
  back,
}: {
  id: string;
  frameAspect: number;
  carousel: RefObject<HostInstance | null>;
  back: () => void;
}) {
  const { page, motion } = useTheme();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const [origin] = useState(() => (reduced ? null : originOf(id)));
  useEffect(forgetOrigin, []);
  const [phase, setPhase] = useState<Phase>(origin ? 'waiting' : 'open');
  const frameWidth = width - page.gutter * 2;
  // Mientras se mide, un marco del mismo tamaño que el real: la imagen no cambia de medidas.
  const [target, setTarget] = useState<Rect>({
    x: page.gutter,
    y: 0,
    width: frameWidth,
    height: frameWidth / frameAspect,
  });
  const progress = useSharedValue(origin ? 0 : 1);

  /** Marco de la portada: centrada a lo alto en el carrusel. */
  const measure = useCallback((): Rect | null => {
    const box = rectOf(carousel.current);
    if (!box) return null;
    const height = box.width / frameAspect;
    return { x: box.x, y: box.y + (box.height - height) / 2, width: box.width, height };
  }, [carousel, frameAspect]);

  const opened = useCallback(() => setPhase('open'), []);
  /** Va en el `onLayout` del carrusel: ya se sabe a dónde llega la foto. */
  const onCarouselLayout = useCallback(() => {
    if (phase !== 'waiting') return;
    const box = measure();
    if (!box) return;
    setTarget(box);
    setPhase('opening');
    progress.set(
      withTiming(1, { duration: OPEN_MS, easing: bezierOf(motion.base) }, (done) => {
        if (done) runOnJS(opened)();
      }),
    );
  }, [phase, measure, progress, motion, opened]);

  useEffect(() => {
    if (phase !== 'waiting') return;
    const timer = setTimeout(() => {
      progress.set(withTiming(1, { duration: motion.reduced }));
      setPhase('open');
    }, GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [phase, progress, motion]);

  const leaving = useRef(false);
  /** Salir: si la portada está a la vista, regresa a su tarjeta y luego se cierra la pantalla. */
  const leave = useCallback(
    (showingCover: boolean) => {
      if (leaving.current) return;
      const box = origin && showingCover && phase === 'open' ? measure() : null;
      if (!box || box.y + box.height < 0) {
        back();
        return;
      }
      leaving.current = true;
      setTarget(box);
      setPhase('closing');
      progress.set(
        withTiming(0, { duration: CLOSE_MS, easing: bezierOf(motion.base) }, (done) => {
          if (done) runOnJS(back)();
        }),
      );
    },
    [origin, phase, measure, back, progress, motion],
  );

  const contentStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  return {
    origin,
    target,
    progress,
    contentStyle,
    /** La foto que crece tapa al carrusel mientras se mueve. */
    moving: phase !== 'open',
    onCarouselLayout,
    leave,
  };
}

/** El botón "atrás" de Android hace lo mismo que la flecha de la pantalla. */
export function useHardwareBack(onBack: () => void): void {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        latest.current();
        return true;
      });
      return () => sub.remove();
    }, []),
  );
}
