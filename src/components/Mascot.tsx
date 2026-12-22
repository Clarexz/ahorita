import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { FRUITS } from '@/lib/fruits';
import {
  GAP_MIN,
  MARK_BUBBLE,
  MARK_CENTER,
  REF_HEIGHT,
  REF_WIDTH,
  SAMPLE_MS,
  bodyOrigin,
  bodyTrack,
  halfFace,
  mascotMood,
  partTrack,
  particleShape,
  particleTrack,
  reactionMs,
  type MascotFaceKey,
  type MovingPart,
  type Particle,
  type QuestionMark,
  type Side,
  type Track,
} from '@/lib/mascot';
import { useTheme } from '@/theme';

import { Arm, Body, Cheek, Drop, Eye, Mouth, PartyHat, mirrorFor } from './MascotFace';
import { bezierOf } from './motion';
import { fruitHex, type FruitLike } from './Symbol';

// Lienzo de cada capa: la mitad (0 2 46 100) con aire alrededor. En Android un Svg recorta lo que
// se sale de su caja, así que el aire va dentro del lienzo.
const VB = { x: -20, y: -22, w: 86, h: 132 };
const VIEW_BOX = `${VB.x} ${VB.y} ${VB.w} ${VB.h}`;

const BREATH_MS = 3600;
const BLINK_EVERY_MS = 4300;
const BLINK_MS = 140;
/** Desde dónde llegan las mitades al aparecer (la rendija, DISENO §5). */
const ENTER_FROM = 90;
const ENTER_MS = 700;
/** El humo, legible en claro y en oscuro. */
const SMOKE = { light: '#77777F', dark: '#C4C3CB' };

/**
 * Pone un `Track` sobre una vista según el reloj de la reacción (`clock`, en ms). `unit` son los
 * dp de cada unidad del movimiento. Dentro del worklet solo hay arreglos y cuentas (D144).
 */
function useTrackStyle(clock: SharedValue<number>, track: Track | null, unit: number) {
  return useAnimatedStyle(() => {
    // En reposo va la identidad completa: con `[]` la vista se quedaría con el último valor.
    if (!track) {
      return {
        opacity: 1,
        transform: [
          { translateX: 0 },
          { translateY: 0 },
          { rotate: '0deg' },
          { scaleX: 1 },
          { scaleY: 1 },
        ],
      };
    }
    const last = track.x.length - 1;
    const at = Math.min(last, Math.max(0, clock.value / SAMPLE_MS));
    const i = Math.min(last, Math.floor(at));
    const j = Math.min(last, i + 1);
    const f = at - i;
    return {
      opacity: track.o[i]! + (track.o[j]! - track.o[i]!) * f,
      transform: [
        { translateX: (track.x[i]! + (track.x[j]! - track.x[i]!) * f) * unit },
        { translateY: (track.y[i]! + (track.y[j]! - track.y[i]!) * f) * unit },
        { rotate: `${track.r[i]! + (track.r[j]! - track.r[i]!) * f}deg` },
        { scaleX: track.sx[i]! + (track.sx[j]! - track.sx[i]!) * f },
        { scaleY: track.sy[i]! + (track.sy[j]! - track.sy[i]!) * f },
      ],
    };
  }, [track, unit, clock]);
}

/** Una capa del dibujo: un Svg del tamaño de todo el lienzo. */
function Layer({
  unit,
  side,
  mirror = true,
  children,
}: {
  unit: number;
  side: Side;
  mirror?: boolean;
  children: ReactNode;
}) {
  return (
    <Svg width={VB.w * unit} height={VB.h * unit} viewBox={VIEW_BOX}>
      <G transform={mirror ? mirrorFor(side) : undefined}>{children}</G>
    </Svg>
  );
}

const layerBox = (unit: number): ViewStyle => ({
  position: 'absolute',
  left: VB.x * unit,
  top: (VB.y - 2) * unit,
  width: VB.w * unit,
  height: VB.h * unit,
});

