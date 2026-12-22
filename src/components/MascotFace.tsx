import Svg, { G, Path } from 'react-native-svg';

import {
  MASCOT_BODY,
  PARTY_HAT,
  halfFace,
  type HalfFace,
  type MascotFaceKey,
  type Side,
} from '@/lib/mascot';
import { useTheme } from '@/theme';
import { shade } from '@/widgets/components/svg';

import { fruitHex, type FruitLike } from './Symbol';

/** La cara siempre va en tinta: se dibuja sobre una fruta, no sobre el fondo (DISENO §9.1). */
export const FACE_INK = '#1B1B1F';
const CHEEK = '#D4124A';
const TONGUE = '#FF7A8A';
const WATER = '#9FD3FF';
const LINE = 5.5;

/** Espejo de la mitad derecha en el lienzo de 46 de ancho. */
export const mirrorFor = (side: Side) =>
  side === 'right' ? 'translate(46,0) scale(-1,1)' : undefined;

export function Arm({ d, color }: { d: string; color: string }) {
  const stroke = { d, fill: 'none', strokeWidth: 10, strokeLinecap: 'round' as const };
  return (
    <>
      <Path {...stroke} transform="translate(0,3)" stroke={shade(color)} />
      <Path {...stroke} stroke={color} />
    </>
  );
}

/** La media luna tonal con lo que lleva pegado: lo que escurre y el gorro. */
export function Body({ face, color, hat }: { face: HalfFace; color: string; hat: string }) {
  return (
    <>
      <Path d={MASCOT_BODY} transform="translate(0,4)" fill={shade(color)} />
      <Path d={MASCOT_BODY} fill={color} />
      {face.melt ? <Path d={face.melt} fill={color} /> : null}
      {face.hat ? <Path d={face.hat} fill={hat} /> : null}
    </>
  );
}

/** El gorrito de los días especiales. */
export function PartyHat({ color, detail }: { color: string; detail: string }) {
  return (
    <G transform={PARTY_HAT.at}>
      <Path d={PARTY_HAT.cone} fill={color} />
      <Path d={PARTY_HAT.band} fill={shade(color)} />
      <Path d={PARTY_HAT.pompom} fill={detail} />
    </G>
  );
}

export function Cheek({ face }: { face: HalfFace }) {
  return face.blush ? <Path d={face.blush} fill={CHEEK} fillOpacity={0.4} /> : null;
}

export function Eye({ face }: { face: HalfFace }) {
  return (
    <>
      {face.eyeLine ? (
        <Path
          d={face.eyeLine}
          fill="none"
          stroke={FACE_INK}
          strokeWidth={LINE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {face.eyeFill ? <Path d={face.eyeFill} fill={FACE_INK} /> : null}
      {face.glint ? <Path d={face.glint} fill="#FFFFFF" /> : null}
    </>
  );
}

/** El trazo de la boca termina al ras en la rendija (`butt`): nunca se sale de la mitad. */
export function Mouth({ face }: { face: HalfFace }) {
  return (
    <>
      {face.mouthLine ? (
        <Path
          d={face.mouthLine}
          fill="none"
          stroke={FACE_INK}
          strokeWidth={LINE}
          strokeLinecap="butt"
        />
      ) : null}
      {face.mouthFill ? <Path d={face.mouthFill} fill={FACE_INK} /> : null}
      {face.tongue ? <Path d={face.tongue} fill={TONGUE} /> : null}
    </>
  );
}

export function Drop({ d }: { d: string }) {
  return <Path d={d} fill={WATER} stroke={FACE_INK} strokeWidth={1.5} />;
}

type Props = {
  face: MascotFaceKey;
  side?: Side;
  /** Alto en dp del lienzo de la mitad (100 unidades); el ancho sale de la forma. */
  height: number;
  /** Fruta de la mitad. Sin ella solo se dibuja la cara (para ponerla sobre un fondo de fruta). */
  fruit?: FruitLike;
};

/** Aire alrededor de la mitad para que quepan el gorro, el bracito y lo que escurre. */
const PAD_X = 18;
const PAD_TOP = 20;
const PAD_BOTTOM = 6;

/**
 * Media cara **quieta** de la mascota: para el selector de mood, la cortina de respuestas y el
 * festejo. Con `fruit` va la mitad completa; sin ella, solo la cara, recortada al 20–90 del lienzo.
 */
export function MascotFace({ face: key, side = 'left', height, fruit }: Props) {
  const { colors } = useTheme();
  const face = halfFace(key);
  const features = (
    <>
      <Cheek face={face} />
      <Eye face={face} />
      <Mouth face={face} />
      {face.drop ? <Drop d={face.drop} /> : null}
    </>
  );
  if (!fruit) {
    return (
      <Svg width={(height * 46) / 70} height={height} viewBox="0 20 46 70">
        <G transform={mirrorFor(side)}>{features}</G>
      </Svg>
    );
  }
  const unit = height / 100;
  const color = fruitHex(fruit);
  return (
    <Svg
      width={(46 + PAD_X * 2) * unit}
      height={(100 + PAD_TOP + PAD_BOTTOM) * unit}
      viewBox={`${-PAD_X} ${2 - PAD_TOP} ${46 + PAD_X * 2} ${100 + PAD_TOP + PAD_BOTTOM}`}
      style={{
        marginHorizontal: -PAD_X * unit,
        marginTop: -PAD_TOP * unit,
        marginBottom: -PAD_BOTTOM * unit,
      }}
    >
      <G transform={mirrorFor(side)}>
        {face.arm ? <Arm d={face.arm} color={color} /> : null}
        <Body face={face} color={color} hat={colors.ink} />
        {features}
      </G>
    </Svg>
  );
}
