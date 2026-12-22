import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';

import { Text } from '@/components';
import { useTapScale } from '@/components/motion';
import { useTheme } from '@/theme';

/** Píldora de 50 dp en Tinta o en Hueso, para el festejo (fijo en tema claro). */
export function PillButton({
  title,
  tone,
  onPress,
}: {
  title: string;
  tone: 'ink' | 'bone';
  onPress: () => void;
}) {
  const { colors, radius, type } = useTheme();
  const tap = useTapScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      onPressIn={tap.onPressIn}
      onPressOut={tap.onPressOut}
    >
      <Animated.View
        style={[
          {
            minHeight: 50,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: radius.pill,
            backgroundColor: tone === 'ink' ? colors.ink : colors.bg,
          },
          tap.style,
        ]}
      >
        <Text
          variant="ui"
          style={{
            color: tone === 'ink' ? colors.bg : colors.ink,
            fontFamily: type.bodyStrong.fontFamily,
            fontSize: 16,
          }}
        >
          {title}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
