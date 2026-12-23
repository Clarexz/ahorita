import { act, renderHook } from '@testing-library/react-native';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

import { useInView } from '../useInView';

const layout = (y: number, height: number) =>
  ({ nativeEvent: { layout: { y, height } } }) as LayoutChangeEvent;
const scroll = (y: number, viewport = 700) =>
  ({
    nativeEvent: { contentOffset: { y }, layoutMeasurement: { height: viewport } },
  }) as NativeSyntheticEvent<NativeScrollEvent>;

describe('useInView', () => {
  it('un bloque de abajo se ve hasta que se asoma, y deja de verse al pasarlo', async () => {
    const { result } = await renderHook(() => useInView());
    await act(async () => result.current.onLayout(layout(5000, 100)));
    expect(result.current.inView).toBe(false);
    await act(async () => result.current.onScroll(scroll(4300)));
    expect(result.current.inView).toBe(false);
    await act(async () => result.current.onScroll(scroll(4400)));
    expect(result.current.inView).toBe(true);
    await act(async () => result.current.onScroll(scroll(5100)));
    expect(result.current.inView).toBe(false);
  });

  it('antes de medir vale lo que se le diga', async () => {
    const { result } = await renderHook(() => useInView(true));
    await act(async () => result.current.onScroll(scroll(9000)));
    expect(result.current.inView).toBe(true);
  });
});
