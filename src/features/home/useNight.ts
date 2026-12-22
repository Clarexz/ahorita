import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useCouple } from '@/features/couple';
import { isNight } from '@/lib/night';
import { DEFAULT_TIME_ZONE, detectTimeZone } from '@/lib/timezone';

/** Cada cuánto se revisa si ya se durmió (o despertó) alguien con la app abierta. */
const TICK_MS = 60_000;

/** ¿Es de noche para cada quien? Tú, con la zona de este celular; tu pareja, con la suya. */
export function useNight(): { me: boolean; partner: boolean } {
  const { couple, partner } = useCouple();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, TICK_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  const fallback = couple?.timezone || DEFAULT_TIME_ZONE;
  return {
    me: isNight(detectTimeZone(), fallback, now),
    partner: isNight(partner?.timezone, fallback, now),
  };
}
