import { View } from 'react-native';

import type { MascotFaceKey } from '@/lib/mascot';
import { useTheme } from '@/theme';

import { Button } from './Button';
import { MascotPair } from './Mascot';
import { Text } from './Text';

type Props = {
  /** Cómo anda la mascota según lo que pasó (DISENO §9.1); por defecto, tranquila. */
  face?: MascotFaceKey;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
};

/** Estado vacío con la mascota, humor y una acción clara (DISENO §7). */
export function EmptyState({ face = 'calm', title, body, action }: Props) {
  const { spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl }}>
      <View style={{ marginBottom: spacing.sm }}>
        <MascotPair face={face} />
      </View>
      <Text variant="h3" accessibilityRole="header" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="muted" style={{ textAlign: 'center', maxWidth: 320 }}>
          {body}
        </Text>
      ) : null}
      {action ? (
        <View style={{ marginTop: spacing.sm }}>
          <Button title={action.label} onPress={action.onPress} variant="secondary" />
        </View>
      ) : null}
    </View>
  );
}
