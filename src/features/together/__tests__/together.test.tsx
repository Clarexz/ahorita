import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { StrictMode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/theme';

import { CARD_PREFS_KEY, DEFAULT_CARD_PREFS, parseCardPrefs } from '../cardPrefs';
import { countAt, festivalLayout, numberSizeFor } from '../festival';
import { TogetherScreen } from '../TogetherScreen';
import { TogetherShareScreen } from '../TogetherShareScreen';
import { MILESTONE_KEY, useDayMilestone } from '../useDayMilestone';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => {
  const router = {
    push: (href: string) => mockPush(href),
    replace: (href: string) => mockReplace(href),
    back: () => mockBack(),
    canGoBack: () => true,
  };
  return {
    router,
    useRouter: () => router,
    useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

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
jest.mock('@/features/games/components/useNames', () => ({
  useNames: () => ({ meName: 'Caleb', partnerName: 'Ale' }),
}));
const mockShare = jest.fn();
jest.mock('@/features/share', () => ({
  useShareCard: () => ({ share: mockShare, host: null, sharing: false }),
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

const selected = (name: string) =>
  screen.getByRole('button', { name }).props.accessibilityState.selected;

beforeEach(async () => {
  jest.clearAllMocks();
  mockAnniversary = '2023-02-14';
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
    for (const height of [640, 915]) {
      const l = festivalLayout('1,407', 360, height, { top: 24, bottom: 24 });
      const block = l.numberSize * 0.95 + 186 + l.bottom;
      expect(l.faceTop + l.faceHeight).toBeLessThanOrEqual(height - block);
    }
  });
});

describe('festejo', () => {
  it('muestra los días y lleva a compartir o regresa', async () => {
    await wrap(<TogetherScreen />);
    expect(screen.getByLabelText('1,408 días juntos')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));
    expect(mockPush).toHaveBeenCalledWith('/together/share');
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
});

describe('compartir', () => {
  it('lee lo guardado aunque venga roto', () => {
    expect(parseCardPrefs(null)).toEqual(DEFAULT_CARD_PREFS);
    expect(parseCardPrefs('{')).toEqual(DEFAULT_CARD_PREFS);
    expect(parseCardPrefs('null')).toEqual(DEFAULT_CARD_PREFS);
    expect(parseCardPrefs('{"kind":"color","cut":3,"fruit":"kiwi"}')).toEqual({
      kind: 'color',
      cut: 'vertical',
      fruit: 'kiwi',
    });
  });

  it('cambia el estilo, lo recuerda y comparte con él', async () => {
    await wrap(<TogetherShareScreen />);
    expect(selected('Claro')).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Mitades' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Diagonal' }));
    expect(selected('Diagonal')).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));
    expect(mockShare).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'together', days: 1408 }),
      { kind: 'halves', cut: 'diagonal' },
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Color' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Kiwi' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));
    expect(mockShare).toHaveBeenLastCalledWith(expect.anything(), {
      kind: 'color',
      fruit: 'kiwi',
    });
    expect(parseCardPrefs(await AsyncStorage.getItem(CARD_PREFS_KEY))).toEqual({
      kind: 'color',
      cut: 'diagonal',
      fruit: 'kiwi',
    });
  });

  it('abre con el último estilo', async () => {
    await AsyncStorage.setItem(CARD_PREFS_KEY, '{"kind":"dark"}');
    await wrap(<TogetherShareScreen />);
    await waitFor(() => expect(selected('Oscuro')).toBe(true));
  });
});

describe('useDayMilestone', () => {
  const counting = (days: number) => ({
    state: 'counting' as const,
    days,
    breakdown: '',
    todayStamp: null,
    upcoming: [],
  });
  const flush = () => act(async () => new Promise<void>((r) => setTimeout(r, 0)));

  it('celebra una sola vez por hito, aun con StrictMode y re-render', async () => {
    const first = await renderHook(() => useDayMilestone(counting(1000), '2026-12-22'), {
      wrapper: StrictMode,
    });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/together'));
    await first.rerender(undefined);
    await first.unmount();
    await renderHook(() => useDayMilestone(counting(1000), '2026-12-22'));
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(await AsyncStorage.getItem(MILESTONE_KEY)).toBe('1000');
  });

  it('dos a la vez no duplican y el siguiente hito sí sale', async () => {
    await AsyncStorage.setItem(MILESTONE_KEY, '1000');
    await renderHook(() => {
      useDayMilestone(counting(1111), '2026-12-22');
      useDayMilestone(counting(1111), '2026-12-22');
    });
    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('no hace nada si hoy no es hito', async () => {
    await renderHook(() => useDayMilestone(counting(1407), '2026-12-22'));
    await renderHook(() => useDayMilestone({ state: 'none' }, '2026-12-22'));
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
