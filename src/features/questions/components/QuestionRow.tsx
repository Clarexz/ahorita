import { View } from 'react-native';

import { Card, FruitDot, Text } from '@/components';
import { categoryRowState } from '@/lib/questionsView';
import type { CategoryQuestion } from '@/lib/questions';
import { useTheme } from '@/theme';

import { usePairFruits } from './usePairFruits';

type Props = {
  question: Pick<CategoryQuestion, 'text' | 'answered_by_me' | 'answered_by_partner'>;
  partnerName: string;
  onPress: () => void;
};

/** Renglón de una lista de preguntas (categoría o tema): texto, estado y quién ya contestó. */
export function QuestionRow({ question: q, partnerName, onPress }: Props) {
  const { spacing, radius, isDark } = useTheme();
  const fruits = usePairFruits();
  const state = categoryRowState(q);
  const note =
    state === 'both'
      ? 'Contestaron los dos.'
      : state === 'mine'
        ? `Contestaste. Falta ${partnerName}.`
        : state === 'partner'
          ? `${partnerName} contestó. Te toca.`
          : null;
  // En oscuro la tarjeta es neutra: la etiqueta en su fruta dice que te espera (D175).
  const turnPill = isDark && state === 'partner';
  return (
    <Card
      tone={state === 'partner' ? 'partner' : 'surface'}
      accent={state === 'both' ? 'pair' : undefined}
      accessibilityLabel={note ? `${q.text}. ${note}` : q.text}
      onPress={onPress}
    >
      <Text variant="bodyStrong">{q.text}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <Text variant="note" tone="muted" style={{ flex: 1 }}>
          {turnPill ? `${partnerName} ya contestó.` : (note ?? 'Sin contestar.')}
        </Text>
        {turnPill ? (
          <View
            style={{
              backgroundColor: fruits.partner.hex,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.md,
              paddingVertical: spacing.xs,
            }}
          >
            <Text variant="ui" style={{ color: fruits.partner.on, fontSize: 14, lineHeight: 20 }}>
              Te toca
            </Text>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            <View style={{ opacity: q.answered_by_me ? 1 : 0.25 }}>
              <FruitDot fruit={fruits.me} />
            </View>
            <View style={{ opacity: q.answered_by_partner ? 1 : 0.25 }}>
              <FruitDot fruit={fruits.partner} />
            </View>
          </View>
        )}
      </View>
    </Card>
  );
}
