import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon, type IconName } from './Icon';

const SIZE = 24;
const GESTURE_MS = 460;

/** Valores en cinco momentos (0, ¼, ½, ¾, 1). Todos terminan en reposo: 0 o, en las escalas, 1. */
type Frames = readonly [number, number, number, number, number];
type Layer = {
  /** Trazos del ícono que se mueven juntos (posición en `iconPaths`). */
  shapes: readonly number[];
  x?: Frames;
  y?: Frames;
  rotate?: Frames;
  scale?: Frames;
  scaleY?: Frames;
  opacity?: Frames;
  /** Punto fijo en la retícula de 24; por defecto, el centro. */
  origin?: readonly [number, number];
};

const STOPS = [0, 0.25, 0.5, 0.75, 1];
const ZERO: Frames = [0, 0, 0, 0, 0];
const ONE: Frames = [1, 1, 1, 1, 1];

/** El gesto de cada pestaña al entrar. Un ícono sin gesto se queda quieto. */
export const TAB_GESTURES: Partial<Record<IconName, readonly Layer[]>> = {
  // Se levanta el techo y se abre la puerta.
  home: [
    { shapes: [0], y: [0, -2.2, -2.6, -1, 0] },
    { shapes: [1] },
    { shapes: [2], scaleY: [0.1, 0.2, 0.6, 0.95, 1], origin: [12, 19.5] },
  ],
  // El signo ladea la cabeza.
  question: [{ shapes: [0] }, { shapes: [1, 2], rotate: [0, -20, 14, -5, 0], origin: [12, 11.5] }],
  // El aro da un cuarto de vuelta y el centro parpadea.
  stories: [
    { shapes: [0], rotate: [-90, -60, -28, -8, 0] },
    { shapes: [1], scale: [1, 0.7, 0.75, 0.93, 1] },
  ],
  // Sale el sol detrás de las montañas.
  memories: [
    { shapes: [0, 2] },
    { shapes: [1], y: [5, 3.6, 1.6, 0.4, 0], opacity: [0, 0.4, 0.8, 1, 1] },
  ],
  // Los tres puntos hacen la ola.
  more: [
    { shapes: [0], y: [0, -3.4, -1, 0, 0] },
    { shapes: [1], y: [0, -1, -3.4, -1, 0] },
    { shapes: [2], y: [0, 0, -1, -3.4, 0] },
  ],
};

function MovingShapes({
  name,
  layer,
  color,
  t,
}: {
  name: IconName;
  layer: Layer;
  color: string;
  t: SharedValue<number>;
}) {
  const x = layer.x ?? ZERO;
  const y = layer.y ?? ZERO;
  const rotate = layer.rotate ?? ZERO;
  const scale = layer.scale ?? ONE;
  const scaleY = layer.scaleY ?? ONE;
  const opacity = layer.opacity ?? ONE;
  const [ox, oy] = layer.origin ?? [SIZE / 2, SIZE / 2];
  // Worklet: solo `interpolate` sobre los arreglos de arriba (D144).
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, STOPS, opacity),
    transform: [
      { translateX: interpolate(t.value, STOPS, x) },
      { translateY: interpolate(t.value, STOPS, y) },
      { rotate: `${interpolate(t.value, STOPS, rotate)}deg` },
      { scale: interpolate(t.value, STOPS, scale) },
      { scaleY: interpolate(t.value, STOPS, scaleY) },
    ],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [ox, oy, 0] }, style]}>
      <Icon name={name} size={SIZE} color={color} shapes={layer.shapes} />
    </Animated.View>
  );
}

/**
 * Ícono de pestaña: hace su gesto una vez al activarse (DISENO §5). Cada parte que se mueve es su
 * propia capa; las quietas se dibujan sin animación.
 */
export function TabIcon({
  name,
  color,
  active,
}: {
  name: IconName;
  color: string;
  active: boolean;
}) {
  const reduced = useReducedMotion();
  const t = useSharedValue(1);
  const was = useRef(active);
  useEffect(() => {
    const entered = active && !was.current;
    was.current = active;
    if (!entered || reduced) return;
    t.value = 0;
    t.value = withTiming(1, { duration: GESTURE_MS, easing: Easing.out(Easing.quad) });
  }, [active, reduced, t]);

  const layers = TAB_GESTURES[name];
  if (!layers) return <Icon name={name} size={SIZE} color={color} />;
  return (
    <View style={{ width: SIZE, height: SIZE }}>
      {layers.map((layer, i) =>
        Object.keys(layer).length === 1 ? (
          <View key={i} style={StyleSheet.absoluteFill}>
            <Icon name={name} size={SIZE} color={color} shapes={layer.shapes} />
          </View>
        ) : (
          <MovingShapes key={i} name={name} layer={layer} color={color} t={t} />
        ),
      )}
    </View>
  );
}
