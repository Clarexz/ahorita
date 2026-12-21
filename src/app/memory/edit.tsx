import { useLocalSearchParams } from 'expo-router';

import { MemoryEditor } from '@/features/memories';
import { parseIsoDate } from '@/lib/dates';

export default function EditMemoryScreen() {
  const { id, date } = useLocalSearchParams<{ id?: string; date?: string }>();
  const memoryId = Array.isArray(id) ? id[0] : id;
  const rawDate = Array.isArray(date) ? date[0] : date;
  // Solo se precarga si es una fecha real 'YYYY-MM-DD'.
  const initialDate =
    rawDate && rawDate.length === 10 && parseIsoDate(rawDate) ? rawDate : undefined;
  return <MemoryEditor id={memoryId || undefined} initialDate={initialDate} />;
}
