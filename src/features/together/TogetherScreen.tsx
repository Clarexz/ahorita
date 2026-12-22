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
import { FRUITS } from '@/lib/fruits';
import { haptic } from '@/lib/haptics';
import { inkOver } from '@/lib/shareCardStyle';
import { ThemeProvider, useTheme } from '@/theme';

import { Confetti } from './Confetti';
import { COUNT_MS, countAt, ENTER_MS, ENTER_OFFSET, festivalLayout, PANEL_GAP } from './festival';
import { PillButton } from './PillButton';
import { useTogether } from './useTogether';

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
  days,
  onShare,
  onBack,
}: {
  days: number;
  onShare: () => void;
  onBack: () => void;
}) {
  const { colors, type, motion } = useTheme();
  const { me, partner } = useFruits();
  const theirs = partner ?? FRUITS[me.suggested];
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const count = useCountUp(days, reduced);
  const finalText = formatNumber(days);
  const layout = festivalLayout(finalText, width, height, insets);
  const ink = inkOver(me.hex, theirs.hex);
  const unit = days === 1 ? 'día' : 'días';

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
      <MascotFace face="happy" side={side} height={layout.faceHeight} />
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
      {reduced ? null : <Confetti />}
      <View style={{ position: 'absolute', left: 20, right: 20, bottom: layout.bottom }}>
        <View accessible accessibilityLabel={`${finalText} ${unit} juntos`}>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[
              big,
              {
                textAlign: 'center',
                fontSize: layout.numberSize,
                lineHeight: Math.round(layout.numberSize * 0.95),
                letterSpacing: -layout.numberSize * 0.05,
              },
            ]}
          >
            {formatNumber(count)}
          </Text>
          <View style={{ flexDirection: 'row', gap: 32, marginTop: 4, marginBottom: 36 }}>
            <Text allowFontScaling={false} style={[word, { textAlign: 'right' }]}>
              {unit}
            </Text>
            <Text allowFontScaling={false} style={word}>
              juntos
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

/** Festejo de días juntos a pantalla completa. Se ve igual en claro y en oscuro. */
export function TogetherScreen() {
  const { summary, isLoading, leave, router } = useTogether();
  const counting = summary.state === 'counting';

  useEffect(() => {
    if (!isLoading && !counting) leave();
  }, [isLoading, counting, leave]);

  return (
    <ThemeProvider scheme="light">
      {summary.state === 'counting' ? (
        <Festival
          days={summary.days}
          onShare={() => router.push('/together/share')}
          onBack={leave}
        />
      ) : null}
    </ThemeProvider>
  );
}
