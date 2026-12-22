import { useEffect, useRef } from 'react';

import type { QuestionCard } from '@/lib/questions';

export type QuestionStage = 'none' | 'mine' | 'partner' | 'both';

export function questionStage(card: QuestionCard | null): QuestionStage {
  if (!card) return 'none';
  if (card.mine) return card.partner_answered ? 'both' : 'mine';
  return card.partner_answered ? 'partner' : 'none';
}

/** Lo que tarda Inicio en acomodarse (las mitades llegan en 700 ms) antes de que brinquen. */
const SETTLE_MS = 800;

/**
 * Avisa cuando la mascota debe brincar por la pregunta de hoy: al ver que tu pareja ya contestó y te
 * toca (también al abrir la app), y cuando ya están los dos (solo si acaba de pasar). Espera a que
 * Inicio esté a la vista: si contestaste en la pantalla de la pregunta, brinca al regresar.
 */
export function useQuestionPulse(
  card: QuestionCard | null,
  active: boolean,
  onPulse: (stage: 'partner' | 'both') => void,
): void {
  const stage = questionStage(card);
  const id = card?.question.id ?? null;
  const seen = useRef<{ id: string; stage: QuestionStage } | null>(null);
  const pulse = useRef(onPulse);
  useEffect(() => {
    pulse.current = onPulse;
  });

  useEffect(() => {
    if (!active || !id) return;
    const before = seen.current;
    if (before?.id === id && before.stage === stage) return;
    const jumps = stage === 'partner' || (stage === 'both' && before?.id === id);
    if (!jumps) {
      seen.current = { id, stage };
      return;
    }
    const timer = setTimeout(() => {
      seen.current = { id, stage };
      pulse.current(stage);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [active, id, stage]);
}