/** Punto del lienzo (en la mitad izquierda) como `transformOrigin` de una capa. */
const originOf = (at: readonly [number, number], side: Side, unit: number) => {
  const x = side === 'right' ? 46 - at[0] : at[0];
  return [(x - VB.x) * unit, (at[1] - VB.y) * unit, 0];
};

/** Capa que se mueve con su propio punto de apoyo mientras la mascota actúa. */
function MovingLayer({
  part,
  side,
  unit,
  total,
  clock,
  children,
}: {
  part: MovingPart;
  side: Side;
  unit: number;
  total: number;
  clock: SharedValue<number>;
  children: ReactNode;
}) {
  const track = useMemo(() => partTrack(part, side, total), [part, side, total]);
  const style = useTrackStyle(clock, track, unit);
  return (
    <Animated.View
      style={[layerBox(unit), { transformOrigin: originOf(part.at, side, unit) }, style]}
    >
      <Layer unit={unit} side={side}>
        {children}
      </Layer>
    </Animated.View>
  );
}

/** Algo que sale de la mascota: corazones, chispas, humo, la rebanada… */
function ParticleView({
  particle,
  side,
  scale,
  total,
  clock,
  color,
}: {
  particle: Particle;
  side: Side;
  scale: number;
  total: number;
  clock: SharedValue<number>;
  color: string;
}) {
  const track = useMemo(() => particleTrack(particle, total), [particle, total]);
  const style = useTrackStyle(clock, track, scale);
  const shape = particleShape(particle.shape);
  const size = particle.size * scale;
  const bite = particle.motion === 'bite';
  // La rebanada y el humo salen hacia afuera: a la izquierda se dibujan en espejo.
  const flips = side === 'left' && (bite || particle.motion === 'smoke');
  const x = side === 'right' ? particle.x : REF_WIDTH - particle.x - particle.size;
  const art = (
    <Animated.View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {shape.fills?.map((f, i) => (
          <Path key={i} d={f.d} fill={f.color ?? color} />
        ))}
        {shape.line ? (
          <Path
            d={shape.line}
            fill="none"
            stroke={shape.lineColor ?? color}
            strokeWidth={shape.lineWidth ?? 3.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : null}
      </Svg>
    </Animated.View>
  );
  const box: ViewStyle = {
    position: 'absolute',
    top: particle.y * scale,
    transform: flips ? [{ scaleX: -1 }] : [],
  };
  if (!bite) {
    return <View style={[box, { left: x * scale, width: size, height: size }]}>{art}</View>;
  }
  // La ventana empieza en la boca: lo que la cruza ya se lo comió.
  const window = size + 120 * scale;
  return (
    <View
      style={[
        box,
        {
          left: side === 'right' ? x * scale : x * scale + size - window,
          width: window,
          height: size,
          overflow: 'hidden',
        },
      ]}
    >
      {art}
    </View>
  );
}

const CHECK = 'M-4 0.2 L-1.2 3 L4 -2.8';
const MARK_HEART =
  'M0 4.4 C-6.4 0.4 -5 -4.4 -2.2 -4.4 C-1 -4.4 -0.3 -3.6 0 -2.8 C0.3 -3.6 1 -4.4 2.2 -4.4 C5 -4.4 6.4 0.4 0 4.4Z';
const MARK_MS = 420;

/** Globito de "ya contestó la pregunta": aparece con un rebote y se queda. */
function MarkBubble({ mark, side, unit }: { mark: QuestionMark; side: Side; unit: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const pop = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) return;
    pop.value = 0;
    pop.value = withTiming(1, { duration: MARK_MS, easing: Easing.out(Easing.back(1.8)) });
  }, [mark, reduced, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const x = side === 'right' ? MARK_CENTER[0] : 46 - MARK_CENTER[0];
  return (
    <Animated.View
      style={[
        layerBox(unit),
        { transformOrigin: originOf([MARK_CENTER[0], 28], side, unit) },
        style,
      ]}
    >
      <Layer unit={unit} side={side} mirror={false}>
        <Path
          d={MARK_BUBBLE}
          transform={side === 'left' ? 'translate(46,0) scale(-1,1)' : undefined}
          fill={colors.ink}
        />
        <Path
          d={mark === 'check' ? CHECK : MARK_HEART}
          transform={`translate(${x},${MARK_CENTER[1]})`}
          fill={mark === 'check' ? 'none' : colors.bg}
          stroke={mark === 'check' ? colors.bg : undefined}
          strokeWidth={mark === 'check' ? 2.6 : undefined}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Layer>
    </Animated.View>
  );
}

type HalfProps = {
  side: Side;
  face: MascotFaceKey;
  fruit: FruitLike;
  /** Fruta de la otra mitad: la llevan algunas cosas que salen (corazones, chispas). */
  other: FruitLike;
  /** Alto en dp de la mitad. */
  height: number;
  /** Rendija en dp: para no encimarse con la otra al actuar. */
  gap: number;
  /** Sube cada vez que debe actuar. */
  react?: number;
  /** Lo que actúa (por defecto, su cara): dormida, actúa el mood que eligió. */
  actAs?: MascotFaceKey;
  /** Globito sobre la mitad: ya contestó la pregunta de hoy. */
  mark?: QuestionMark;
  /** Gorrito de fiesta (en la fruta de la otra mitad) sobre su cara, sea cual sea. */
  party?: boolean;
  /** En falso (otra pestaña, segundo plano) no corre ninguna animación. */
  active: boolean;
};

/** Una mitad con vida: respira y parpadea en reposo, y actúa cuando `react` cambia. */
const MascotHalf = memo(function MascotHalf({
  side,
  face: rest,
  fruit,
  other,
  height,
  gap,
  react = 0,
  actAs = rest,
  mark,
  party = false,
  active,
}: HalfProps) {
  const { colors, isDark } = useTheme();
  const reduced = useReducedMotion();
  const [seen, setSeen] = useState(react);
  const [acting, setActing] = useState(false);
  // Otro toque reinicia la reacción; salir de la pestaña la corta.
  if (react !== seen) {
    setSeen(react);
    setActing(active);
  }
  if (!active && acting) setActing(false);

  const key = acting ? actAs : rest;
  const mood = mascotMood(key);
  const own = halfFace(key, acting);
  // El gorrito del día reemplaza al del mood: nunca lleva dos.
  const face = party ? { ...own, hat: undefined } : own;
  const total = reactionMs(key);
  const moving = acting && !reduced;
  const unit = height / 100;
  const scale = height / REF_HEIGHT;
  const color = fruitHex(fruit);

  const clock = useSharedValue(0);
  const breath = useSharedValue(0);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (!acting) return;
    clock.value = 0;
    if (!reduced) clock.value = withTiming(total, { duration: total, easing: Easing.linear });
    const timer = setTimeout(() => setActing(false), total);
    return () => {
      clearTimeout(timer);
      cancelAnimation(clock);
      clock.value = 0;
    };
  }, [acting, react, reduced, total, clock]);

  useEffect(() => {
    if (!active || reduced) return;
    const half = { duration: BREATH_MS / 2, easing: Easing.inOut(Easing.ease) };
    breath.value = withRepeat(withSequence(withTiming(1, half), withTiming(0, half)), -1);
    blink.value = withRepeat(
      withSequence(
        withTiming(1, { duration: BLINK_EVERY_MS }),
        withTiming(0.1, { duration: BLINK_MS }),
        withTiming(1, { duration: BLINK_MS }),
      ),
      -1,
    );
    return () => {
      cancelAnimation(breath);
      cancelAnimation(blink);
      breath.value = 0;
      blink.value = 1;
    };
  }, [active, reduced, breath, blink]);

  // La mitad del espacio para cada una: así tampoco se tocan si actúan las dos a la vez.
  const room = Math.max(0, gap - GAP_MIN) / 2 / scale;
  const track = useMemo(
    () => (moving ? bodyTrack(key, side, room) : null),
    [moving, key, side, room],
  );
  const actStyle = useTrackStyle(clock, track, scale);
  const breathStyle = useAnimatedStyle(() => ({
    transform: [
      { scaleX: moving ? 1 : 1 + 0.015 * breath.value },
      { scaleY: moving ? 1 : 1 - 0.018 * breath.value },
    ],
  }));
  const blinkStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -4 * unit * breath.value }],
  }));

  const box = layerBox(unit);
  const float = side === 'left' ? face.floatLeft : face.floatRight;
  const [ox, oy] = bodyOrigin(key, side);
  const colorOf = (c: Particle['color']) =>
    c === 'own'
      ? color
      : c === 'other'
        ? fruitHex(other)
        : c === 'ink'
          ? colors.ink
          : c === 'smoke'
            ? isDark
              ? SMOKE.dark
              : SMOKE.light
            : c;

  const arm = face.arm ? <Arm d={face.arm} color={color} /> : null;
  const eye = <Eye face={face} />;
  const drop = face.drop ? <Drop d={face.drop} /> : null;
  const moves = (part: MovingPart | undefined, art: ReactNode) =>
    part && moving ? (
      <MovingLayer part={part} side={side} unit={unit} total={total} clock={clock}>
        {art}
      </MovingLayer>
    ) : (
      <View style={box}>
        <Layer unit={unit} side={side}>
          {art}
        </Layer>
      </View>
    );

  const size = { width: 46 * unit, height };
  return (
    <View pointerEvents="none" style={size}>
      <Animated.View
        style={[size, { transformOrigin: [ox * 46 * unit, oy * height, 0] }, actStyle]}
      >
        <Animated.View style={[size, { transformOrigin: [23 * unit, height, 0] }, breathStyle]}>
          {arm ? moves(mood.arm, arm) : null}
          <View style={box}>
            <Layer unit={unit} side={side}>
              <Body face={face} color={color} hat={colors.ink} />
              {party ? <PartyHat color={fruitHex(other)} detail={colors.ink} /> : null}
              <Cheek face={face} />
              {mood.mouth && moving ? null : <Mouth face={face} />}
            </Layer>
          </View>
          {mood.mouth && moving ? moves(mood.mouth, <Mouth face={face} />) : null}
          {mood.eye && moving ? (
            moves(mood.eye, eye)
          ) : (
            <Animated.View
              style={[
                box,
                { transformOrigin: originOf([27, 46], side, unit) },
                mood.noBlink ? null : blinkStyle,
              ]}
            >
              <Layer unit={unit} side={side}>
                {eye}
              </Layer>
            </Animated.View>
          )}
          {drop ? moves(mood.drop, drop) : null}
          {mark ? <MarkBubble mark={mark} side={side} unit={unit} /> : null}
          {float ? (
            <Animated.View style={[box, floatStyle]}>
              <Layer unit={unit} side={side} mirror={false}>
                <Path
                  d={float}
                  fill="none"
                  stroke={colors.ink}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Layer>
            </Animated.View>
          ) : null}
        </Animated.View>
      </Animated.View>
      {moving
        ? mood.particles.map((p, i) => (
            <ParticleView
              key={i}
              particle={p}
              side={side}
              scale={scale}
              total={total}
              clock={clock}
              color={colorOf(p.color)}
            />
          ))
        : null}
    </View>
  );
});

