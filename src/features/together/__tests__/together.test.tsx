import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { StrictMode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/theme';

import { useCelebrationStore } from '@/features/questions';

import { countAt, festivalLayout, numberSizeFor } from '../festival';
import { TogetherScreen } from '../TogetherScreen';
import { CELEBRATIONS_KEY, useCelebrations } from '../useCelebrations';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => {
  const router = {
    push: (href: unknown) => mockPush(href),
    replace: (href: string) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => true,
  };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let mockParams: Record<string, string> = {};
let mockVisits: unknown[] = [];
let mockStreak: { current: number; best: number } | null = null;
jest.mock('@/features/visits', () => ({
  useVisits: () => ({ visits: mockVisits, isLoading: false }),
}));
jest.mock('@/features/questions', () => ({
  ...jest.requireActual('@/features/questions/celebration'),
  useStreak: () => ({ streak: mockStreak, isLoading: false }),
}));
let mockAnniversary: string | null = '2023-02-14';
jest.mock('@/features/couple', () => ({
  useCouple: () => ({
    couple: { id: 'c1', anniversary_date: mockAnniversary },
    isLoading: false,
  }),
  useToday: () => ({ today: '2026-12-22' }),
  useFruits: () => {
    const { FRUITS } = jest.requireActual('@/lib/fruits');
    return { me: FRUITS.sandia, partner: FRUITS.mango };
  },
}));
function wrap(node: React.ReactElement) {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <ThemeProvider>{node}</ThemeProvider>
    </SafeAreaProvider>,
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockAnniversary = '2023-02-14';
  mockParams = {};
  mockVisits = [];
  mockStreak = null;
  useCelebrationStore.setState({ busy: false });
  await AsyncStorage.clear();
});

describe('medidas del festejo', () => {
  it('el número sube con ease-out y termina exacto', () => {
    expect(countAt(1000, 0)).toBe(0);
    expect(countAt(1000, 900)).toBe(875);
    expect(countAt(1000, 5000)).toBe(1000);
  });

  it('el número se achica según sus cifras', () => {
    expect(numberSizeFor('7', 412)).toBe(136);
    expect(numberSizeFor('1,407', 320)).toBeLessThan(110);
    expect(numberSizeFor('12,345', 320)).toBeLessThan(numberSizeFor('1,407', 320));
  });

  it('la carita no choca con el bloque de abajo', () => {
    for (const [height, withLine] of [
      [640, false],
      [640, true],
      [915, true],
    ] as const) {
      const l = festivalLayout('1,407', 360, height, { top: 24, bottom: 24 }, withLine);
      const block = l.numberLine + 186 + l.bottom + (withLine ? 48 : 0);
      expect(l.faceTop + l.faceHeight).toBeLessThanOrEqual(height - block);
    }
  });
});

describe('festejo', () => {
  it('muestra los días y lleva a compartir o regresa', async () => {
    await wrap(<TogetherScreen />);
    expect(screen.getByLabelText('1,408 días juntos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/share',
      params: { kind: 'together', days: '1408', breakdown: '3 años, 10 meses y 8 días' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Regresar' }));
    expect(mockBack).toHaveBeenCalled();
  });

  it('dice "día" el primer día', async () => {
    mockAnniversary = '2026-12-22';
    await wrap(<TogetherScreen />);
    expect(screen.getByLabelText('1 día juntos')).toBeTruthy();
  });

  it.each([null, '2027-01-01'])('sin días que contar (%s) regresa', async (anniversary) => {
    mockAnniversary = anniversary;
    await wrap(<TogetherScreen />);
    expect(mockBack).toHaveBeenCalled();
  });

  it('día de verse: dice cuánto esperaron y comparte su tarjeta', async () => {
    mockParams = { kind: 'visit' };
    mockVisits = [
      { id: 'a', start_date: '2026-11-07', end_date: '2026-11-11' },
      { id: 'b', start_date: '2026-12-22', end_date: null },
    ];
    await wrap(<TogetherScreen />);
    expect(screen.getByLabelText('Esperaron 41 días. Hoy se ven')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/share',
      params: { kind: 'visit', waited: '41' },
    });
  });

  it('récord: dice el anterior', async () => {
    mockParams = { kind: 'record', prev: '10' };
    mockStreak = { current: 11, best: 11 };
    await wrap(<TogetherScreen />);
    expect(screen.getByLabelText('Nuevo récord, antes 10. 11 días al hilo')).toBeTruthy();
  });

  it('si ya no toca ese festejo, regresa', async () => {
    mockParams = { kind: 'visit' };
    await wrap(<TogetherScreen />);
    expect(mockBack).toHaveBeenCalled();
  });
});

describe('useCelebrations', () => {
  type Input = Parameters<typeof useCelebrations>[0];
  const input = (over: Partial<Input> = {}): Input => ({
    coupleId: 'c1',
    // Hoy es el día 1,000.
    anniversary: '2024-03-28',
    today: '2026-12-22',
    visits: [],
    streak: null,
    ready: true,
    ...over,
  });
  const flush = () => act(async () => new Promise<void>((r) => setTimeout(r, 0)));
  const pushed = (kind: string, more = {}) => ({
    pathname: '/together',
    params: { kind, ...more },
  });

  it('celebra una sola vez, aun con StrictMode, re-render y reabrir', async () => {
    const first = await renderHook(() => useCelebrations(input()), { wrapper: StrictMode });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(pushed('days')));
    await first.rerender(undefined);
    await first.unmount();
    await renderHook(() => useCelebrations(input()));
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('dos a la vez no duplican', async () => {
    await renderHook(() => {
      useCelebrations(input());
      useCelebrations(input());
    });
    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('espera a que todo esté listo y a que se cierre "Ya están los dos"', async () => {
    const { rerender } = await renderHook((p: Input) => useCelebrations(p), {
      initialProps: input({ ready: false }),
    });
    await flush();
    await act(async () => useCelebrationStore.getState().celebrate());
    await rerender(input());
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
    await act(async () => useCelebrationStore.getState().finish());
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(pushed('days')));
  });

  it('festeja el récord al superar el anterior', async () => {
    const quiet = { anniversary: null };
    const { rerender } = await renderHook((p: Input) => useCelebrations(p), {
      initialProps: input({ ...quiet, streak: { current: 10, best: 10 } }),
    });
    await flush();
    await rerender(input({ ...quiet, streak: { current: 3, best: 10 } }));
    await flush();
    await rerender(input({ ...quiet, streak: { current: 10, best: 10 } }));
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
    await rerender(input({ ...quiet, streak: { current: 11, best: 11 } }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(pushed('record', { prev: '10' })));
    await rerender(input({ ...quiet, today: '2026-12-23', streak: { current: 12, best: 12 } }));
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('un día normal no hace nada, aunque lo guardado venga roto', async () => {
    await AsyncStorage.setItem(CELEBRATIONS_KEY, '{');
    await renderHook(() => useCelebrations(input({ anniversary: '2023-02-13' })));
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
