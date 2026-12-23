import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { FRUITS } from '@/lib/fruits';
import {
  PET_BODY,
  PET_CHEEKS,
  PET_CROWN,
  PET_FACES,
  PET_SPARK,
  petLook,
  petStage,
  type PetFace,
  type PetStage,
} from '@/lib/streakPet';
import { useTheme } from '@/theme';
import { shade } from '@/widgets/components/svg';

import { FACE_INK } from './MascotFace';

const CHEEK = '#D4124A';
/** Lienzo con aire para la corona y las chispitas. */
const VIEW = { x: -12, y: -16, size: 128 };
/** El piso: de aquí crece. */
const FLOOR = 98;
/** Lo que tarda en encogerse antes de salir en su etapa nueva. */
const SHRINK_MS = 180;

function Art({ stage, face }: { stage: PetStage; face: PetFace }) {
  const { colors, fruit } = useTheme();
  const look = petLook(stage);
  const partner = (fruit.partner ?? FRUITS[fruit.me.suggested]).hex;
  const own = stage === 0 ? colors.surface2 : fruit.me.hex;
  const paths = PET_FACES[face];
  const ink = stage === 0 ? colors.inkMuted : FACE_INK;
  return (
    <>
      <G
        transform={`translate(${50 - 50 * look.scale},${FLOOR - FLOOR * look.scale}) scale(${look.scale})`}
      >
        {look.halo ? (
          <>
            <Path d={PET_BODY} transform="translate(0,4) rotate(45 50 50)" fill={shade(partner)} />
            <Path d={PET_BODY} transform="rotate(45 50 50)" fill={partner} />
          </>
        ) : null}
        {/* El trazo del mismo color redondea las puntas. */}
        <Path
          d={PET_BODY}
          transform="translate(0,4)"
          fill={shade(own)}
          stroke={shade(own)}
          strokeWidth={6}
          strokeLinejoin="round"
        />
        <Path d={PET_BODY} fill={own} stroke={own} strokeWidth={6} strokeLinejoin="round" />
        {look.crown ? (
          <Path
            d={PET_CROWN}
            fill={colors.ink}
            stroke={colors.ink}
            strokeWidth={3}
            strokeLinejoin="round"
          />
        ) : null}
        {look.blush
          ? PET_CHEEKS.map((d) => <Path key={d} d={d} fill={CHEEK} fillOpacity={0.4} />)
          : null}
        {paths.lines.map((d) => (
          <Path
            key={d}
            d={d}
            fill="none"
            stroke={ink}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        {paths.fills.map((d) => (
          <Path key={d} d={d} fill={ink} />
        ))}
        {paths.glints.map((d) => (
          <Path key={d} d={d} fill="#FFFFFF" />
        ))}
      </G>
      {look.sparks.map((s) => (
        <Path
          key={`${s.x}-${s.y}`}
          d={PET_SPARK}
          transform={`translate(${s.x},${s.y}) scale(${s.size / 24})`}
          fill={s.paint === 'me' ? fruit.me.hex : partner}
        />
      ))}
    </>
  );
}

type Props = {
  /** Días de racha. Si sube estando a la vista, brinca; si cruza de etapa, crece. */
  days: number;
  face: PetFace;
  size?: number;
};

/**
 * La chispa de la racha (DISENO §9.2): crece en 1, 7, 30, 100 y 365 días. Quieta mientras no pasa
 * nada; no se anuncia, el número de al lado ya lo dice.
 */
export function StreakPet({ days, face, size = 64 }: Props) {
  const reduced = useReducedMotion();
  const stage = petStage(days);
  const [last, setLast] = useState(days);
  /** La etapa que se dibuja: la vieja aguanta hasta que se encoge. */
  const [shown, setShown] = useState<PetStage>(stage);
  const [move, setMove] = useState<{ n: number; grows: boolean }>({ n: 0, grows: false });
  const scale = useSharedValue(1);
  const y = useSharedValue(0);

  if (days !== last) {
    setLast(days);
    const grows = stage > shown && !reduced;
    if (days > last) setMove((m) => ({ n: m.n + 1, grows }));
    if (!grows) setShown(stage);
  }

  useEffect(() => {
    if (move.n === 0 || reduced) return;
    if (!move.grows) {
      y.value = withSequence(
        withTiming(-0.14 * size, { duration: 180, easing: Easing.out(Easing.quad) }),
        withSpring(0, { damping: 9, stiffness: 220 }),
      );
      return;
    }
    scale.value = withSequence(
      withTiming(0.55, { duration: SHRINK_MS, easing: Easing.in(Easing.quad) }),
      withDelay(40, withSpring(1, { damping: 7, stiffness: 160 })),
    );
    const timer = setTimeout(() => setShown(stage), SHRINK_MS);
    return () => {
      clearTimeout(timer);
      setShown(stage);
    };
    // Solo cuando hay un movimiento nuevo: `stage` ya cambió junto con él.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <View
      testID={`streak-pet-${shown}`}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size }}
    >
      <Animated.View
        style={[{ width: size, height: size, transformOrigin: [size / 2, size * 0.89, 0] }, style]}
      >
        <Svg width={size} height={size} viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.size} ${VIEW.size}`}>
          <Art stage={shown} face={face} />
        </Svg>
      </Animated.View>
    </View>
  );
}
