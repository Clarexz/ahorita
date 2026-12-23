/**
 * Los números de Inicio que ya vieron en este celular (D177): al cambiar, se dibuja primero el que
 * recordaban y luego rueda al nuevo. Vive en el celular; el servidor no se entera.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { create } from 'zustand';

import { useCouple } from '@/features/couple';

export const SEEN_KEY = 'home.seen';
/** Se deja ver el número anterior antes de rodar. */
export const SETTLE_MS = 700;

type Values = Record<string, string>;

type SeenState = {
  /** null hasta leer el disco. */
  values: Values | null;
  load: () => void;
  commit: (key: string, value: string) => void;
};

export function parseSeen(raw: string | null): Values {
  try {
    const parsed: unknown = JSON.parse(raw ?? '');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((e): e is [string, string] => typeof e[1] === 'string'),
    );
  } catch {
    return {};
  }
}

let loading = false;

export const useSeenStore = create<SeenState>((set, get) => ({
  values: null,
  load: () => {
    if (loading || get().values) return;
    loading = true;
    AsyncStorage.getItem(SEEN_KEY)
      .then(parseSeen, () => ({}))
      .then((values) => {
        loading = false;
        set({ values });
      })
      .catch(() => {});
  },
  commit: (key, value) => {
    const values = { ...get().values, [key]: value };
    set({ values });
    void AsyncStorage.setItem(SEEN_KEY, JSON.stringify(values)).catch(() => {});
  },
}));

// Se lee desde que arranca la app para que esté listo antes de pintar Inicio.
useSeenStore.getState().load();

/**
 * Lo que toca dibujar para `value`: el último que vieron y, cuando `visible` lleva un momento, el
 * nuevo. La primera vez (o si no se sabe cuál vieron) es `value` directo.
 */
export function useSeenValue(name: string, value: string | null, visible: boolean): string | null {
  const { couple } = useCouple();
  const key = couple ? `${couple.id}.${name}` : null;
  const values = useSeenStore((s) => s.values);
  const commit = useSeenStore((s) => s.commit);
  const seen = key && values ? values[key] : undefined;
  // Si el número salió antes de leer el disco, ya lo vieron: no se regresa para rodar.
  const [early, setEarly] = useState(false);
  if (!values && value !== null && !early) setEarly(true);
  if (early && seen !== undefined && seen === value) setEarly(false);

  useEffect(() => {
    if (!key || !values || value === null || seen === value) return;
    if (seen === undefined || early) {
      commit(key, value);
      return;
    }
    if (!visible) return;
    const timer = setTimeout(() => commit(key, value), SETTLE_MS);
    return () => clearTimeout(timer);
    // `values` cambia con cada número; solo importa si ya se leyó.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, !values, value, seen, early, visible, commit]);

  return value === null ? null : early ? value : (seen ?? value);
}
