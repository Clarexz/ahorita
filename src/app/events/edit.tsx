import { Redirect, useLocalSearchParams } from 'expo-router';

import { EventEditor } from '@/features/events';

export default function EditEventScreen() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  const eventId = Array.isArray(id) ? id[0] : id;
  const eventKind = Array.isArray(kind) ? kind[0] : kind;
  // Las visitas ya no son eventos (D159): los enlaces viejos van al editor de visitas.
  if (eventKind === 'visit') return <Redirect href="/visits/edit" />;
  return <EventEditor id={eventId || undefined} />;
}
