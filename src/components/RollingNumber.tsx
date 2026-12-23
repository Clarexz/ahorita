import { useEffect, useState, type ComponentProps } from 'react';
import { StyleSheet, View, type TextStyle } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { rollPlan, type RollCell, type RollPlan } from '@/lib/rolling';
import { useTheme, type TypeVariant } from '@/theme';

import { bezierOf } from './motion';
import { Text } from './Text';

const ROLL_MS = 700;
/** Cada cifra arranca un poco después que la de su derecha. */
const STAGGER = 0.12;

type Props = Omit<ComponentProps<typeof Text>, 'children' | 'variant'> & {
  /** El texto completo ("12 días"): solo ruedan las cifras que cambian. */
  value: string;
  variant: TypeVariant;
};

type TextProps = Omit<Props, 'value'>;

function Cell({
  cell,
  delay,
  dir,
  height,
  t,
  text,
}: {
  cell: RollCell;
  delay: number;
  dir: 1 | -1;
  height: number;
  t: SharedValue<number>;
  text: TextProps;
}) {
  const { type } = useTheme();
  const span = 1 - delay;
  // Worklet: solo cuentas en línea (D144).
  const style = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, (t.value - delay) / span));
    return { transform: [{ translateY: (1 - p) * height * dir }] };
  });
  if (cell.from === null) return <Text {...text}>{cell.char}</Text>;
  // El tracking negativo va por fuera: dentro, el recorte se comería la orilla de la cifra.
  const { letterSpacing: tracking = 0 }: TextStyle = {
    ...type[text.variant],
    ...StyleSheet.flatten(text.style),
  };
  const glyph = { ...text, style: [text.style, { letterSpacing: 0 }] };
  return (
    <View style={{ height, overflow: 'hidden', marginRight: tracking }}>
      <Animated.View style={style}>
        <Text {...glyph}>{cell.char}</Text>
        <Text {...glyph} style={[glyph.style, { position: 'absolute', top: -height * dir }]}>
          {cell.from}
        </Text>
      </Animated.View>
    </View>
  );
}

/** Un espacio en la orilla de un texto se pierde; uno duro no. */
const hardSpaces = (s: string) => s.replace(/^ | $/g, '\u00A0');

function RollingRow({
  plan,
  height,
  text,
  onDone,
}: {
  plan: RollPlan;
  height: number;
  text: TextProps;
  onDone: () => void;
}) {
  const { motion } = useTheme();
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: ROLL_MS, easing: bezierOf(motion.base) }, (done) => {
      if (done) runOnJS(onDone)();
    });
  }, [t, motion, onDone]);
  return (
    <View
      testID="rolling"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: 'row' }}
    >
      {plan.prefix ? <Text {...text}>{hardSpaces(plan.prefix)}</Text> : null}
      {plan.cells.map((cell, i) => (
        <Cell
          key={plan.cells.length - i}
          cell={cell}
          delay={Math.min(0.4, (plan.cells.length - 1 - i) * STAGGER)}
          dir={plan.dir}
          height={height}
          t={t}
          text={text}
        />
      ))}
      {plan.suffix ? (
        // El aire de la derecha compensa el tracking negativo, que recorta la última letra.
        <Text {...text} style={[text.style, { paddingRight: 4 }]}>
          {hardSpaces(plan.suffix)}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * Un número que rueda cuando cambia (DISENO §5): las cifras nuevas entran desde abajo si sube y desde
 * arriba si baja. Al terminar vuelve a ser un solo texto. Con "reducir movimiento" cambia sin rodar.
 */
export function RollingNumber({ value, ...text }: Props) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const [height, setHeight] = useState(0);
  const [roll, setRoll] = useState<{ n: number; plan: RollPlan } | null>(null);

  if (value !== shown) {
    setShown(value);
    // Sin medir todavía no hay qué recortar.
    const plan = reduced || height === 0 ? null : rollPlan(shown, value);
    setRoll(plan ? { n: (roll?.n ?? 0) + 1, plan } : null);
  }
  const [finish] = useState(() => () => setRoll(null));

  if (roll) {
    return <RollingRow key={roll.n} plan={roll.plan} height={height} text={text} onDone={finish} />;
  }
  return (
    <Text
      {...text}
      onLayout={(e) => {
        setHeight(e.nativeEvent.layout.height);
      }}
    >
      {value}
    </Text>
  );
}