type Person = {
  fruit: FruitLike;
  face: MascotFaceKey;
  /** Sube cada vez que esta mitad debe actuar. */
  react?: number;
  /** Lo que actúa; por defecto, su cara. */
  actAs?: MascotFaceKey;
  /** Ya contestó la pregunta de hoy (`questionMarks`). */
  mark?: QuestionMark;
  onPress?: () => void;
  accessibilityLabel: string;
  accessibilityHint?: string;
};

type Props = {
  /** Izquierda: tú. */
  me: Person;
  /** Derecha: tu pareja. */
  partner: Person;
  /** Rendija en dp (`mascotGap`). */
  gap: number;
  /** Alto en dp de cada mitad. */
  height?: number;
  /** Día especial: las dos llevan gorrito. */
  party?: boolean;
  active?: boolean;
};

/** Alto de la mascota en Inicio. */
export const MASCOT_HEIGHT = 187;

/**
 * La mascota (DISENO §9.1): cada mitad es uno de los dos, con la cara de su mood. Llegan desde los
 * lados y se quedan sin tocarse; cada una se puede tocar por separado.
 */
export function Mascot({ me, partner, gap, height = MASCOT_HEIGHT, party, active = true }: Props) {
  const { motion } = useTheme();
  const reduced = useReducedMotion();
  const enter = useSharedValue(reduced ? 1 : 0);
  const space = useSharedValue(gap);

  useEffect(() => {
    enter.value = reduced
      ? 1
      : withTiming(1, { duration: ENTER_MS, easing: bezierOf(motion.base) });
  }, [enter, reduced, motion]);
  useEffect(() => {
    space.value = reduced
      ? gap
      : withTiming(gap, { duration: ENTER_MS, easing: bezierOf(motion.base) });
  }, [gap, space, reduced, motion]);

  const leftStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateX: -ENTER_FROM * (1 - enter.value) }],
  }));
  const rightStyle = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateX: ENTER_FROM * (1 - enter.value) }],
  }));
  const gapStyle = useAnimatedStyle(() => ({ width: space.value }));

  const half = (side: Side, person: Person, other: Person) => (
    <Pressable
      accessible
      accessibilityRole={person.onPress ? 'button' : 'image'}
      accessibilityLabel={person.accessibilityLabel}
      accessibilityHint={person.accessibilityHint}
      disabled={!person.onPress}
      onPress={person.onPress}
    >
      <MascotHalf
        side={side}
        face={person.face}
        fruit={person.fruit}
        other={other.fruit}
        height={height}
        gap={gap}
        react={person.react}
        actAs={person.actAs}
        mark={person.mark}
        party={party}
        active={active}
      />
    </Pressable>
  );

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
      <Animated.View style={leftStyle}>{half('left', me, partner)}</Animated.View>
      <Animated.View style={gapStyle} />
      <Animated.View style={rightStyle}>{half('right', partner, me)}</Animated.View>
    </View>
  );
}

