import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect } from 'react';

import type { IsoDate } from '@/lib/dates';
import { dayMilestone } from '@/lib/dayMilestone';
import type { HomeSummary } from '@/lib/home';

export const MILESTONE_KEY = 'together.lastMilestone';

// Las revisiones van en fila: dos a la vez no pueden leer "sin celebrar" las dos.
let queue: Promise<unknown> = Promise.resolve();

async function celebrate(milestone: number, cancelled: () => boolean): Promise<void> {
  const last = await AsyncStorage.getItem(MILESTONE_KEY);
  if (cancelled() || last === String(milestone)) return;
  // Se marca antes de navegar: aunque la app se cierre, no vuelve a salir solo.
  await AsyncStorage.setItem(MILESTONE_KEY, String(milestone));
  router.push('/together');
}

/** Abre el festejo una sola vez por hito de días en este celular. Se monta en Inicio. */
export function useDayMilestone(summary: HomeSummary, today: IsoDate): void {
  const days = summary.state === 'counting' ? summary.days : null;
  const milestone = days === null ? null : dayMilestone(days, today);

  useEffect(() => {
    if (milestone === null) return;
    let cancelled = false;
    queue = queue
      .then(() => celebrate(milestone, () => cancelled))
      // Si el almacenamiento falla no se celebra: peor sería repetirlo en cada apertura.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [milestone]);
}
