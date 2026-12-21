// Visitas cuyo "¿Cómo les fue?" ya se descartó en este celular (AsyncStorage).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'home:after-visit-dismissed:v1';
const MAX = 20;

async function read(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Ids de visitas descartadas y cómo descartar una. `ready` es false mientras se lee. */
export function useDismissedVisits() {
  const [ids, setIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    void read().then((v) => {
      if (!alive) return;
      setIds(v);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);
  const dismiss = useCallback((id: string) => {
    setIds((prev) => {
      const next = [...prev.filter((x) => x !== id), id].slice(-MAX);
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);
  return { ids, ready, dismiss };
}
