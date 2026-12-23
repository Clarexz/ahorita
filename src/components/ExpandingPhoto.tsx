import { Image } from 'expo-image';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { imageCacheKey, remoteImageSource } from '@/lib/imageCache';
import type { Rect } from '@/lib/photoExpand';
import { useTheme } from '@/theme';

type Props = {
  url?: string;
  placeholderUrl?: string;
  /** Proporción real de la foto (ancho/alto): con ella el recorte cambia sin deformarla. */
  aspect: number;
  from: Rect;
  to: Rect;
  /** 0 en `from`, 1 en `to`. */
  progress: SharedValue<number>;
  /** Radio de las esquinas en cada extremo. */
  radius: readonly [number, number];
  /** Decodifica la foto completa, para que aguante el zoom. */
  sharp?: boolean;
  onReady?: () => void;
};

/**
 * Una foto que crece de un marco a otro (DISENO §5). La imagen tiene un tamaño fijo y solo se escala:
 * si cambiara de medidas en cada cuadro, expo-image la volvería a decodificar y parpadearía.
 */
export function ExpandingPhoto({
  url,
  placeholderUrl,
  aspect,
  from,
  to,
  progress,
  radius,
  sharp = false,
  onReady,
}: Props) {
  const { colors } = useTheme();
  // La imagen cubre el marco más grande: se achica, nunca se estira.
  const baseWidth = Math.max(to.width, to.height * aspect, from.width, from.height * aspect);
  const baseHeight = baseWidth / aspect;
  const [r0, r1] = radius;
  // Worklets: solo cuentas en línea (D144).
  const frame = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      left: from.x + (to.x - from.x) * p,
      top: from.y + (to.y - from.y) * p,
      width: from.width + (to.width - from.width) * p,
      height: from.height + (to.height - from.height) * p,
      borderRadius: Math.max(0, r0 + (r1 - r0) * p),
    };
  });
  const image = useAnimatedStyle(() => {
    const p = progress.value;
    const w = from.width + (to.width - from.width) * p;
    const h = from.height + (to.height - from.height) * p;
    return { transform: [{ scale: Math.max(w / baseWidth, h / baseHeight) }] };
  });
  return (
    <Animated.View
      style={[{ position: 'absolute', overflow: 'hidden', backgroundColor: colors.surface }, frame]}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: baseWidth,
            height: baseHeight,
            marginLeft: -baseWidth / 2,
            marginTop: -baseHeight / 2,
          },
          image,
        ]}
      >
        {url ? (
          <Image
            source={remoteImageSource(url)}
            placeholder={placeholderUrl ? remoteImageSource(placeholderUrl) : undefined}
            placeholderContentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={imageCacheKey(url)}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            allowDownscaling={!sharp}
            onDisplay={onReady}
            accessible={false}
            accessibilityIgnoresInvertColors
          />
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}
