import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { useCelebrationStore } from '@/features/questions';
import {
  datedCelebrations,
  decideCelebration,
  parseCelebrationMemory,
  type Celebration,
} from '@/lib/celebrations';
import type { IsoDate } from '@/lib/dates';
import type { VisitLike } from '@/lib/visits';

export const CELEBRATIONS_KEY = 'together.celebrations';

// Las revisiones van en fila: dos a la vez no pueden leer "sin celebrar" las dos.
let queue: Promise<unknown> = Promise.resolve();

type Check = {
  coupleId: string;
  today: IsoDate;
  dated: Celebration[];
  streak: { current: number; best: number } | null;
};

async function check({ coupleId, ...input }: Check, cancelled: () => boolean): Promise<void> {
  const raw = await AsyncStorage.getItem(CELEBRATIONS_KEY);
  if (cancelled()) return;
  const { memory, show } = decideCelebration(parseCelebrationMemory(raw, coupleId), input);
  // "Ya están los dos" va primero; al cerrarse se vuelve a revisar.
  if (show && useCelebrationStore.getState().busy) return;
  const next = JSON.stringify(memory);
  // Se guarda antes de navegar: aunque la app se cierre, no vuelve a salir solo.
  if (next !== raw) await AsyncStorage.setItem(CELEBRATIONS_KEY, next);
  if (!show) return;
  const params: Record<string, string> = { kind: show.kind };
  if (show.previous !== undefined) params.prev = String(show.previous);
  router.push({ pathname: '/together', params });
}

/**
 * Abre el festejo de hoy una sola vez en este celular (D171). Se monta en Inicio; `ready` es que ya
 * llegó todo lo que decide cuál es el más importante y que Inicio está a la vista.
 */
export function useCelebrations({
  coupleId,
  anniversary,
  today,
  visits,
  streak,
  ready,
}: {
  coupleId: string | null;
  anniversary: IsoDate | null;
  today: IsoDate;
  visits: readonly VisitLike[];
  streak: { current: number; best: number } | null;
  ready: boolean;
}): void {
  const busy = useCelebrationStore((s) => s.busy);
  // Como texto: un refresco con los mismos datos no vuelve a revisar.
  const input =
    ready && coupleId && !busy
      ? JSON.stringify({
          coupleId,
          today,
          dated: datedCelebrations({ anniversary, visits, today }),
          streak: streak && { current: streak.current, best: streak.best },
        } satisfies Check)
      : null;

  useEffect(() => {
    if (input === null) return;
    let cancelled = false;
    queue = queue
      .then(() => check(JSON.parse(input) as Check, () => cancelled))
      // Si el almacenamiento falla no se celebra: peor sería repetirlo en cada apertura.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [input]);
}
