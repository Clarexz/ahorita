/** Último estilo de la tarjeta de este celular. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import { isFruitKey, type FruitKey } from '@/lib/fruits';
import {
  HALF_CUTS,
  type HalfCut,
  type ShareCardStyle,
  type ShareCardStyleKind,
} from '@/lib/shareCardStyle';

/** El nombre viene de la v0.18.0, cuando solo la usaban los días juntos: no se pierde lo elegido. */
export const CARD_PREFS_KEY = 'together.cardStyle';

export type CardPrefs = { kind: ShareCardStyleKind; cut: HalfCut; fruit: FruitKey };

export const DEFAULT_CARD_PREFS: CardPrefs = { kind: 'light', cut: 'vertical', fruit: 'uva' };

const KINDS: readonly ShareCardStyleKind[] = ['light', 'dark', 'halves', 'color'];

/** Lee lo guardado; lo que venga roto se cambia por el valor de siempre, campo por campo. */
export function parseCardPrefs(raw: string | null): CardPrefs {
  let value: Partial<Record<keyof CardPrefs, unknown>> = {};
  try {
    const parsed: unknown = JSON.parse(raw ?? '');
    if (parsed && typeof parsed === 'object') value = parsed;
  } catch {
    // Sin datos o corruptos.
  }
  return {
    kind: KINDS.find((k) => k === value.kind) ?? DEFAULT_CARD_PREFS.kind,
    cut: HALF_CUTS.find((c) => c === value.cut) ?? DEFAULT_CARD_PREFS.cut,
    fruit: isFruitKey(value.fruit) ? value.fruit : DEFAULT_CARD_PREFS.fruit,
  };
}

export function cardStyleOf({ kind, cut, fruit }: CardPrefs): ShareCardStyle {
  if (kind === 'halves') return { kind, cut };
  if (kind === 'color') return { kind, fruit };
  return { kind };
}

export function useCardPrefs(): [CardPrefs, (patch: Partial<CardPrefs>) => void] {
  const [prefs, setPrefs] = useState(DEFAULT_CARD_PREFS);
  const current = useRef(DEFAULT_CARD_PREFS);
  const touched = useRef(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(CARD_PREFS_KEY)
      .then((raw) => {
        // Si ya eligieron algo mientras se leía, gana lo que eligieron.
        if (!alive || touched.current) return;
        current.current = parseCardPrefs(raw);
        setPrefs(current.current);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const update = useCallback((patch: Partial<CardPrefs>) => {
    touched.current = true;
    current.current = { ...current.current, ...patch };
    setPrefs(current.current);
    void AsyncStorage.setItem(CARD_PREFS_KEY, JSON.stringify(current.current)).catch(() => {});
  }, []);

  return [prefs, update];
}
