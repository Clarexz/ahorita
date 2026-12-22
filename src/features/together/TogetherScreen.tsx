import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MascotFace, Text } from '@/components';
import { bezierOf } from '@/components/motion';
import { useFruits } from '@/features/couple';
import { formatNumber } from '@/lib/dates';
import type { Festivity } from '@/lib/festivity';
import { FRUITS } from '@/lib/fruits';
import { haptic } from '@/lib/haptics';
import { shareCardParams } from '@/lib/shareCard';
import { inkOver } from '@/lib/shareCardStyle';
import { ThemeProvider, useTheme } from '@/theme';

import { Confetti } from './Confetti';
import {
  COUNT_MS,
  countAt,
  ENTER_MS,
  ENTER_OFFSET,
  festivalLayout,
  LINE_GAP,
  LINE_HEIGHT,
  PANEL_GAP,
} from './festival';
import { PillButton } from './PillButton';
import { useFestivity } from './useFestivity';

/** El número que sube; con "reducir movimiento" es el final desde el principio. */
function useCountUp(total: number, reduced: boolean): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reduced) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      setValue(countAt(total, now - start));
      if (now - start < COUNT_MS) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [total, reduced]);
  return reduced ? total : value;
}

function Festival({
  festivity,
  onShare,
  onBack,
}: {
  festivity: Festivity;
  onShare: () => void;
  onBack: () => void;
}) {
  const { colors, type, motion, radius } = useTheme();
  const { big: subject, left, right, line } = festivity;
  const { me, partner } = useFruits();
  const theirs = partner ?? FRUITS[me.suggested];
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const count = useCountUp(typeof subject === 'number' ? subject : 0, reduced);
  const finalText = typeof subject === 'number' ? formatNumber(subject) : subject;
  const layout = festivalLayout(finalText, width, height, insets, line !== null);
  const ink = inkOver(me.hex, theirs.hex);
  // Al revés del número, para que un corazón que pasa por detrás no lo ensucie.
  const heartColor = ink === colors.ink ? colors.bg : colors.ink;

  useEffect(() => {
    haptic.success();
  }, []);

  const enter = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    enter.value = reduced
      ? 1
      : withTiming(1, { duration: ENTER_MS, easing: bezierOf(motion.base) });
  }, [reduced, enter, motion]);
  const leftStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateX: -ENTER_OFFSET * (1 - enter.value) }],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateX: ENTER_OFFSET * (1 - enter.value) }],
  }));

  const panel = (side: 'left' | 'right') => (
    <Animated.View
      testID={`panel-${side}`}
      style={[
        {
          flex: 1,
          backgroundColor: side === 'left' ? me.hex : theirs.hex,
          paddingTop: layout.faceTop,
          alignItems: side === 'left' ? 'flex-end' : 'flex-start',
        },
        side === 'left' ? leftStyle : rightStyle,
      ]}
    >
      <MascotFace face={festivity.face} side={side} height={layout.faceHeight} />
    </Animated.View>
  );

  const big = {
    fontFamily: type.display.fontFamily,
    color: ink,
    fontVariant: ['tabular-nums' as const],
  };
  const word = [big, { flex: 1, fontSize: 32, lineHeight: 36, letterSpacing: -0.8 }];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, overflow: 'hidden' }}>
      {/* La barra de estado cae sobre fruta: sus íconos siguen la tinta. */}
      <StatusBar style={ink === colors.ink ? 'dark' : 'light'} />
      <View style={{ flex: 1, flexDirection: 'row', gap: PANEL_GAP }}>
        {panel('left')}
        {panel('right')}
      </View>
      {reduced ? null : <Confetti hearts={festivity.confetti === 'hearts' ? heartColor : null} />}
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: layout.bottom }}>
        <View
          accessible
          accessibilityLabel={`${line ? `${line}. ` : ''}${finalText} ${left} ${right}`}
        >
          {line ? (
            // Globito en Tinta: el texto cruza la rendija y así se lee sobre cualquier par de frutas.
            <View
              style={{
                alignSelf: 'center',
                maxWidth: '100%',
                height: LINE_HEIGHT,
                marginBottom: LINE_GAP,
                paddingHorizontal: 18,
                justifyContent: 'center',
                borderRadius: radius.pill,
                backgroundColor: colors.ink,
              }}
            >
              <Text
                variant="ui"
                allowFontScaling={false}
                numberOfLines={1}
                style={{ color: colors.bg }}
              >
                {line}
              </Text>
            </View>
          ) : null}
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              big,
              {
                textAlign: 'center',
                fontSize: layout.numberSize,
                lineHeight: layout.numberLine,
                letterSpacing: -layout.numberSize * 0.05,
              },
            ]}
          >
            {typeof subject === 'number' ? formatNumber(count) : subject}
          </Text>
          <View style={{ flexDirection: 'row', gap: 32, marginTop: 4, marginBottom: 36 }}>
            <Text allowFontScaling={false} style={[word, { textAlign: 'right' }]}>
              {left}
            </Text>
            <Text allowFontScaling={false} style={word}>
              {right}
            </Text>
          </View>
        </View>
        <View style={{ gap: 10 }}>
          <PillButton title="Compartir" tone="ink" onPress={onShare} />
          <PillButton title="Regresar" tone="bone" onPress={onBack} />
        </View>
      </View>
    </View>
  );
}

/** Festejo a pantalla completa (días juntos, día de verse…). Se ve igual en claro y en oscuro. */
export function TogetherScreen() {
  const { festivity, isLoading, leave, router } = useFestivity();
  const missing = !isLoading && festivity === null;

  useEffect(() => {
    if (missing) leave();
  }, [missing, leave]);

  return (
    <ThemeProvider scheme="light">
      {festivity ? (
        <Festival
          festivity={festivity}
          onShare={() =>
            router.push({ pathname: '/share', params: shareCardParams(festivity.share) })
          }
          onBack={leave}
        />
      ) : null}
    </ThemeProvider>
  );
}
