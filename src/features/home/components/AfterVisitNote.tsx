import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, Text } from '@/components';
import { useMemories } from '@/features/memories';
import type { VisitRow } from '@/features/visits';
import { showAfterVisitPrompt } from '@/lib/nextTime';
import { visitTitle } from '@/lib/visits';
import { useTheme } from '@/theme';

import { useDismissedVisits } from '../afterVisit';

/** "¿Cómo les fue?": los días después de una visita invita a guardar su memoria. */
export function AfterVisitNote({ visit }: { visit: VisitRow | null }) {
  const { spacing } = useTheme();
  const router = useRouter();
  const { memories } = useMemories();
  const dismissed = useDismissedVisits();
  const dates = memories.map((m) => m.happened_on);
  if (!visit || !dismissed.ready || !showAfterVisitPrompt(visit, dismissed.ids, dates)) return null;

  return (
    <Card style={{ gap: spacing.md }}>
      <Text variant="h3">{`¿Cómo les fue en ${visitTitle(visit, 'su visita')}?`}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        <Button
          title="Guardar la memoria"
          size="sm"
          onPress={() =>
            router.push({ pathname: '/memory/edit', params: { date: visit.start_date } })
          }
        />
        <Button
          title="Ahora no"
          variant="ghost"
          size="sm"
          onPress={() => dismissed.dismiss(visit.id)}
        />
      </View>
    </Card>
  );
}
