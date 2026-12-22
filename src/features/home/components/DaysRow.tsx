import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Icon, Text } from '@/components';
import { useFruits } from '@/features/couple';
import { useStreak } from '@/features/questions';
import { formatNumber } from '@/lib/dates';
import { FRUITS } from '@/lib/fruits';
import type { HomeSummary } from '@/lib/home';
import { streakView } from '@/lib/questionCopy';
import { isSpecialDayCount } from '@/lib/specialDays';
import { useTheme } from '@/theme';
import { shade } from '@/widgets/components/svg';

import { DaysConfetti } from './DaysConfetti';
import { SplitDigit } from './SplitDigit';

const VALUE = { fontSize: 36, lineHeight: 40 };
/** Cuánto baja la sombra de las cifras. */
const SHADOW = 2;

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
 * El número de un día especial (`isSpecialDayCount`): cada cifra lleva sus dos frutas, partida en
 * diagonal, con la sombra tonal de la mascota para que las claras se lean sobre Hueso (D170).
 */
function SpecialDays({ value, label }: { value: string; label: string }) {
  const { me, partner } = useFruits();
  const theirs = partner ?? FRUITS[me.suggested];
  const digits = (paint: (hex: string) => string) => (
    <View style={{ flexDirection: 'row' }}>
      {[...value].map((d, i) => (
        <SplitDigit key={i} digit={d} first={paint(me.hex)} second={paint(theirs.hex)} />
      ))}
    </View>
  );
  return (
    <View testID="special-days">
      {/* Dos capas y no `textShadow`: Android no dibuja una sombra sin desenfoque. */}
      <View style={{ paddingBottom: SHADOW, alignItems: 'flex-start' }}>
        <View style={{ position: 'absolute', left: 0, top: SHADOW }}>{digits(shade)}</View>
        {digits((hex) => hex)}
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
export function DaysRow({
  summary,
  active = true,
}: {
  summary: HomeSummary;
  /** ¿Se está viendo Inicio? En falso, el confeti se detiene. */
  active?: boolean;
}) {
  const { colors, spacing, radius } = useTheme();
  const router = useRouter();
  const { streak } = useStreak();
  const view = streak ? streakView(streak) : null;
  const current = view?.kind === 'streak' ? view.current : 0;

  const special = summary.state === 'counting' && isSpecialDayCount(summary.days);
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
      <View style={{ flexGrow: 1 }}>
        {special ? <DaysConfetti active={active} /> : null}
        {days}
      </View>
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
