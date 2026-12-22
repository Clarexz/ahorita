import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme';

import { MascotFace } from './MascotFace';
import { bezierOf } from './motion';
import { fruitHex, type FruitLike } from './Symbol';

/** Cerrar y abrir: sin rebote. */
const SLIDE = { duration: 500, bezier: [0.7, 0, 0.2, 1] as const };
/** Ya cerró (con un respiro para que no se asome nada): el contenido se muestra. */
export const CURTAIN_COVERED_MS = 540;
export const CURTAIN_OPEN_MS = 750;
export const CURTAIN_DONE_MS = 1250;

const MIN_HEIGHT = 264;
/** La carita se centra dentro de esta franja de arriba, para que se vea con respuestas largas. */
const FACE_AREA = 260;
const FACE_HEIGHT = 228;
const SLIT = 8;

type Props = {
  /** Corre la cortina. Al terminar avisa con `onDone` y quien la usa lo regresa a `false`. */
  active: boolean;
  /** Fruta del panel izquierdo (tú) y del derecho (tu pareja). */
  left: FruitLike;
  right: FruitLike;
  /** La cortina está cerrada: ya se puede mostrar lo que va con las respuestas. */
  onCovered?: () => void;
  onDone?: () => void;
  children: ReactNode;
};

/**
 * La cortina de respuestas (DISENO §5): dos paneles de sus frutas, con media cara feliz cada uno,
 * se cierran **solo sobre las dos tarjetas** y se abren dejando ver las respuestas. Mientras no
 * cierra, el contenido está oculto (también para el lector de pantalla). Con "reducir movimiento"
 * no hay cortina.
 */
export function AnswerCurtain({ active, left, right, onCovered, onDone, children }: Props) {
  const { colors, spacing, radius } = useTheme();
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [covered, setCovered] = useState(false);
  const [ran, setRan] = useState(false);
  const progress = useSharedValue(0);
  const running = active && !reduced;
  // Se queda la altura mínima después de correr: así no brinca lo de abajo.
  if (running && !ran) setRan(true);
  if (!active && covered) setCovered(false);
  const hidden = running && !covered;

  const callbacks = useRef({ onCovered, onDone });
  useEffect(() => {
    callbacks.current = { onCovered, onDone };
  });

  useEffect(() => {
    if (!active) return;
    if (reduced) {
      haptic.success();
      callbacks.current.onCovered?.();
      callbacks.current.onDone?.();
      return;
    }
    const slide = { duration: SLIDE.duration, easing: bezierOf(SLIDE) };
    progress.value = 0;
    progress.value = withTiming(1, slide);
    const timers = [
      setTimeout(() => {
        setCovered(true);
        callbacks.current.onCovered?.();
      }, CURTAIN_COVERED_MS),
      setTimeout(() => {
        haptic.success();
        progress.value = withTiming(0, slide);
      }, CURTAIN_OPEN_MS),
      setTimeout(() => callbacks.current.onDone?.(), CURTAIN_DONE_MS),
    ];
    return () => timers.forEach(clearTimeout);
  }, [active, reduced, progress]);

  const width = size?.width ?? window.width - spacing.xl * 2;
  const leftWidth = width / 2 + SLIT / 2;
  const rightWidth = width / 2 - SLIT / 2;
  const faceHeight = Math.min(FACE_HEIGHT, (rightWidth * 70) / 46);
  const faceArea = Math.min(FACE_AREA, size?.height ?? MIN_HEIGHT);
  // Worklets: solo números y aritmética (llamar funciones de JS cierra el APK, D144).
  const leftStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -(1 - progress.value) * 1.08 * leftWidth }],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.value) * 1.08 * rightWidth }],
  }));

  return (
    <View
      testID="answer-curtain"
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={{
        minHeight: ran ? MIN_HEIGHT : undefined,
        borderRadius: radius.card,
        overflow: 'hidden',
      }}
    >
      <View
        aria-hidden={hidden}
        accessibilityElementsHidden={hidden}
        importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
        pointerEvents={hidden ? 'none' : 'auto'}
        style={{ flexGrow: 1, gap: spacing.lg, opacity: hidden ? 0 : 1 }}
      >
        {children}
      </View>
      {running ? (
        <View
          testID="answer-curtain-panels"
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        >
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: 0,
                top: 0,
                bottom: 0,
                width: leftWidth,
                backgroundColor: fruitHex(left),
                borderRightWidth: SLIT,
                borderRightColor: colors.bg,
              },
              leftStyle,
            ]}
          >
            <View style={{ height: faceArea, justifyContent: 'center', alignItems: 'flex-end' }}>
              <MascotFace face="happy" side="left" height={faceHeight} />
            </View>
          </Animated.View>
          <Animated.View
            style={[
              {
                position: 'absolute',
                right: 0,
                top: 0,
                bottom: 0,
                width: rightWidth,
                backgroundColor: fruitHex(right),
              },
              rightStyle,
            ]}
          >
            <View style={{ height: faceArea, justifyContent: 'center', alignItems: 'flex-start' }}>
              <MascotFace face="happy" side="right" height={faceHeight} />
            </View>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}
