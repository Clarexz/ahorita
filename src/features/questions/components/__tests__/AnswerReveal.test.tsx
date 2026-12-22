import { act, render, screen } from '@testing-library/react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { CURTAIN_COVERED_MS, CURTAIN_DONE_MS } from '@/components/AnswerCurtain';
import { haptic } from '@/lib/haptics';
import type { AnswerInfo, QuestionCard } from '@/lib/questions';
import { ThemeProvider } from '@/theme';

import { useCelebrationStore } from '../../celebration';
import { QuestionsEvents } from '../QuestionsEvents';
import { QuestionView } from '../QuestionView';

let mockDaily: QuestionCard | null = null;

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated/mock');
  return { ...actual, useReducedMotion: jest.fn(() => false) };
});
jest.mock('@/lib/haptics', () => ({ haptic: { light: jest.fn(), success: jest.fn() } }));
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => undefined | (() => void)) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
}));
jest.mock('../../hooks', () => ({
  useMyFeedback: () => ({ vote: null }),
  useSetFeedback: () => ({ mutate: jest.fn(), isPending: false }),
  usePacks: () => ({ packs: [], isFetching: false }),
  useSubmitAnswer: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteAnswer: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useAnswerAudioUrl: () => ({ url: null, isError: false }),
  useStreak: () => ({ streak: { current: 48 }, refetch: jest.fn(async () => ({})) }),
  useDailyQuestion: () => ({ card: mockDaily }),
  useQuestionsRealtime: jest.fn(),
  useQuestionNudge: () => ({ count: 0, isPending: false, send: jest.fn() }),
  useComments: () => ({ comments: [], isLoading: false, isError: false, refetch: jest.fn() }),
  useAddComment: () => ({ mutate: jest.fn(), isPending: false }),
  useReactToComment: () => ({ mutate: jest.fn() }),
  useDeleteComment: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/components/Toast', () => ({ useToast: () => ({ show: jest.fn() }) }));
jest.mock('@/features/couple', () => ({
  useCouple: () => ({
    couple: { id: 'c1' },
    me: { id: 'u1', display_name: 'Ale', nickname: null },
    partner: { id: 'u2', display_name: 'Caleb', nickname: null },
  }),
  useToday: () => ({ today: '2026-10-30', timeZone: 'America/Mexico_City' }),
}));

const answer = (user: string, text: string): AnswerInfo => ({
  id: `a-${user}`,
  user_id: user,
  text,
  choice: null,
  audio_path: null,
  audio_ms: null,
  created_at: '2026-10-30T10:00:00Z',
  updated_at: '2026-10-30T10:00:00Z',
});

const base: QuestionCard = {
  question: {
    id: 'q1',
    slug: 's',
    category: 'viajes',
    category_name: 'Viajes',
    category_emoji: '✈️',
    type: 'open',
    text: '¿A dónde nos escapamos?',
    options: null,
    intensity: 'ligera',
  },
  day: '2026-10-30',
  mine: null,
  partner: null,
  partner_answered: false,
  comment_count: 0,
};
const waiting: QuestionCard = { ...base, mine: answer('u1', 'A la playa') };
const partnerFirst: QuestionCard = {
  ...base,
  partner: answer('u2', 'A Oaxaca'),
  partner_answered: true,
};
const both: QuestionCard = { ...partnerFirst, mine: answer('u1', 'A la playa') };

const tree = (card: QuestionCard) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 412, height: 915 },
      insets: { top: 0, left: 0, right: 0, bottom: 0 },
    }}
  >
    <ThemeProvider>
      <QuestionView card={card} />
    </ThemeProvider>
  </SafeAreaProvider>
);

const panels = () => screen.queryByTestId('answer-curtain-panels', { includeHiddenElements: true });
const advance = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

describe('cortina de respuestas', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(useReducedMotion).mockReturnValue(false);
    jest.mocked(haptic.success).mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it.each([
    ['al mandar la mía', partnerFirst],
    ['al llegar la de mi pareja', waiting],
  ])('corre una sola vez %s y oculta las respuestas hasta que cierra', async (_, before) => {
    const view = await render(tree(before));
    expect(panels()).toBeNull();
    await view.rerender(tree(both));
    expect(panels()).toBeTruthy();
    expect(screen.queryByText('A Oaxaca')).toBeNull();
    expect(screen.queryByText('A la playa')).toBeNull();
    expect(screen.queryByText('días seguidos contestando')).toBeNull();

    await advance(CURTAIN_COVERED_MS);
    expect(screen.getByText('A Oaxaca')).toBeTruthy();
    expect(screen.getByText('A la playa')).toBeTruthy();
    expect(screen.getByText('días seguidos contestando')).toBeTruthy();
    expect(haptic.success).not.toHaveBeenCalled();

    await advance(CURTAIN_DONE_MS);
    expect(panels()).toBeNull();
    expect(haptic.success).toHaveBeenCalledTimes(1);

    // Otro refresco de la misma tarjeta no la repite.
    await view.rerender(tree({ ...both, comment_count: 1 }));
    expect(panels()).toBeNull();
  });

  it('no corre al abrir una pregunta ya completa ni al editar la respuesta', async () => {
    const view = await render(tree(both));
    expect(panels()).toBeNull();
    expect(screen.getByText('A Oaxaca')).toBeTruthy();
    await view.rerender(tree({ ...both, mine: answer('u1', 'Mejor al monte') }));
    expect(panels()).toBeNull();
    expect(screen.getByText('Mejor al monte')).toBeTruthy();
  });

  it('con reducir movimiento las respuestas aparecen directo', async () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    const view = await render(tree(waiting));
    await view.rerender(tree(both));
    expect(panels()).toBeNull();
    expect(screen.getByText('A Oaxaca')).toBeTruthy();
    expect(haptic.success).toHaveBeenCalledTimes(1);
  });

  it('con la pregunta a la vista no sale también la celebración a pantalla completa', async () => {
    const app = (card: QuestionCard) => {
      mockDaily = card;
      return (
        <>
          {tree(card)}
          <ThemeProvider>
            <QuestionsEvents />
          </ThemeProvider>
        </>
      );
    };
    const before = useCelebrationStore.getState().nonce;
    const view = await render(app(waiting));
    await view.rerender(app(both));
    expect(useCelebrationStore.getState().nonce).toBe(before);
  });

  it('en otra pantalla la celebración se conserva', async () => {
    mockDaily = waiting;
    const app = () => (
      <ThemeProvider>
        <QuestionsEvents />
      </ThemeProvider>
    );
    const before = useCelebrationStore.getState().nonce;
    const view = await render(app());
    mockDaily = both;
    await view.rerender(app());
    expect(useCelebrationStore.getState().nonce).toBe(before + 1);
  });
});
