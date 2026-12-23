import { useCallback, useRef, useState } from 'react';
import {
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

/** Barra de estado y pestañas, mientras no hay un scroll que diga cuánto mide la vista. */
const CHROME = 130;
/** Cuánto del bloque tiene que asomarse por abajo para contar como visto. */
const PEEK = 60;

/**
 * ¿Se alcanza a ver un bloque del scroll? `onLayout` va en el bloque (hijo directo del contenido)
 * y `onScroll`, en su `Screen`. Solo provoca un render cuando cambia la respuesta.
 * `initial` es lo que se supone antes de medir.
 */
export function useInView(initial = false) {
  const { height } = useWindowDimensions();
  const [inView, setInView] = useState(initial);
  const at = useRef({ top: 0, bottom: 0, scroll: 0, viewport: height - CHROME });

  const check = useCallback(() => {
    const { top, bottom, scroll, viewport } = at.current;
    if (bottom === 0) return;
    setInView(scroll + viewport >= top + PEEK && scroll < bottom);
  }, []);
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const { y, height: tall } = e.nativeEvent.layout;
      at.current.top = y;
      at.current.bottom = y + tall;
      check();
    },
    [check],
  );
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      at.current.scroll = e.nativeEvent.contentOffset.y;
      at.current.viewport = e.nativeEvent.layoutMeasurement.height;
      check();
    },
    [check],
  );
  return { inView, onLayout, onScroll };
}
