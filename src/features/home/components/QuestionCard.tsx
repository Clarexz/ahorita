import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, LoadingSymbol, Notice, Text } from '@/components';
import { useCouple, useFruits } from '@/features/couple';
import { useDailyQuestion } from '@/features/questions';
import { errorMessage } from '@/lib/errors';
import { FRUITS } from '@/lib/fruits';
import { questionErrorKind } from '@/lib/questionCopy';
import { cardState, type QuestionCard } from '@/lib/questions';
import { useTheme } from '@/theme';

type ViewProps = {
  card: QuestionCard;
  partnerName: string;
  onOpen: () => void;
};

/** Texto de estado de la pregunta de hoy, según quién ya contestó. */
export function questionStatus(card: QuestionCard, partnerName: string): string {
  const state = cardState(card);
  if (state === 'both') return 'Ya contestaron los dos';
  if (state === 'waiting') return `Ya contestaste. Falta ${partnerName}.`;
  return card.partner_answered ? `${partnerName} ya contestó. Te toca.` : 'Te toca.';
}

/**
 * La pregunta de hoy, el único bloque grande de color de Inicio (DISENO §8): va en la fruta de tu
 * pareja cuando ya contestó y te toca; en los demás casos, tranquila sobre `surface`.
 */
export function QuestionCardView({ card, partnerName, onOpen }: ViewProps) {
  const { colors, radius, spacing } = useTheme();
  const fruits = useFruits();
  const partnerFruit = fruits.partner ?? FRUITS[fruits.me.suggested];
  const status = questionStatus(card, partnerName);
  const state = cardState(card);

  if (state === 'both') {
    return (
      <Card
        onPress={onOpen}
        accessibilityLabel={`${status}. Ver las respuestas de hoy`}
        style={{ padding: 22, gap: spacing.xs, borderRadius: radius.sheet }}
      >
        <Text variant="h3">{status}</Text>
        <Text variant="ui" tone="muted">
          Ver las respuestas de hoy
        </Text>
      </Card>
    );
  }

  const solid = state === 'unanswered' && card.partner_answered ? partnerFruit : null;
  const ink = solid ? { color: solid.on } : null;
  return (
    <View
      style={{
        backgroundColor: solid ? solid.hex : colors.surface,
        borderRadius: radius.sheet,
        padding: 22,
        gap: 14,
        alignItems: 'flex-start',
      }}
    >
      <Text variant="ui" style={ink}>
        {status}
      </Text>
      <Text variant="h2" style={ink}>
        {card.question.text}
      </Text>
      <Button
        title={state === 'unanswered' ? 'Contestar' : 'Ver mi respuesta'}
        variant={state === 'unanswered' ? 'primary' : 'secondary'}
        onFruit={solid ?? undefined}
        onPress={onOpen}
      />
    </View>
  );
}

/** Conectada a la pregunta de hoy; cargando y error con su propio diseño. */
export function HomeQuestionCard() {
  const router = useRouter();
  const { partner } = useCouple();
  const { card, isLoading, isError, error, refetch } = useDailyQuestion();
  const partnerName = partner?.nickname || partner?.display_name || 'tu pareja';

  if (isLoading) {
    return (
      <Card style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSymbol size={32} accessibilityLabel="Cargando la pregunta del día" />
      </Card>
    );
  }
  if (isError || !card) {
    if (questionErrorKind(error) === 'no_questions') {
      return (
        <Card style={{ padding: 20 }}>
          <Text variant="label" tone="muted">
            Pregunta del día
          </Text>
          <Text variant="body">Hoy se acabaron las preguntas. Platiquen de lo que sea.</Text>
        </Card>
      );
    }
    return (
      <Notice tone="danger" action={{ label: 'Reintentar', onPress: () => void refetch() }}>
        {`No pudimos traer la pregunta de hoy. ${errorMessage(error)}`}
      </Notice>
    );
  }
  return (
    <QuestionCardView
      card={card}
      partnerName={partnerName}
      onOpen={() => router.push('/question')}
    />
  );
}
