import { View } from 'react-native';

import { Text, Wordmark } from '@/components';
import { useTheme } from '@/theme';

/** Encabezado de Inicio: el nombre y la fecha. Sin símbolo: la mascota ya lo es (DISENO §8). */
export function HomeHeader({ date }: { date: string }) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
      }}
    >
      <Wordmark size={26} layout="name" />
      <Text variant="note" tone="muted" style={{ flexShrink: 1 }}>
        {date}
      </Text>
    </View>
  );
}
