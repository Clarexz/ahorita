import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Icon, Text } from '@/components';
import { useFruits } from '@/features/couple';
import { useStreak } from '@/features/questions';
import { formatNumber } from '@/lib/dates';
import { FRUITS } from '@/lib/fruits';
import type { HomeSummary } from '@/lib/home';
import { streakView } from '@/lib/questionCopy';
import { inkOver } from '@/lib/shareCardStyle';
import { isSpecialDayCount } from '@/lib/specialDays';
import { useTheme } from '@/theme';

const VALUE = { fontSize: 36, lineHeight: 40 };

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View>
      <Text variant="num" numberOfLines={1} style={VALUE}>
        {value}
      </Text>
      <Text variant="note" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/**
 * El número de un día especial (`isSpecialDayCount`): en tinta sobre una pastilla partida en sus dos
 * frutas. Va en las dos para que no parezca "de" uno.
 */
function SpecialDays({ value, label }: { value: string; label: string }) {
  const { radius } = useTheme();
  const { me, partner } = useFruits();
  const theirs = partner ?? FRUITS[me.suggested];
  return (
    <View style={{ alignItems: 'flex-start', gap: 6 }}>
      <View
        testID="special-days"
        style={{
          borderRadius: radius.md,
          overflow: 'hidden',
          paddingHorizontal: 14,
          paddingVertical: 4,
        }}
      >
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            flexDirection: 'row',
          }}
        >
          <View style={{ flex: 1, backgroundColor: me.hex }} />
          <View style={{ flex: 1, backgroundColor: theirs.hex }} />
        </View>
        <Text
          variant="num"
          numberOfLines={1}
          style={[VALUE, { color: inkOver(me.hex, theirs.hex) }]}
        >
          {value}
        </Text>
      </View>
      <Text variant="note" tone="muted">
        {label}
      </Text>
    </View>
  );
}

/**
 * Días juntos y racha, sin tarjeta. Los días y el ícono de compartir son un solo botón: los dos
 * abren el festejo (D161). Sin fecha de aniversario, invita a ponerla.
 */
export function DaysRow({ summary }: { summary: HomeSummary }) {
  const { colors, spacing, radius } = useTheme();
  const router = useRouter();
  const { streak } = useStreak();
  const view = streak ? streakView(streak) : null;
  const current = view?.kind === 'streak' ? view.current : 0;

  let days;
  if (summary.state === 'none') {
    days = (
      <View style={{ gap: spacing.sm, alignItems: 'flex-start' }}>
        <Text variant="ui">¿Desde cuándo son ustedes?</Text>
        <Button
          title="Poner nuestra fecha"
          variant="secondary"
          size="sm"
          onPress={() => router.push('/settings/couple')}
        />
      </View>
    );
  } else if (summary.state === 'future') {
    days = (
      <Stat
        value={formatNumber(summary.daysUntil)}
        label={summary.daysUntil === 1 ? 'día para empezar a contar' : 'días para empezar a contar'}
      />
    );
  } else {
    const label = summary.days === 1 ? 'día juntos' : 'días juntos';
    const value = formatNumber(summary.days);
    const special = isSpecialDayCount(summary.days);
    days = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${value} ${label}${special ? ', día especial' : ''}. Festejar y compartir`}
        onPress={() => router.push('/together')}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: 60,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        {special ? (
          <SpecialDays value={value} label={label} />
        ) : (
          <Stat value={value} label={label} />
        )}
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surface2,
          }}
        >
          <Icon name="share" size={24} />
        </View>
      </Pressable>
    );
  }

  const streakLabel = current === 1 ? 'día de racha' : 'días de racha';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.lg }}>
      <View style={{ flexGrow: 1 }}>{days}</View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${formatNumber(current)} ${streakLabel}`}
        accessibilityHint="Abre las preguntas"
        onPress={() => router.navigate('/questions')}
        style={({ pressed }) => ({
          flexGrow: 1,
          minHeight: 60,
          justifyContent: 'center',
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Stat value={formatNumber(current)} label={streakLabel} />
      </Pressable>
    </View>
  );
}