/** Cuánto respira la mascota de adorno antes de quedarse quieta (nadie la ve por horas). */
const PAIR_ACTIVE_MS = 20_000;
/** Aire arriba para el gorro, los zz y lo que brinca. */
const PAIR_ROOM = 0.18;

/**
 * La mascota de adorno, con la misma cara en las dos mitades y sus frutas: para pantallas vacías y
 * errores. Al tocarla actúa. No se anuncia: el texto de al lado ya lo dice todo.
 */
export function MascotPair({ face, height = 104 }: { face: MascotFaceKey; height?: number }) {
  const { fruit } = useTheme();
  const partner = fruit.partner ?? FRUITS[fruit.me.suggested];
  const [react, setReact] = useState(0);
  const [active, setActive] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setActive(false), PAIR_ACTIVE_MS);
    return () => clearTimeout(timer);
  }, [react]);
  const gap = Math.max(5, height * 0.08);
  const common = { face, height, gap, react, active };
  return (
    <Pressable
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onPress={() => {
        setActive(true);
        setReact((n) => n + 1);
      }}
      style={{ flexDirection: 'row', gap, paddingTop: height * PAIR_ROOM }}
    >
      <MascotHalf {...common} side="left" fruit={fruit.me} other={partner} />
      <MascotHalf {...common} side="right" fruit={partner} other={fruit.me} />
    </Pressable>
  );
}
