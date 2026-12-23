import { useRouter } from 'expo-router';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { Button, Icon, RollingNumber, StreakPet, Text } from '@/components';
import { useFruits } from '@/features/couple';
import { useStreak } from '@/features/questions';
import { formatNumber } from '@/lib/dates';
import { FRUITS } from '@/lib/fruits';
import type { HomeSummary } from '@/lib/home';
import { streakView } from '@/lib/questionCopy';
import { isSpecialDayCount } from '@/lib/specialDays';
import { petFace } from '@/lib/streakPet';
import { useTheme } from '@/theme';
import { shade } from '@/widgets/components/svg';

import { useSeenValue } from '../seen';
import { DaysConfetti } from './DaysConfetti';
import { SplitNumber, VALUE, VALUE_MAX_SCALE } from './SplitNumber';

/** Cuánto baja la sombra de las cifras. */
const SHADOW = 2;
/** En pantallas angostas la chispa cede: los números y sus etiquetas van siempre en un renglón. */
const PET = { wide: 52, narrow: 40 };
const NARROW = 350;
/** El número va centrado sobre su etiqueta. */
const CENTERED = { alignItems: 'center', flexShrink: 1 } as const;

/** Un solo renglón: con la letra del sistema muy grande se achica lo necesario en vez de partirse. */
function Label({ children }: { children: string }) {
  return (
    <Text
      variant="note"
      tone="muted"
      numberOfLines={1}
      adjustsFontSizeToFit
      maxFontSizeMultiplier={VALUE_MAX_SCALE}
      style={{ textAlign: 'center' }}
    >
      {children}
    </Text>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={CENTERED}>
      <RollingNumber
        variant="num"
        maxFontSizeMultiplier={VALUE_MAX_SCALE}
        numberOfLines={1}
        style={VALUE}
        value={value}
      />
      <Label>{label}</Label>
    </View>
  );
}

/**
 * El número de un día especial (`isSpecialDayCount`): una sola diagonal lo parte en sus dos frutas, con la sombra tonal de la mascota para que las claras se lean sobre Hueso (D170).
 */
function SpecialDays({ value, label }: { value: string; label: string }) {
  const { me, partner } = useFruits();
  const theirs = partner ?? FRUITS[me.suggested];
  const number = (paint: (hex: string) => string) => (
    <SplitNumber value={value} first={paint(me.hex)} second={paint(theirs.hex)} />
  );
  return (
    <View testID="special-days" style={CENTERED}>
      {/* Dos capas y no `textShadow`: Android no dibuja una sombra sin desenfoque. */}
      <View style={{ paddingBottom: SHADOW, alignItems: 'flex-start' }}>
        <View style={{ position: 'absolute', left: 0, top: SHADOW }}>{number(shade)}</View>
        {number((hex) => hex)}
      </View>
      <Label>{label}</Label>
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
  /** ¿Este renglón está a la vista? Si no, el confeti se detiene y los números esperan para rodar. */
  active?: boolean;
}) {
  const { colors, spacing, radius } = useTheme();
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / Math.min(fontScale, VALUE_MAX_SCALE) < NARROW;
  const { streak } = useStreak();
  const view = streak ? streakView(streak) : null;
  const current = view?.kind === 'streak' ? view.current : 0;
  // Los números esperan con lo último que vieron y ruedan al de hoy cuando el renglón se ve.
  const seenStreak = Number(useSeenValue('streak', streak ? String(current) : null, active) ?? 0);
  const seenDays = useSeenValue(
    'days',
    summary.state === 'counting' ? formatNumber(summary.days) : null,
    active,
  );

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
          justifyContent: 'center',
          gap: spacing.sm,
          minHeight: 60,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        {special && seenDays === value ? (
          <SpecialDays value={value} label={label} />
        ) : (
          <Stat value={seenDays ?? value} label={label} />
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      {/* Si falta lugar cede la racha, que es más corta: los días nunca se cortan. */}
      <View style={{ flexGrow: 1, flexShrink: summary.state === 'counting' ? 0 : 1 }}>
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
          flexShrink: 1,
          minHeight: 60,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: narrow ? spacing.xs : spacing.sm,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <StreakPet
          size={narrow ? PET.narrow : PET.wide}
          days={seenStreak}
          face={petFace(current, streak?.today_done ?? false)}
        />
        <Stat value={formatNumber(seenStreak)} label={streakLabel} />
      </Pressable>
    </View>
  );
}
