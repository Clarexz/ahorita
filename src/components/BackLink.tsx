import { Pressable } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

/** Flecha y texto para volver (48 dp de alto). */
export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  const { spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={({ pressed }) => ({
        alignSelf: 'flex-start',
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        marginLeft: -spacing.xs,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name="back" size={24} />
      <Text variant="ui">{label}</Text>
    </Pressable>
  );
}
