import { View } from 'react-native';

import { halfFace } from '@/lib/mascot';

import { Eye, Mouth } from './MascotFace';
import { BrandSymbol } from './Symbol';

type Props = {
  size?: number;
  accessibilityLabel?: string;
  /** Mitades en estas frutas (por defecto, las de ustedes). */
  left?: Parameters<typeof BrandSymbol>[0]['left'];
  right?: Parameters<typeof BrandSymbol>[0]['right'];
};

/** Más chica que esto, la cara sería una mancha: queda el puro símbolo. */
const FACE_FROM = 40;
const FACE = halfFace('calm');

/**
 * Cargando: la mascota respira, las mitades se separan 4 dp y regresan (DISENO §5). En chico
 * (botones, fotos) va sin cara.
 */
export function LoadingSymbol({ size = 56, accessibilityLabel = 'Cargando', left, right }: Props) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      style={{ alignItems: 'center', justifyContent: 'center' }}
    >
      <BrandSymbol
        size={size}
        animate="breathe"
        left={left}
        right={right}
        halfFace={
          size >= FACE_FROM ? (
            <>
              <Eye face={FACE} />
              <Mouth face={FACE} />
            </>
          ) : undefined
        }
      />
    </View>
  );
}
