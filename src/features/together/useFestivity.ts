import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { useCouple, useToday } from '@/features/couple';
import { useStreak } from '@/features/questions';
import { useVisits } from '@/features/visits';
import { isCelebrationKind } from '@/lib/celebrations';
import { festivityFor } from '@/lib/festivity';

/** Lo que festeja `/together?kind=…&prev=…` (sin `kind`, los días juntos) y cómo salir. */
export function useFestivity() {
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string; prev?: string }>();
  const kind = isCelebrationKind(params.kind) ? params.kind : 'days';
  const previousRecord = /^\d{1,5}$/.test(params.prev ?? '') ? Number(params.prev) : null;
  const { couple, isLoading: coupleLoading } = useCouple();
  const { today } = useToday();
  const { visits, isLoading: visitsLoading } = useVisits();
  const { streak, isLoading: streakLoading } = useStreak();
  const anniversary = couple?.anniversary_date ?? null;
  const festivity = useMemo(
    () => festivityFor(kind, { anniversary, today, visits, streak, previousRecord }),
    [kind, anniversary, today, visits, streak, previousRecord],
  );
  const isLoading =
    coupleLoading || (kind === 'visit' && visitsLoading) || (kind === 'record' && streakLoading);
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return { festivity, isLoading, leave, router };
}
