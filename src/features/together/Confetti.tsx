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

import { useTheme } from '@/theme';

import { CONFETTI, CONFETTI_FROM, CONFETTI_MS, CONFETTI_TO, type ConfettiPiece } from './festival';

function Piece({ piece, clock }: { piece: ConfettiPiece; clock: SharedValue<number> }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const offset = piece.phase;
  const style = useAnimatedStyle(() => {
    const p = (clock.value + offset) % 1;
    return {
      transform: [
        { translateY: CONFETTI_FROM + p * (CONFETTI_TO - CONFETTI_FROM) },
        { rotate: `${p * 400}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: (piece.x * width) / 412,
          top: piece.y,
          width: piece.size,
          height: piece.size,
          borderRadius: piece.round ? piece.size : 3,
          backgroundColor: piece.light ? colors.bg : colors.ink,
        },
        style,
      ]}
    />
  );
}

/** Confeti que cae sin parar mientras la pantalla está al frente. */
export function Confetti() {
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
        <Piece key={i} piece={piece} clock={clock} />
      ))}
    </View>
  );
}
