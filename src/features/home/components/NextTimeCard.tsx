import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, HalfMoon, LoadingSymbol, Text, WaitPath } from '@/components';
import { useFruits } from '@/features/couple';
import { useCountdowns } from '@/features/events';
import { useMemories } from '@/features/memories';
import type { VisitRow } from '@/features/visits';
import type { Countdown } from '@/lib/events';
import {
  apartNote,
  firstSpecial,
  plannedValue,
  showAfterVisitPrompt,
  specialLine,
  togetherNote,
} from '@/lib/nextTime';
import { FRUITS } from '@/lib/fruits';
import { visitTitle, type VisitPhase } from '@/lib/visits';
import { waitPath } from '@/lib/waitPath';
import type { WaitProgress } from '@/lib/waitProgress';
import { useTheme } from '@/theme';

import { useDismissedVisits } from '../afterVisit';
import { shortDate } from '../format';

export type AfterVisit = {
  /** "💋 Vacaciones y besitos". */
  title: string;
  onSave: () => void;
  onDismiss: () => void;
};

type ViewProps = {
  /** En qué momento están; null se trata como "separados sin visitas". */
  phase: VisitPhase<VisitRow> | null;
  /** La próxima fecha especial (aniversario, mesario…) para la línea secundaria. */
  special?: Countdown | null;
  /** Avance de la espera (la regla única de `waitProgress`) en la fase planeada. */
  wait?: WaitProgress | null;
  /** Bloque "¿Cómo les fue?" justo después de una visita. */
  afterVisit?: AfterVisit | null;
  loading?: boolean;
  onOpenVisits: () => void;
  onOpenSpecial: () => void;
  onPlan: () => void;
};

/** La tarjeta de Inicio y sus tres momentos: esperando una visita, juntos y separados. */
export function NextTimeCardView({
  phase,
  special = null,
  wait = null,
  afterVisit = null,
  loading = false,
  onOpenVisits,
  onOpenSpecial,
  onPlan,
}: ViewProps) {
  const { spacing, colors } = useTheme();
  const fruits = useFruits();
  const partnerFruit = fruits.partner ?? FRUITS[fruits.me.suggested];

  if (loading) {
    return (
      <Card style={{ minHeight: 120, alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSymbol size={32} accessibilityLabel="Cargando la próxima visita" />
      </Card>
    );
  }

  const specialRow = special ? (
    <Pressable
      onPress={onOpenSpecial}
      accessibilityRole="button"
      accessibilityLabel={`${specialLine(special)}. Ver cuentas regresivas`}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: 'center',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text variant="note" tone="muted">
        {specialLine(special)}
      </Text>
    </Pressable>
  ) : null;

  const header = (label: string, progress: number, animated: boolean) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <HalfMoon
        animated={animated}
        width={56}
        progress={progress}
        me={fruits.me}
        partner={partnerFruit}
      />
    </View>
  );

  let card;
  if (phase?.phase === 'planned') {
    const { visit, daysUntil } = phase;
    const title = visitTitle(visit, 'Su próxima visita');
    const path = wait ? waitPath(wait, visit.start_date.slice(0, 10)) : null;
    const where = [shortDate(visit.start_date.slice(0, 10)), visit.place?.trim()]
      .filter(Boolean)
      .join(' · ');
    card = (
      <Card
        style={{ padding: 20, gap: spacing.xxs }}
        onPress={onOpenVisits}
        accessibilityLabel={`Próxima visita, ${title}: ${daysUntil <= 0 ? 'es hoy' : daysUntil === 1 ? 'es mañana' : `faltan ${daysUntil} días`}. ${where}. Toca para ver las visitas.`}
      >
        {header('Próxima visita', wait ? wait.progress : 0, true)}
        <Text variant="h3" numberOfLines={2} style={{ marginTop: spacing.xs }}>
          {title}
        </Text>
        {daysUntil > 0 ? <Text variant="h3">Faltan</Text> : null}
        <Text variant="display">{plannedValue(daysUntil)}</Text>
        <Text variant="note" tone="muted" numberOfLines={2}>
          {where}
        </Text>
        {path ? (
          <View style={{ marginTop: spacing.sm }}>
            <WaitPath path={path} me={fruits.me} partner={partnerFruit} />
          </View>
        ) : null}
        {specialRow}
      </Card>
    );
  } else if (phase?.phase === 'together') {
    const { visit, day, totalDays, daysLeft } = phase;
    const title = visitTitle(visit, 'Su visita');
    const note = togetherNote(totalDays, daysLeft);
    card = (
      <Card
        style={{ padding: 20, gap: spacing.xxs }}
        onPress={onOpenVisits}
        accessibilityLabel={`Juntos, ${title}: día ${day}. ${note}. Toca para ver las visitas.`}
      >
        {header('Juntos', 1, true)}
        <Text variant="h3" numberOfLines={2} style={{ marginTop: spacing.xs }}>
          {title}
        </Text>
        <Text variant="display">{`Día ${day}`}</Text>
        <Text variant="note" tone="muted">
          {note}
        </Text>
      </Card>
    );
  } else {
    const daysSince = phase?.phase === 'apart' ? phase.daysSince : null;
    card = (
      <Card style={{ padding: 20, gap: spacing.xxs }}>
        {header('La próxima vez', 0, false)}
        <Text variant="h3" style={{ marginTop: spacing.xs }}>
          ¿Cuándo se vuelven a ver?
        </Text>
        <Text variant="note" tone="muted">
          {apartNote(daysSince)}
        </Text>
        <View style={{ alignItems: 'flex-start', marginTop: spacing.sm }}>
          <Button title="Planear visita" variant="secondary" size="sm" onPress={onPlan} />
        </View>
        {specialRow}
      </Card>
    );
  }

  if (!afterVisit) return card;
  return (
    <View style={{ gap: spacing.sm }}>
      {card}
      <Card style={{ padding: 16, gap: spacing.xs, backgroundColor: colors.surface2 }}>
        <Text variant="bodyStrong">{`¿Cómo les fue en ${afterVisit.title}?`}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
          <Button title="Guardar la memoria" size="sm" onPress={afterVisit.onSave} />
          <Button title="Ahora no" variant="ghost" size="sm" onPress={afterVisit.onDismiss} />
        </View>
      </Card>
    </View>
  );
}

/** Conectada a las visitas y las cuentas regresivas de la pareja. */
export function NextTimeCard() {
  const router = useRouter();
  const { phase, justEnded, countdowns, featuredWait, visitWait, isLoading } = useCountdowns();
  const { memories } = useMemories();
  const dismissed = useDismissedVisits();

  const visible =
    dismissed.ready &&
    showAfterVisitPrompt(
      justEnded,
      dismissed.ids,
      memories.map((m) => m.happened_on),
    );
  const afterVisit: AfterVisit | null =
    justEnded && visible
      ? {
          title: visitTitle(justEnded, 'su visita'),
          onSave: () =>
            router.push({ pathname: '/memory/edit', params: { date: justEnded.start_date } }),
          onDismiss: () => dismissed.dismiss(justEnded.id),
        }
      : null;

  return (
    <NextTimeCardView
      phase={phase}
      special={firstSpecial(countdowns ?? [])}
      wait={phase?.phase === 'planned' ? (visitWait ?? featuredWait ?? null) : null}
      afterVisit={afterVisit}
      loading={isLoading}
      onOpenVisits={() => router.push('/visits')}
      onOpenSpecial={() => router.push('/events')}
      onPlan={() => router.push('/visits/edit')}
    />
  );
}
