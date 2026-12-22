import { Pressable, View } from 'react-native';

import { Text } from '@/components';
import { useTheme } from '@/theme';

export type HomeRow = { key: string; label: string; value?: string; onPress: () => void };

/** Lo demás de Inicio en renglones discretos: título a la izquierda y un dato corto (DISENO §8). */
export function HomeRows({ rows }: { rows: readonly HomeRow[] }) {
  const { colors, spacing } = useTheme();
  return (
    <View>
      {rows.map((row) => (
        <Pressable
          key={row.key}
          accessibilityRole="button"
          accessibilityLabel={row.value ? `${row.label}, ${row.value}` : row.label}
          onPress={row.onPress}
          style={({ pressed }) => ({
            minHeight: 52,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: spacing.md,
            paddingVertical: spacing.sm,
            borderTopWidth: 1,
            borderTopColor: colors.line,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Text variant="ui" numberOfLines={2} style={{ flexShrink: 1 }}>
            {row.label}
          </Text>
          {row.value ? (
            <Text
              variant="note"
              tone="muted"
              numberOfLines={1}
              style={{ flexShrink: 1, textAlign: 'right' }}
            >
              {row.value}
            </Text>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}
