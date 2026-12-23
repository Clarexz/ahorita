import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, Text } from '@/components';
import { ExpandingPhoto } from '@/components/ExpandingPhoto';
import { bezierOf } from '@/components/motion';
import {
  DOUBLE_TAP_ZOOM,
  MAX_ZOOM,
  clampPan,
  containRect,
  dismisses,
  naturalAspect,
  swipeTarget,
  zoomAround,
  type Point,
  type Rect,
} from '@/lib/photoExpand';
import { ThemeProvider, useTheme } from '@/theme';

import type { MemoryPhoto } from '../api';

const OPEN_MS = 300;
/** Aire entre foto y foto al deslizar. */
const GAP = 16;
/** Si la foto tarda en pintarse, se abre de todos modos. */
const READY_MS = 200;

type Props = {
  photos: MemoryPhoto[];
  urls: Record<string, string>;
  title: string;
  /** Foto con la que se abre. */
  initialIndex: number;
  /** Marco de cada foto en la pantalla de abajo: de ahí sale y ahí regresa. */
  frames: readonly Rect[];
  /** Ya se ve el visor: la foto de abajo se puede esconder. */
  onShown: () => void;
  onIndexChange: (index: number) => void;
  onClosed: () => void;
};

function Viewer({
  photos,
  urls,
  title,
  initialIndex,
  frames,
  onShown,
  onIndexChange,
  onClosed,
  closeRef,
}: Props & { closeRef: RefObject<(() => void) | null> }) {
  const { colors, spacing, motion, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: window.height });
  const { width, height } = size;
  const [index, setIndex] = useState(initialIndex);
  /** Mientras crece o regresa solo se dibuja esa foto. */
  const [settled, setSettled] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const closing = useRef(false);

  const step = width + GAP;
  const middle = { x: width / 2, y: height / 2 };
  const fullOf = (i: number) => containRect(naturalAspect(photos[i]!), width, height);
  const smallOf = (i: number): Rect => (reduced ? undefined : frames[i]) ?? fullOf(i);

  const open = useSharedValue(reduced ? 1 : 0);
  const veil = useSharedValue(0);
  const track = useSharedValue(-initialIndex * step);
  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  const timing = useMemo(
    () => ({ duration: reduced ? motion.reduced : OPEN_MS, easing: bezierOf(motion.base) }),
    [reduced, motion],
  );
  const settle = useCallback(() => setSettled(true), []);

  const started = useRef(false);
  const start = useCallback(() => {
    if (started.current) return;
    started.current = true;
    onShown();
    veil.set(withTiming(1, timing));
    open.set(
      withTiming(1, timing, (done) => {
        if (done) runOnJS(settle)();
      }),
    );
  }, [onShown, veil, open, timing, settle]);
  useEffect(() => {
    const timer = setTimeout(start, READY_MS);
    return () => clearTimeout(timer);
  }, [start]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    setSettled(false);
    zoom.set(withTiming(1, timing));
    x.set(withTiming(0, timing));
    y.set(withTiming(0, timing));
    veil.set(
      withTiming(0, timing, (done) => {
        if (done) runOnJS(onClosed)();
      }),
    );
    if (!reduced) open.set(withTiming(0, timing));
  };

  useEffect(() => {
    closeRef.current = close;
  });

  const goTo = (next: number) => {
    track.set(withTiming(-next * step, timing));
    if (next === index) return;
    setIndex(next);
    onIndexChange(next);
  };

  const place = (offset: Point, scale: number, animated = false) => {
    const to = clampPan(offset, scale, fullOf(index), width, height);
    x.set(animated ? withTiming(to.x, timing) : to.x);
    y.set(animated ? withTiming(to.y, timing) : to.y);
    zoom.set(animated ? withTiming(scale, timing) : scale);
  };

  // Los gestos corren en JS (como los de stories): las cuentas viven en `photoExpand`, que no es
  // worklet, y llamarlas desde el hilo de UI cierra el APK (D144).
  const pinchFrom = useRef<{ zoom: number; offset: Point; focal: Point } | null>(null);
  const pinch = usePinchGesture({
    runOnJS: true,
    enabled: settled,
    onActivate: (e) => {
      pinchFrom.current = {
        zoom: zoom.value,
        offset: { x: x.value, y: y.value },
        focal: { x: e.focalX - middle.x, y: e.focalY - middle.y },
      };
    },
    onUpdate: (e) => {
      const from = pinchFrom.current;
      if (!from) return;
      const scale = Math.min(MAX_ZOOM, Math.max(1, from.zoom * e.scale));
      const focal = { x: e.focalX - middle.x, y: e.focalY - middle.y };
      place(zoomAround(from.offset, from.focal, focal, scale / from.zoom), scale);
    },
    onFinalize: () => {
      if (!pinchFrom.current) return;
      pinchFrom.current = null;
      setZoomed(zoom.value > 1.01);
    },
  });

  /** Qué hace el dedo: mover la foto con zoom, pasar a otra o cerrar. */
  const drag = useRef<{ kind: 'pan' | 'swipe' | 'dismiss' | null; offset: Point } | null>(null);
  const pan = usePanGesture({
    runOnJS: true,
    enabled: settled,
    maxPointers: 1,
    minDistance: 10,
    onActivate: () => {
      if (pinchFrom.current) return;
      drag.current = { kind: zoomed ? 'pan' : null, offset: { x: x.value, y: y.value } };
    },
    onUpdate: (e) => {
      const d = drag.current;
      if (!d || pinchFrom.current) return;
      if (!d.kind) {
        // Al activarse el gesto el movimiento va en cero: hacia dónde va se sabe hasta aquí.
        const [dx, dy] = [Math.abs(e.translationX), Math.abs(e.translationY)];
        if (dx + dy < 2) return;
        d.kind = dx > dy ? 'swipe' : 'dismiss';
      }
      if (d.kind === 'pan') {
        place({ x: d.offset.x + e.translationX, y: d.offset.y + e.translationY }, zoom.value);
      } else if (d.kind === 'swipe') {
        const edge = swipeTarget(index, photos.length, e.translationX, 0, 0) === index;
        track.set(-index * step + e.translationX * (edge ? 0.3 : 1));
      } else {
        x.set(e.translationX);
        y.set(e.translationY);
        veil.set(1 - Math.min(0.7, Math.abs(e.translationY) / 400));
      }
    },
    onDeactivate: (e) => {
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      if (d.kind === 'swipe') {
        goTo(swipeTarget(index, photos.length, e.translationX, e.velocityX, width));
      } else if (d.kind === 'dismiss') {
        if (dismisses(e.translationY, e.velocityY)) close();
        else {
          x.set(withTiming(0, timing));
          y.set(withTiming(0, timing));
          veil.set(withTiming(1, timing));
        }
      }
    },
  });

  const doubleTap = useTapGesture({
    runOnJS: true,
    enabled: settled,
    numberOfTaps: 2,
    onActivate: (e) => {
      if (zoomed) {
        place({ x: 0, y: 0 }, 1, true);
        setZoomed(false);
        return;
      }
      const at = { x: e.x - middle.x, y: e.y - middle.y };
      place(zoomAround({ x: 0, y: 0 }, at, at, DOUBLE_TAP_ZOOM), DOUBLE_TAP_ZOOM, true);
      setZoomed(true);
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan, doubleTap);

  const veilStyle = useAnimatedStyle(() => ({ opacity: veil.value }));
  const trackStyle = useAnimatedStyle(() => ({ transform: [{ translateX: track.value }] }));
  const photoStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: zoom.value }],
  }));

  return (
    <GestureHandlerRootView
      style={styles.fill}
      onLayout={(e) => {
        const next = e.nativeEvent.layout;
        if (next.width !== width || next.height !== height) {
          setSize({ width: next.width, height: next.height });
          track.set(-index * (next.width + GAP));
        }
      }}
    >
      <StatusBar style="light" />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }, veilStyle]} />
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Foto ${index + 1} de ${photos.length} de ${title}`}
          accessibilityActions={[
            { name: 'increment', label: 'Foto siguiente' },
            { name: 'decrement', label: 'Foto anterior' },
          ]}
          onAccessibilityAction={(e) => {
            const by = e.nativeEvent.actionName === 'increment' ? 1 : -1;
            const next = Math.min(photos.length - 1, Math.max(0, index + by));
            goTo(next);
          }}
          style={[styles.fill, { overflow: 'hidden' }]}
        >
          {/* Los toques son del contenedor; en web, además, el navegador no arrastra la imagen. */}
          <Animated.View pointerEvents="none" style={[styles.fill, trackStyle]}>
            {photos.map((photo, i) => {
              if (i !== index && (!settled || Math.abs(i - index) > 1)) return null;
              return (
                <Animated.View
                  key={photo.path}
                  style={[
                    { position: 'absolute', left: i * step, top: 0, width, height },
                    i === index ? photoStyle : null,
                  ]}
                >
                  <ExpandingPhoto
                    url={urls[photo.path]}
                    placeholderUrl={urls[photo.thumb_path]}
                    aspect={naturalAspect(photo)}
                    from={smallOf(i)}
                    to={fullOf(i)}
                    progress={open}
                    radius={[radius.card, 0]}
                    sharp
                    onReady={i === initialIndex ? start : undefined}
                  />
                </Animated.View>
              );
            })}
          </Animated.View>
        </View>
      </GestureDetector>
      <Animated.View
        pointerEvents="box-none"
        style={[
          {
            position: 'absolute',
            top: insets.top + spacing.sm,
            left: spacing.lg,
            right: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          },
          veilStyle,
        ]}
      >
        {photos.length > 1 ? (
          <View
            style={{
              backgroundColor: colors.surface2,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
            }}
          >
            <Text variant="ui">{`${index + 1} de ${photos.length}`}</Text>
          </View>
        ) : (
          <View />
        )}
        <IconButton
          name="close"
          variant="soft"
          accessibilityLabel="Cerrar la foto"
          onPress={close}
        />
      </Animated.View>
    </GestureHandlerRootView>
  );
}

/**
 * Visor de fotos a pantalla completa, siempre de noche (DISENO §8): la foto crece desde su marco, sin
 * recorte y con zoom (pellizco o doble toque). Deslizar a los lados cambia de foto y hacia abajo cierra.
 */
export function PhotoViewer(props: Props) {
  const close = useRef<(() => void) | null>(null);
  return (
    <Modal
      transparent
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => close.current?.()}
    >
      <ThemeProvider scheme="dark">
        <Viewer {...props} closeRef={close} />
      </ThemeProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
