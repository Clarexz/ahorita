import { View } from 'react-native';

import { Text } from '@/components';

/** Medio lado del recorte: más grande que el número, aun con la letra grande del sistema. */
const R = 200;
/** La mitad de abajo se mete un poco bajo la de arriba: si no, se asoma el fondo en el corte. */
const OVERLAP = 0.75;
/** Los números de los días y la racha: chicos para que los dos quepan en un renglón. */
export const VALUE = { fontSize: 28, lineHeight: 32 };
/** Tope con la letra grande del sistema, por lo mismo. */
export const VALUE_MAX_SCALE = 1.2;
/** Medidas de la fuente a 28: alto de una cifra, ancho de una cifra (son tabulares) y de la coma. */
const DIGIT_HEIGHT = 20;
const DIGIT_WIDTH = 17;
const COMMA_WIDTH = 7;
const PIVOT = { width: R * 2, height: R, transformOrigin: '50% 100%' };

function Glyphs({ value, color }: { value: string; color: string }) {
  return (
    <Text
      variant="num"
      numberOfLines={1}
      maxFontSizeMultiplier={VALUE_MAX_SCALE}
      style={[VALUE, { color }]}
    >
      {value}
    </Text>
  );
}

/**
 * El número visto por una ventana girada cuyo borde pasa por su centro; lo de adentro gira al revés
 * para que quede derecho. Todo parte del centro, así que no hace falta medirlo.
 */
function Half({
  value,
  color,
  angle,
  bleed,
}: {
  value: string;
  color: string;
  angle: number;
  bleed: number;
}) {
  return (
    <View
      style={[
        PIVOT,
        {
          position: 'absolute',
          left: '50%',
          top: '50%',
          marginLeft: -R,
          marginTop: -R,
          overflow: 'hidden',
          transform: [{ rotate: `${angle}deg` }, { translateY: bleed }],
        },
      ]}
    >
      <View style={[PIVOT, { transform: [{ translateY: -bleed }, { rotate: `${-angle}deg` }] }]}>
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: R * 2,
            height: R * 2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Glyphs value={value} color={color} />
        </View>
      </View>
    </View>
  );
}

/**
 * Inclinación de la diagonal que va de la esquina de abajo a la izquierda a la de arriba a la
 * derecha del número: mientras más cifras, más acostada. Así toda cifra toca los dos colores.
 */
function diagonalAngle(value: string): number {
  const digits = value.replace(/\D/g, '').length;
  const width = digits * DIGIT_WIDTH + (value.length - digits) * COMMA_WIDTH;
  return (-Math.atan2(DIGIT_HEIGHT, width) * 180) / Math.PI;
}

/** El número completo partido por **una** diagonal: `first` arriba a la izquierda, `second` abajo. */
export function SplitNumber({
  value,
  first,
  second,
}: {
  value: string;
  first: string;
  second: string;
}) {
  const angle = diagonalAngle(value);
  return (
    <View>
      {/* Invisible: solo aparta el lugar del número. */}
      <Glyphs value={value} color="transparent" />
      <Half value={value} color={second} angle={angle + 180} bleed={OVERLAP} />
      <Half value={value} color={first} angle={angle} bleed={0} />
    </View>
  );
}
