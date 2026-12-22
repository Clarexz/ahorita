import { View } from 'react-native';

import { Text } from '@/components';

/** Medio lado del recorte: más grande que cualquier cifra, aun con la letra grande del sistema. */
const R = 80;
const ANGLE = -45;
/** La mitad de abajo se mete un poco bajo la de arriba: si no, se asoma el fondo en el corte. */
const OVERLAP = 0.75;
const VALUE = { fontSize: 36, lineHeight: 40, letterSpacing: 0 };
const PIVOT = { width: R * 2, height: R, transformOrigin: '50% 100%' };

function Glyph({ digit, color }: { digit: string; color: string }) {
  return (
    <Text variant="num" numberOfLines={1} style={[VALUE, { color }]}>
      {digit}
    </Text>
  );
}

/**
 * La cifra vista por una ventana girada cuyo borde pasa por su centro; lo de adentro gira al revés
 * para que quede derecha. Todo parte del centro, así que no hace falta medirla.
 */
function Half({
  digit,
  color,
  angle,
  bleed,
}: {
  digit: string;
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
          <Glyph digit={digit} color={color} />
        </View>
      </View>
    </View>
  );
}

/** Una cifra partida en diagonal: `first` arriba a la izquierda y `second` abajo a la derecha. */
export function SplitDigit({
  digit,
  first,
  second,
}: {
  digit: string;
  first: string;
  second: string;
}) {
  return (
    <View style={{ marginRight: -0.5 }}>
      {/* Invisible: solo aparta el lugar de la cifra. */}
      <Glyph digit={digit} color="transparent" />
      <Half digit={digit} color={second} angle={ANGLE + 180} bleed={OVERLAP} />
      <Half digit={digit} color={first} angle={ANGLE} bleed={0} />
    </View>
  );
}
