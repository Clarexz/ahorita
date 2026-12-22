import Svg, { Polygon, Rect } from 'react-native-svg';

import type { HalfCut } from '@/lib/shareCardStyle';

type Props = {
  cut: HalfCut;
  /** Izquierda o arriba. */
  first: string;
  /** Derecha o abajo. */
  second: string;
  width: number;
  height: number;
};

/** Puntos (lienzo 100×100) de la segunda mitad. En diagonal el corte va de abajo-izq. a arriba-der. */
const SECOND: Record<HalfCut, string> = {
  vertical: '50,0 100,0 100,100 50,100',
  horizontal: '0,50 100,50 100,100 0,100',
  diagonal: '100,0 100,100 0,100',
};

/** Fondo partido en dos frutas, sin degradados. */
export function SplitFill({ cut, first, second, width, height }: Props) {
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Rect x={0} y={0} width={100} height={100} fill={first} />
      <Polygon points={SECOND[cut]} fill={second} />
    </Svg>
  );
}
