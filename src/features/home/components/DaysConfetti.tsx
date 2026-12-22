import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useFruits } from '@/features/couple';
import { FRUITS } from '@/lib/fruits';

/** Lento: acompaña al número, no compite con él. */
const FALL_MS = 5200;
/** Desde arriba del número hasta abajo de "días juntos". */
const FROM = -20;
const TO = 74;

type Paint = 'me' | 'partner';
type Piece = { x: number; phase: number; size: number; round: boolean; paint: Paint };

/** Repartidos a lo ancho; el turno de cada uno salta para que no caigan en fila. */
const PIECES: readonly Piece[] = Array.from({ length: 14 }, (_, i) => ({
  x: 2 + i * 6.8,
  phase: (i * 0.382) % 1,
  size: 4 + (i % 3),
  round: i % 2 === 0,
  paint: i % 4 < 2 ? 'me' : 'partner',
}));

function Falling({
  piece,
  color,
  clock,
}: {
  piece: Piece;
  color: string;
  clock: SharedValue<number>;
}) {
  const { phase, round, size, x } = piece;
  // Worklet: solo cuentas en línea (D144). Aparece y se va con un fundido, sin recorte.
  const style = useAnimatedStyle(() => {
    const p = (clock.value + phase) % 1;
    return {
      opacity: Math.min(1, p * 5, (1 - p) * 5) * 0.6,
      transform: [
        { translateY: FROM + p * (TO - FROM) },
        { translateX: Math.sin((p + phase) * 6.283) * 5 },
        { rotate: `${p * 360 + phase * 180}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: `${x}%`,
          top: 0,
          width: size,
          height: round ? size : size * 1.5,
          borderRadius: round ? size : 1.5,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

/**
 * Confeti chico que cae detrás de los días juntos en un día especial (D170). Se detiene si Inicio no
 * está a la vista; con "reducir movimiento" se queda quieto, repartido.
 */
export function DaysConfetti({ active }: { active: boolean }) {
  const { me, partner } = useFruits();
  const reduced = useReducedMotion();
  const clock = useSharedValue(0);
  const paint = {
    me: me.hex,
    partner: (partner ?? FRUITS[me.suggested]).hex,
  };

  useEffect(() => {
    if (!active || reduced) return;
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration: FALL_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [active, reduced, clock]);

  return (
    <View
      testID="days-confetti"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}
    >
      {PIECES.map((piece, i) => (
        <Falling key={i} piece={piece} color={paint[piece.paint]} clock={clock} />
      ))}
    </View>
  );
}
