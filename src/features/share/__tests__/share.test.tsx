import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ThemeProvider } from '@/theme';

import { CARD_PREFS_KEY, DEFAULT_CARD_PREFS, parseCardPrefs } from '../cardPrefs';
import { ShareScreen } from '../ShareScreen';

const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => {
  const router = { back: () => mockBack(), replace: jest.fn(), canGoBack: () => true };
  return { useRouter: () => router, useLocalSearchParams: () => mockParams };
});
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/features/couple', () => ({
  useFruits: () => {
    const { FRUITS } = jest.requireActual('@/lib/fruits');
    return { me: FRUITS.sandia, partner: FRUITS.mango };
  },
}));
jest.mock('@/features/games/components/useNames', () => ({
  useNames: () => ({ meName: 'Caleb', partnerName: 'Ale' }),
}));
const mockShare = jest.fn();
jest.mock('../useShareCard', () => ({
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
  mockParams = { kind: 'together', days: '1408', breakdown: '3 años' };
  await AsyncStorage.clear();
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
    await wrap(<ShareScreen />);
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
    await wrap(<ShareScreen />);
    await waitFor(() => expect(selected('Oscuro')).toBe(true));
  });

  it('comparte la racha y los juegos con el estilo elegido', async () => {
    await AsyncStorage.setItem(CARD_PREFS_KEY, '{"kind":"dark"}');
    mockParams = { kind: 'game', pct: '88', matches: '7', total: '8', gameName: 'Yo nunca' };
    await wrap(<ShareScreen />);
    await waitFor(() => expect(selected('Oscuro')).toBe(true));
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir' }));
    expect(mockShare).toHaveBeenCalledWith(
      { kind: 'game', pct: 88, matches: 7, total: 8, gameName: 'Yo nunca' },
      { kind: 'dark' },
    );
  });

  it('sin una tarjeta que armar regresa', async () => {
    mockParams = {};
    await wrap(<ShareScreen />);
    expect(mockBack).toHaveBeenCalled();
  });
});
