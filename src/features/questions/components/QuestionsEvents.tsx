import { useCallback, useEffect, useRef, useState } from 'react';

import { useToast } from '@/components/Toast';
import { useCouple } from '@/features/couple';
import { cardState, type CardState } from '@/lib/questions';

import { useCelebrationStore } from '../celebration';
import { useDailyQuestion, useQuestionsRealtime, useStreak } from '../hooks';
import { Celebration } from './Celebration';

/**
 * Avisos de preguntas en toda la app (se monta UNA vez en el layout raíz): Realtime con toasts,
 * y la celebración de "día completo" cuando la pareja completa el día y la pregunta no está a la
 * vista (ahí corre la cortina de `QuestionView`).
 */
export function QuestionsEvents() {
  const { couple, partner } = useCouple();
  const toast = useToast();
  const name = partner?.nickname || partner?.display_name || 'Tu pareja';
  const { card } = useDailyQuestion();
  const { refetch: refetchStreak, streak } = useStreak();
  const nonce = useCelebrationStore((s) => s.nonce);
  const celebrate = useCelebrationStore((s) => s.celebrate);
  const finish = useCelebrationStore((s) => s.finish);
  const [shown, setShown] = useState<{ streak: number | null } | null>(null);

  useQuestionsRealtime(couple?.id ?? null, {
    onNudge: (nudge) =>
      toast.show({
        // Desde la v0.16 el toque puede ser de una pregunta pendiente de otro día (D155).
        message:
          nudge.question_id && nudge.question_id !== card?.question.id
            ? `${name} te está esperando en una pregunta pendiente.`
            : `${name} te está esperando para la pregunta de hoy.`,
      }),
    onPartnerAnswered: () => {
      // Si ya contesté y la tengo a la vista, la cortina lo dice mejor que un "te toca".
      if (card?.mine && useCelebrationStore.getState().onScreen === card.question.id) return;
      toast.show({ message: `${name} ya contestó. Te toca.` });
    },
  });

  // La pareja completa el día: yo ya había contestado (waiting) y ahora están los dos.
  const prevState = useRef<CardState | null>(null);
  const stateNow = card ? cardState(card) : null;
  const questionId = card?.question.id ?? null;
  useEffect(() => {
    // Con la pregunta a la vista no hay celebración a pantalla completa: corre la cortina.
    const onScreen = useCelebrationStore.getState().onScreen === questionId;
    if (prevState.current === 'waiting' && stateNow === 'both' && !onScreen) celebrate();
    prevState.current = stateNow;
  }, [stateNow, questionId, celebrate]);

  // Al pedirse la celebración se trae la racha nueva antes de mostrarla.
  const lastNonce = useRef(nonce);
  const streakRef = useRef(streak);
  useEffect(() => {
    streakRef.current = streak;
  });
  useEffect(() => {
    if (nonce === lastNonce.current) return;
    lastNonce.current = nonce;
    let cancelled = false;
    void (async () => {
      let current = streakRef.current?.current ?? null;
      try {
        const result = (await refetchStreak()) as { data?: { current: number } };
        current = result.data?.current ?? current;
      } catch {
        // se celebra igual, sin número
      }
      if (!cancelled) setShown({ streak: current });
    })();
    return () => {
      cancelled = true;
    };
  }, [nonce, refetchStreak]);

  // Si se desmonta a media celebración (cerrar sesión), no deja esperando al festejo.
  useEffect(() => finish, [finish]);

  const close = useCallback(() => {
    setShown(null);
    finish();
  }, [finish]);
  return shown ? <Celebration streak={shown.streak} onClose={close} /> : null;
}
