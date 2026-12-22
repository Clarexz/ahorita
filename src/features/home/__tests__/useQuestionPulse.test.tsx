import { act, renderHook } from '@testing-library/react-native';

import type { QuestionCard } from '@/lib/questions';

import { useQuestionPulse } from '../useQuestionPulse';

const card = (id: string, mine: boolean, partner: boolean) =>
  ({
    question: { id },
    mine: mine ? { id: 'a' } : null,
    partner_answered: partner,
  }) as unknown as QuestionCard;

type P = { card: QuestionCard | null; active: boolean };
const onPulse = jest.fn();
const setup = (initialProps: P) =>
  renderHook((p: P) => useQuestionPulse(p.card, p.active, onPulse), { initialProps });
const settle = () => act(async () => void jest.advanceTimersByTime(1000));

beforeEach(() => {
  jest.useFakeTimers();
  onPulse.mockClear();
});
afterEach(() => jest.useRealTimers());

it('al abrir, brinca si tu pareja ya contestó; una sola vez', async () => {
  const { rerender } = await setup({ card: card('q', false, true), active: true });
  await settle();
  await rerender({ card: card('q', false, true), active: false });
  await rerender({ card: card('q', false, true), active: true });
  await settle();
  expect(onPulse.mock.calls).toEqual([['partner']]);
});

it('al abrir con las dos respuestas ya puestas, no brinca', async () => {
  await setup({ card: card('q', true, true), active: true });
  await settle();
  expect(onPulse).not.toHaveBeenCalled();
});

it('si contestaste en otra pantalla, brincan los dos al regresar a Inicio', async () => {
  const { rerender } = await setup({ card: card('q', false, true), active: true });
  await settle();
  await rerender({ card: card('q', false, true), active: false });
  await rerender({ card: card('q', true, true), active: false });
  await settle();
  expect(onPulse).toHaveBeenCalledTimes(1);
  await rerender({ card: card('q', true, true), active: true });
  await settle();
  expect(onPulse).toHaveBeenLastCalledWith('both');
});

it('la pregunta de otro día empieza de cero', async () => {
  const { rerender } = await setup({ card: card('q', false, false), active: true });
  await rerender({ card: card('r', true, true), active: true });
  await settle();
  expect(onPulse).not.toHaveBeenCalled();
});
