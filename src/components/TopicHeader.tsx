import { router } from 'expo-router';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { BackLink } from './BackLink';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

const ART = 150;

type Props = {
  /** Llave de la categoría, tema o juego (`src/lib/topicColors.ts`). */
  topic: string;
  title: string;
  body?: string;
  note?: string;
  /** Dibujo de la esquina: el emoji de la categoría o el ícono del juego. */
  emoji?: string;
  icon?: IconName;
  back: string;
  /** Qué hacer al volver; por defecto `router.back()`. */
  onBack?: () => void;
};

/**
 * Encabezado de una categoría, un tema o un juego, en su color y de lado a lado (DISENO §8). Va
 * dentro de `Screen padded={false} topColor={...}` para que el color llegue hasta arriba.
 */
export function TopicHeader({ topic, title, body, note, emoji, icon, back, onBack }: Props) {
  const { page, spacing, topicColors } = useTheme();
  const palette = topicColors(topic);
  return (
    <View
      style={{
        backgroundColor: palette.bg,
        overflow: 'hidden',
        paddingHorizontal: page.gutter,
        paddingTop: spacing.lg,
        paddingBottom: spacing.xl,
        gap: spacing.sm,
      }}
    >
      {icon ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', right: -26, bottom: -30 }}
        >
          <Icon name={icon} size={ART} color={palette.art} strokeWidth={1.6} />
        </View>
      ) : null}
      <BackLink label={back} onPress={onBack ?? (() => router.back())} />
      <View style={{ paddingRight: icon ? 88 : 0 }}>
        <Text variant="h1" accessibilityRole="header">
          {title}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <View style={{ flex: 1, gap: spacing.sm, paddingRight: icon ? 88 : 0 }}>
          {body ? (
            <Text variant="body" style={{ color: palette.muted }}>
              {body}
            </Text>
          ) : null}
          {note ? (
            <Text variant="note" style={{ color: palette.muted }}>
              {note}
            </Text>
          ) : null}
        </View>
        {emoji ? (
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={{ fontSize: 56, lineHeight: 68 }}
          >
            {emoji}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
