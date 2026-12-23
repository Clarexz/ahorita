import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';

import { parseSeen, SETTLE_MS, useSeenStore, useSeenValue } from '../seen';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/couple', () => ({ useCouple: () => ({ couple: { id: 'c1' } }) }));

type P = { value: string | null; visible: boolean };
const hook = (p: P) =>
  renderHook(({ value, visible }: P) => useSeenValue('days', value, visible), { initialProps: p });
const seen = () => useSeenStore.getState().values?.['c1.days'];

describe('useSeenValue', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('la primera vez lo muestra directo y lo recuerda', async () => {
    useSeenStore.setState({ values: {} });
    const { result } = await hook({ value: '412', visible: false });
    expect(result.current).toBe('412');
    expect(seen()).toBe('412');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('home.seen', '{"c1.days":"412"}');
  });

  it('espera con el de ayer hasta que se ve, y entonces cambia', async () => {
    useSeenStore.setState({ values: { 'c1.days': '411' } });
    const { result, rerender } = await hook({ value: '412', visible: false });
    await act(async () => jest.advanceTimersByTime(5000));
    expect(result.current).toBe('411');
    await rerender({ value: '412', visible: true });
    expect(result.current).toBe('411');
    await act(async () => jest.advanceTimersByTime(SETTLE_MS));
    expect(result.current).toBe('412');
  });

  it('si se deja de ver antes de rodar, se guarda para la próxima', async () => {
    useSeenStore.setState({ values: { 'c1.days': '411' } });
    const { result, rerender } = await hook({ value: '412', visible: true });
    await act(async () => jest.advanceTimersByTime(SETTLE_MS - 100));
    await rerender({ value: '412', visible: false });
    await act(async () => jest.advanceTimersByTime(5000));
    expect(result.current).toBe('411');
  });

  it('si el disco tarda, no se regresa al de ayer', async () => {
    useSeenStore.setState({ values: null });
    const { result, rerender } = await hook({ value: '412', visible: true });
    expect(result.current).toBe('412');
    await act(async () => useSeenStore.setState({ values: { 'c1.days': '411' } }));
    expect(result.current).toBe('412');
    expect(seen()).toBe('412');
    // Y mañana sí espera su turno.
    await rerender({ value: '413', visible: true });
    expect(result.current).toBe('412');
  });

  it('sin dato no muestra ni guarda nada', async () => {
    useSeenStore.setState({ values: { 'c1.days': '411' } });
    const { result } = await hook({ value: null, visible: true });
    expect(result.current).toBeNull();
    expect(seen()).toBe('411');
  });

  it('lo guardado que venga roto se ignora', () => {
    expect(parseSeen(null)).toEqual({});
    expect(parseSeen('{mal')).toEqual({});
    expect(parseSeen('[1]')).toEqual({});
    expect(parseSeen('{"a":"1","b":2}')).toEqual({ a: '1' });
  });
});
