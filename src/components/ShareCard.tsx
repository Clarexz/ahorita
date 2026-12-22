import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { displayLineRatio } from '@/lib/displayLine';
import { shareCardCopy, type ShareCardData } from '@/lib/shareCard';
import { shareCardColors, type ShareCardStyle } from '@/lib/shareCardStyle';
import { ThemeProvider, useTheme } from '@/theme';

import { SplitFill } from './SplitFill';
import { BrandSymbol, SYMBOL_LEFT, SYMBOL_RIGHT } from './Symbol';
import { Text } from './Text';
import { Wordmark } from './Wordmark';

/** Lienzo lógico de la imagen compartida (4:5, vertical). */
export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;

type Props = {
  data: ShareCardData;
  /** Nombres que van junto a cada fruta; sin ellos solo se dibujan las frutas. */
  meName?: string;
  partnerName?: string;
  /** Estilo de la tarjeta; por defecto claro. */
  cardStyle?: ShareCardStyle;
  /** Reduce el lienzo para verlo en pantalla (el lienzo sigue siendo de 1080×1350). */
  scale?: number;
};

// Medidas en unidades del lienzo (no en dp de pantalla): la imagen sale de 1080×1350 px.
const PAD = 96;
const NUMBER_SIZE = 380;
const LIGHT: ShareCardStyle = { kind: 'light' };

/** Punto de cada quien, con borde opcional (Mitades). */
function Dot({ color, border }: { color: string; border: string | null }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: color,
        borderWidth: border ? 5 : 0,
        borderColor: border ?? undefined,
      }}
    />
  );
}

function Canvas({ data, meName, partnerName, cardStyle = LIGHT }: Omit<Props, 'scale'>) {
  const { fruit } = useTheme();
  const copy = shareCardCopy(data);
  const partnerFruit = fruit.partner ?? fruit.me;
  const tones = shareCardColors(cardStyle, fruit.me.key, partnerFruit.key);
  const { background } = tones;
  const inkStyle = { color: tones.ink };
  const isPercent = copy.unit === '%';
  // El número se achica con las cifras para caber en 888 de ancho; con 4+ cifras la unidad
  // baja debajo en vez de ir al lado.
  const digits = copy.value.length;
  const numberSize = digits <= 3 ? NUMBER_SIZE : digits === 4 ? 300 : digits === 5 ? 250 : 200;
  const inline = digits <= 3 && !copy.stacked;

  return (
    <View
      style={{
        width: SHARE_CARD_WIDTH,
        height: SHARE_CARD_HEIGHT,
        backgroundColor: typeof background === 'string' ? background : background.first,
        padding: PAD,
        justifyContent: 'space-between',
      }}
    >
      {typeof background === 'string' ? null : (
        <View style={{ position: 'absolute', top: 0, left: 0 }}>
          <SplitFill {...background} width={SHARE_CARD_WIDTH} height={SHARE_CARD_HEIGHT} />
        </View>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Wordmark size={84} layout="name" ink={tones.ink} solid={tones.solidWordmark} />
        {cardStyle.kind === 'light' || cardStyle.kind === 'dark' ? (
          <BrandSymbol size={120} />
        ) : (
          <Svg width={120} height={120} viewBox="0 0 100 100">
            {(
              [
                [SYMBOL_LEFT, tones.mine],
                [SYMBOL_RIGHT, tones.theirs],
              ] as const
            ).map(([d, color]) => (
              <Path
                key={d}
                d={d}
                fill={color}
                stroke={tones.border ?? 'none'}
                strokeWidth={tones.border ? 4.5 : 0}
                strokeLinejoin="round"
              />
            ))}
          </Svg>
        )}
      </View>

      <View style={{ gap: 28 }}>
        <Text
          variant="label"
          numberOfLines={2}
          style={{ color: tones.muted, fontSize: 44, lineHeight: 56, letterSpacing: 4.4 }}
        >
          {copy.label}
        </Text>
        <View
          style={{
            flexDirection: inline ? 'row' : 'column',
            alignItems: inline ? 'flex-end' : 'flex-start',
            gap: inline ? 24 : 8,
          }}
        >
          <Text
            variant="display"
            numberOfLines={1}
            style={{
              ...inkStyle,
              fontSize: numberSize,
              lineHeight: numberSize * displayLineRatio(copy.value),
              letterSpacing: -numberSize * 0.03,
            }}
          >
            {copy.value}
          </Text>
          <Text
            variant="h1"
            style={{
              ...inkStyle,
              fontSize: isPercent ? numberSize * 0.45 : 112,
              lineHeight: isPercent ? numberSize * 0.5 : 124,
              letterSpacing: -2.5,
              paddingBottom: inline ? (isPercent ? 56 : 36) : 0,
            }}
          >
            {copy.unit}
          </Text>
        </View>
        <Text
          variant="body"
          style={{ ...inkStyle, fontSize: 56, lineHeight: 72 }}
          numberOfLines={3}
        >
          {copy.line}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, flexShrink: 1 }}>
          <Dot color={tones.mine} border={tones.border} />
          {meName ? (
            <Text
              variant="ui"
              numberOfLines={1}
              style={{ ...inkStyle, fontSize: 44, lineHeight: 56 }}
            >
              {meName}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, flexShrink: 1 }}>
          <Dot color={tones.theirs} border={tones.border} />
          {partnerName ? (
            <Text
              variant="ui"
              numberOfLines={1}
              style={{ ...inkStyle, fontSize: 44, lineHeight: 56 }}
            >
              {partnerName}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

/**
 * Tarjeta-imagen para compartir (racha, tiempo juntos, resultado de un juego). No depende del modo
 * del celular (claro por defecto, o el `cardStyle` elegido), con las frutas de la pareja. `collapsable`
 * en falso para que `captureRef` encuentre la vista en Android.
 */
export function ShareCard({ scale = 1, ...rest }: Props) {
  const width = SHARE_CARD_WIDTH * scale;
  const height = SHARE_CARD_HEIGHT * scale;
  return (
    <ThemeProvider scheme="light">
      <View style={{ width, height, overflow: 'hidden' }} collapsable={false}>
        <View
          collapsable={false}
          style={{
            width: SHARE_CARD_WIDTH,
            height: SHARE_CARD_HEIGHT,
            transform: scale === 1 ? [] : [{ scale }],
            transformOrigin: 'top left',
          }}
        >
          <Canvas {...rest} />
        </View>
      </View>
    </ThemeProvider>
  );
}
