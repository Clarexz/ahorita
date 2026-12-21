import { useLocalSearchParams } from 'expo-router';

import { VisitEditor } from '@/features/visits';

export default function EditVisitRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const visitId = Array.isArray(id) ? id[0] : id;
  return <VisitEditor id={visitId || undefined} />;
}
