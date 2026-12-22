import { View } from 'react-native';

import { Card, Chip, Icon, Text, type IconName } from '@/components';
import type { GameId } from '@/lib/games';
import { useTheme } from '@/theme';

export const GAME_ICONS: Record<GameId, IconName> = {
  wyr: 'ask',
  nhie: 'smile',
  most_likely: 'couple',
  agree: 'check',
};

type Props = {
  /** Id del juego: pone su color. */
  topic: string;
  icon: IconName;
  name: string;
  tagline?: string;
  status?: string;
  spicy?: boolean;
  onPress: () => void;
  accessibilityLabel: string;
};

/** Tarjeta de un juego en su color, con su dibujo grande asomado en la esquina. */
export function GameCard({
  topic,
  icon,
  name,
  tagline,
  status,
  spicy = false,
  onPress,
  accessibilityLabel,
}: Props) {
  const { spacing, fonts, topicColors } = useTheme();
  const palette = topicColors(topic);
  return (
    <Card
      topic={topic}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      style={{ overflow: 'hidden', minHeight: 112, justifyContent: 'center' }}
    >
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', right: -22, bottom: -26 }}
      >
        <Icon name={icon} size={124} color={palette.art} strokeWidth={1.6} />
      </View>
      <View style={{ paddingRight: 88, gap: spacing.xs }}>
        <Text variant="h3">{name}</Text>
        {tagline ? (
          <Text variant="note" style={{ color: palette.muted }}>
            {tagline}
          </Text>
        ) : null}
        {spicy ? <Chip label="Picante" /> : null}
        {status ? (
          <Text variant="note" style={{ color: palette.muted, fontFamily: fonts.textBold }}>
            {status}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
