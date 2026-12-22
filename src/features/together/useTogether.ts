import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';

import { useCouple, useToday } from '@/features/couple';
import { homeSummary } from '@/lib/home';

/** Los días juntos de estas pantallas (mismo cálculo que Inicio) y cómo salir de ellas. */
export function useTogether() {
  const router = useRouter();
  const { couple, isLoading } = useCouple();
  const { today } = useToday();
  const anniversary = couple?.anniversary_date;
  const summary = useMemo(() => homeSummary(anniversary, today), [anniversary, today]);
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return { summary, isLoading, leave, router };
}
