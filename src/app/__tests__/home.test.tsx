import { fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { useSeenStore } from '@/features/home/seen';

import HomeScreen from '../(tabs)/index';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn() }),
  useIsFocused: () => true,
}));
jest.mock('@/features/together', () => ({ useCelebrations: jest.fn() }));

let mockPhase: unknown = { phase: 'apart', last: null, daysSince: null };
let mockPartnerAnswered = true;
let mockNight = false;
// La hora real no decide si la mascota duerme en las pruebas.
jest.mock('@/lib/night', () => ({ isNight: () => mockNight }));
let mockAnniversary: string | null = null;
jest.mock('@/features/couple', () => ({
  useCouple: () => ({
    couple: { id: 'c1', anniversary_date: mockAnniversary, timezone: 'America/Mexico_City' },
    me: { id: 'u1', display_name: 'Ale', nickname: null, avatar_path: null },
    partner: { id: 'u2', display_name: 'Caleb', nickname: null, avatar_path: null },
    refetch: jest.fn(),
  }),
  useToday: () => ({ today: '2026-10-30', timeZone: 'America/Mexico_City' }),
  useFruits: () => {
    const { FRUITS } = jest.requireActual('@/lib/fruits');
    return { me: FRUITS.mango, partner: FRUITS.sandia };
  },
}));
jest.mock('@/features/profile', () => ({ useSignedUrl: () => null }));
jest.mock('@/features/mood', () => ({
  useMoods: () => ({
    moods: [],
    latestByUser: {
      u2: {
        id: 'm1',
        user_id: 'u2',
        emoji: '😴',
        note: 'Sin café',
        created_at: new Date().toISOString(),
      },
    },
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useMoodRealtime: jest.fn(),
  MoodSheet: ({ visible }: { visible: boolean }) => {
    const { Text } = jest.requireActual('react-native');
    return visible ? <Text>selector abierto</Text> : null;
  },
}));
jest.mock('@/features/notifications', () => ({
  usePushSoftAsk: () => ({ visible: false, accept: jest.fn(), dismiss: jest.fn() }),
}));
jest.mock('@/features/stories', () => ({
  useActiveStories: () => ({ stories: [], refetch: jest.fn() }),
  groupActive: () => ({ mine: [], partner: [{ id: 's1' }], partnerUnseen: 1 }),
}));

jest.mock('@/features/events', () => ({
  EventsEvents: () => null,
  useCountdowns: () => {
    const { autoCountdowns } = jest.requireActual('@/lib/events');
    return {
      events: [],
      today: '2026-10-30',
      isLoading: false,
      featured: null,
      phase: mockPhase,
      justEnded: null,
      countdowns: mockAnniversary
        ? autoCountdowns({
            anniversary: mockAnniversary,
            me: null,
            partner: null,
            today: '2026-10-30',
          })
        : [],
      refetch: jest.fn(),
    };
  },
}));
let mockDistanceKind = 'none';
jest.mock('@/features/distance', () => ({
  isLocationSupported: () => true,
  useDistance: () => ({
    kind: mockDistanceKind,
    km: null,
    kmText: null,
    route: null,
    myCity: null,
    partnerCity: null,
    partnerAgo: null,
    phrase: null,
    partnerName: 'Caleb',
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
let mockLists: unknown[] = [];
jest.mock('@/features/lists', () => ({
  useLists: () => ({ lists: mockLists, refetch: jest.fn() }),
  useListsRealtime: jest.fn(),
}));
let mockLoveOverview: unknown = null;
jest.mock('@/features/love-languages', () => ({
  useLoveLanguages: () => ({ overview: mockLoveOverview, refetch: jest.fn() }),
  LOVE_QUIZ: jest.requireActual('@/features/love-languages/quiz').LOVE_QUIZ,
}));
jest.mock('@/features/memories', () => ({
  useOnThisDay: () => ({ items: [] }),
  useMemories: () => ({ memories: [] }),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/updates', () => ({ UpdateNotice: () => null }));
jest.mock('@/features/questions', () => ({
  PendingForMeCard: () => null,
  useDailyQuestion: () => ({
    card: {
      question: { text: '¿Qué extrañas más?' },
      mine: null,
      partner_answered: mockPartnerAnswered,
      comment_count: 0,
    },
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useStreak: () => ({
    streak: { current: 7, best: 9, today: '2026-10-30', today_done: false, missing_days: [] },
  }),
}));

const renderScreen = () =>
  render(
    <ThemeProvider>
      <HomeScreen />
    </ThemeProvider>,
  );

describe('HomeScreen', () => {
  beforeEach(() => {
    useSeenStore.setState({ values: {} });
    mockPush.mockClear();
    mockDistanceKind = 'none';
    mockLists = [];
    mockLoveOverview = null;
    mockAnniversary = null;
    mockNight = false;
    mockPartnerAnswered = true;
    mockPhase = { phase: 'apart', last: null, daysSince: null };
  });

  it('sin aniversario invita a poner la fecha', async () => {
    mockAnniversary = null;
    await renderScreen();
    expect(screen.getByText('¿Desde cuándo son ustedes?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Poner nuestra fecha' }));
    expect(mockPush).toHaveBeenCalledWith('/settings/couple');
  });

  it('los días juntos abren el festejo', async () => {
    mockAnniversary = '2023-02-14';
    await renderScreen();
    expect(screen.getByText('1,355')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /1,355 días juntos/ }));
    expect(mockPush).toHaveBeenCalledWith('/together');
  });

  it('esperando una visita: cuenta, nombre y lugar', async () => {
    mockPhase = {
      phase: 'planned',
      daysUntil: 12,
      lastEnd: null,
      visit: {
        id: 'v1',
        start_date: '2026-11-11',
        end_date: null,
        title: 'Vacaciones',
        emoji: '💋',
        place: 'Guadalajara',
      },
    };
    await renderScreen();
    expect(screen.getByText('Faltan')).toBeTruthy();
    expect(screen.getByText('12 días')).toBeTruthy();
    expect(screen.getByText('💋 Vacaciones')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Faltan 12 días/ }));
    expect(mockPush).toHaveBeenCalledWith('/visits');
  });

  it('renglones: llevan a su pantalla con un dato corto', async () => {
    mockAnniversary = '2023-02-14';
    mockLists = [
      {
        id: 'l1',
        title: 'Súper',
        kind: 'other',
        emoji: null,
        created_at: '2026-10-01T00:00:00Z',
        updated_at: '2026-10-01T00:00:00Z',
        itemCount: 8,
        doneCount: 4,
      },
    ];
    await renderScreen();
    for (const [name, route] of [
      ['Distancia, Actívenla', '/distance'],
      ['Listas, Súper, 4 pendientes', '/lists'],
      ['Cómo han andado', '/moods'],
      ['Lenguajes del amor, Hagan el test', '/love-languages'],
      [/, en \d+ días$/, '/events'],
    ] as const) {
      await fireEvent.press(screen.getByRole('button', { name }));
      expect(mockPush).toHaveBeenLastCalledWith(route);
    }
  });

  it('fecha corta, la pregunta que te toca y la racha', async () => {
    await renderScreen();
    expect(screen.getByText('viernes 30 oct')).toBeTruthy();
    expect(screen.getByText('¿Qué extrañas más?')).toBeTruthy();
    expect(screen.getByText('Caleb ya contestó. Te toca.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Contestar' }));
    expect(mockPush).toHaveBeenCalledWith('/question');
    expect(screen.getByRole('button', { name: '7 días de racha' })).toBeTruthy();
  });

  it('de noche la mascota duerme y conserva el mood', async () => {
    mockNight = true;
    mockPartnerAnswered = false;
    await renderScreen();
    expect(
      screen.getByRole('button', { name: 'La mitad de Caleb, Con sueño, durmiendo' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tu mitad, sin mood, durmiendo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Caleb: Con sueño. Sin café' })).toBeTruthy();
  });

  it('un día especial resalta el número; un día normal no', async () => {
    mockAnniversary = '2023-02-14';
    await renderScreen();
    expect(screen.queryByTestId('special-days')).toBeNull();
    expect(screen.queryByTestId('days-confetti', { includeHiddenElements: true })).toBeNull();
    await screen.unmount();
    useSeenStore.setState({ values: {} });
    mockAnniversary = '2023-06-15'; // 2026-10-30 es el día 1,234
    await renderScreen();
    expect(screen.getByTestId('special-days')).toBeTruthy();
    expect(screen.getByTestId('days-confetti', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^1,234 días juntos, día especial/ })).toBeTruthy();
  });

  it('si tu pareja no ha contestado, no lo dice', async () => {
    mockPartnerAnswered = false;
    await renderScreen();
    expect(screen.getByText('Te toca.')).toBeTruthy();
    expect(screen.queryByText(/ya contestó/)).toBeNull();
  });

  it('sin visitas invita a planear la próxima', async () => {
    await renderScreen();
    expect(screen.getByText('¿Cuándo se vuelven a ver?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Planear visita' }));
    expect(mockPush).toHaveBeenCalledWith('/visits/edit');
  });

  it('muestra el mood de tu pareja y la story nueva abre el visor', async () => {
    await renderScreen();
    expect(screen.getByRole('button', { name: 'Caleb: Con sueño. Sin café' })).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'La mitad de Caleb, Con sueño, ya contestó la pregunta de hoy',
      }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Story nueva de Caleb' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/story/view',
      params: { user: 'u2' },
    });
  });

  it('tu burbuja y tu mitad abren el selector; tu foto, las stories', async () => {
    await renderScreen();
    expect(screen.queryByText('selector abierto')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Tu mitad, sin mood' }));
    expect(screen.getByText('selector abierto')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Tú: ¿Y tú?. Toca para elegir tu mood' }),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Tus stories' }));
    expect(mockPush).toHaveBeenCalledWith('/stories');
  });
});
