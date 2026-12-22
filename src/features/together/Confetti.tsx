import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { particleShape } from '@/lib/mascot';
import { useTheme } from '@/theme';

import { CONFETTI, CONFETTI_FROM, CONFETTI_MS, CONFETTI_TO, type ConfettiPiece } from './festival';

const HEART = particleShape('heart').fills?.[0]?.d;
/** Los corazones se dibujan más grandes que los papelitos para que se lean. */
const HEART_SCALE = 1.7;

function Piece({
  piece,
  clock,
  heart,
}: {
  piece: ConfettiPiece;
  clock: SharedValue<number>;
  heart: string | null;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const offset = piece.phase;
  // Un corazón de cabeza no se lee: solo se mece.
  const sways = heart !== null;
  const style = useAnimatedStyle(() => {
    const p = (clock.value + offset) % 1;
    return {
      transform: [
        { translateY: CONFETTI_FROM + p * (CONFETTI_TO - CONFETTI_FROM) },
        { rotate: sways ? `${Math.sin(p * Math.PI * 4) * 22}deg` : `${p * 400}deg` },
      ],
    };
  });
  const color = heart ?? (piece.light ? colors.bg : colors.ink);
  const size = heart ? piece.size * HEART_SCALE : piece.size;
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: (piece.x * width) / 412,
          top: piece.y,
          width: size,
          height: size,
          borderRadius: piece.round ? piece.size : 3,
          backgroundColor: heart ? undefined : color,
        },
        style,
      ]}
    >
      {heart ? (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={HEART} fill={color} />
        </Svg>
      ) : null}
    </Animated.View>
  );
}

/** Confeti (o corazones, del color que se pase) que cae sin parar mientras la pantalla está al frente. */
export function Confetti({ hearts = null }: { hearts?: string | null }) {
  const clock = useSharedValue(0);
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useEffect(() => {
    if (!focused) return;
    clock.value = 0;
    clock.value = withRepeat(withTiming(1, { duration: CONFETTI_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(clock);
  }, [focused, clock]);
  return (
    <View
      testID="confetti"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
    >
      {CONFETTI.map((piece, i) => (
        <Piece key={i} piece={piece} clock={clock} heart={hearts} />
      ))}
    </View>
  );
}
