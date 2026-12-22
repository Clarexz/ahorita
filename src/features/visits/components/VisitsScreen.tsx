import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  LoadingSymbol,
  Notice,
  Screen,
  ScreenHeader,
  StatTile,
  Text,
} from '@/components';
import { useCouple, useToday } from '@/features/couple';
import { daysBetween, formatNumber } from '@/lib/dates';
import { visitLength, visitRangeLabel, visitStats, visitTitle, visitYears } from '@/lib/visits';
import { useTheme } from '@/theme';

import type { VisitRow } from '../api';
import { useVisits, useVisitsRealtime } from '../hooks';
import { VisitCalendar } from './VisitCalendar';
import { useGoodbye } from './useGoodbye';

const daysWord = (n: number) => `${formatNumber(n)} ${n === 1 ? 'día' : 'días'}`;

type Kind = 'now' | 'planned' | 'past';

/** Renglón de una visita: nombre (o fechas), rango, lugar y, según el caso, "Día N", "en N días". */
function VisitCard({
  visit,
  kind,
  today,
  onPress,
  onGoodbye,
}: {
  visit: VisitRow;
  kind: Kind;
  today: string;
  onPress: () => void;
  onGoodbye?: () => void;
}) {
  const { spacing } = useTheme();
  const range = visitRangeLabel(visit);
  const named = !!visit.title?.trim();
  const heading = visitTitle(visit, range);
  let detail: string;
  if (kind === 'now') {
    const day = daysBetween(visit.start_date, today) + 1;
    detail = visit.end_date
      ? `Día ${day} de ${visitLength(visit)}`
      : `Día ${day} · hasta nuevo aviso`;
  } else if (kind === 'planned') {
    const until = daysBetween(today, visit.start_date);
    detail = until === 1 ? 'mañana' : `en ${daysWord(until)}`;
  } else {
    detail = daysWord(visitLength(visit));
  }
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${heading}${named ? `, ${range}` : ''}, ${detail}${visit.place ? `, ${visit.place}` : ''}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <View style={{ flex: 1, gap: spacing.xxs }}>
          <Text variant="h3">{heading}</Text>
          <Text variant="note" tone="muted">
            {named ? `${range} · ${detail}` : detail}
          </Text>
        </View>
        <Icon name="chevron" size={20} />
      </View>
      {visit.place ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
          <Icon name="pin" size={16} />
          <Text variant="ui" style={{ flex: 1 }}>
            {visit.place}
          </Text>
        </View>
      ) : null}
      {visit.note ? (
        <Text variant="body" tone="muted" numberOfLines={3}>
          {visit.note}
        </Text>
      ) : null}
      {onGoodbye ? (
        <View style={{ alignItems: 'flex-start', marginTop: spacing.xs }}>
          <Button title="Ya nos despedimos" variant="secondary" size="sm" onPress={onGoodbye} />
        </View>
      ) : null}
    </Card>
  );
}

/** Pantalla `/visits`: cuánto llevan sin verse, días juntos vs. separados, el año y la lista. */
export function VisitsScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const { couple } = useCouple();
  useVisitsRealtime(couple?.id ?? null);
  const { visits, isLoading, isError, refetch, isRefetching } = useVisits();
  const { today } = useToday();
  const anniversary = couple?.anniversary_date ?? null;
  const stats = useMemo(
    () => visitStats(visits, { start: anniversary, today }),
    [visits, anniversary, today],
  );
  const years = useMemo(() => visitYears(visits, today), [visits, today]);
  const currentYear = Number(today.slice(0, 4));
  const [pickedYear, setPickedYear] = useState<number | null>(null);
  const year = pickedYear && years.includes(pickedYear) ? pickedYear : currentYear;
  const goodbye = useGoodbye(today);

  const planned = useMemo(
    () =>
      visits
        .filter((v) => v.start_date > today)
        .sort((a, b) => (a.start_date < b.start_date ? -1 : 1)),
    [visits, today],
  );
  const currentId = stats.current?.id ?? null;
  const past = useMemo(
    () => visits.filter((v) => v.start_date <= today && v.id !== currentId),
    [visits, today, currentId],
  );

  const create = () => router.push('/visits/edit');
  const edit = (id: string) => router.push({ pathname: '/visits/edit', params: { id } });

  let body;
  if (isLoading) {
    body = (
      <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
        <LoadingSymbol accessibilityLabel="Cargando las visitas" />
      </View>
    );
  } else if (isError) {
    body = (
      <Notice tone="danger" action={{ label: 'Reintentar', onPress: () => void refetch() }}>
        No pudimos abrir las visitas. Revisa tu señal e intenta otra vez.
      </Notice>
    );
  } else {
    body =
      visits.length === 0 ? (
        <View style={{ gap: spacing.lg }}>
          <EmptyState
            face="smitten"
            title="Aquí irá su primera visita"
            body="Planeen la próxima o apunten la que ya vivieron, y vayan llenando el calendario. Cada círculo es un día en persona."
            action={{ label: 'Planear visita', onPress: create }}
          />
        </View>
      ) : (
        <View style={{ gap: spacing.xl }}>
          <View style={{ gap: spacing.xs }}>
            {stats.current ? (
              <>
                <Text variant="h1">Juntos</Text>
                <Text variant="body" tone="muted">
                  Día {daysBetween(stats.current.start_date, today) + 1} de esta visita.
                </Text>
              </>
            ) : stats.daysSinceLast !== null ? (
              <View accessible accessibilityLabel={`${daysWord(stats.daysSinceLast)} sin verse`}>
                <Text variant="display">{formatNumber(stats.daysSinceLast)}</Text>
                <Text variant="h3">
                  {stats.daysSinceLast === 1 ? 'día sin verse' : 'días sin verse'}
                </Text>
              </View>
            ) : null}
          </View>

          {stats.count > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <StatTile
                  value={formatNumber(stats.daysTogether)}
                  label={stats.daysTogether === 1 ? 'día juntos' : 'días juntos'}
                  icon="couple"
                />
                <StatTile
                  value={formatNumber(stats.daysApart)}
                  label={stats.daysApart === 1 ? 'día separados' : 'días separados'}
                  icon="distance"
                />
              </View>
              {stats.pctTogether !== null ? (
                <Text variant="note" tone="muted">
                  {stats.pctTogether}% del tiempo han estado juntos en persona.
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={{ gap: spacing.md }}>
            <Text variant="h3" accessibilityRole="header">
              Su año
            </Text>
            {years.length > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {years.map((y) => (
                  <Chip
                    key={y}
                    label={String(y)}
                    selected={y === year}
                    onPress={() => setPickedYear(y)}
                  />
                ))}
              </View>
            ) : null}
            <VisitCalendar visits={visits} year={year} today={today} />
          </View>

          <Button title="Planear visita" onPress={create} fullWidth />

          {stats.current ? (
            <View style={{ gap: spacing.md }}>
              <Text variant="h3" accessibilityRole="header">
                Ahora
              </Text>
              <VisitCard
                visit={stats.current}
                kind="now"
                today={today}
                onPress={() => edit(stats.current!.id)}
                onGoodbye={
                  stats.current.end_date === null
                    ? () => goodbye.confirm(stats.current!)
                    : undefined
                }
              />
            </View>
          ) : null}

          {planned.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              <Text variant="h3" accessibilityRole="header">
                Planeadas
              </Text>
              {planned.map((v) => (
                <VisitCard
                  key={v.id}
                  visit={v}
                  kind="planned"
                  today={today}
                  onPress={() => edit(v.id)}
                />
              ))}
            </View>
          ) : null}

          {past.length > 0 ? (
            <View style={{ gap: spacing.md }}>
              <Text variant="h3" accessibilityRole="header">
                Todas las visitas
              </Text>
              {past.map((v) => (
                <VisitCard
                  key={v.id}
                  visit={v}
                  kind="past"
                  today={today}
                  onPress={() => edit(v.id)}
                />
              ))}
            </View>
          ) : null}

          {stats.longestVisit !== null ? (
            <View style={{ gap: spacing.md }}>
              <Text variant="h3" accessibilityRole="header">
                En números
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.md }}>
                <StatTile
                  value={formatNumber(stats.longestVisit)}
                  label="días, su visita más larga"
                />
                {stats.longestGap !== null ? (
                  <StatTile
                    value={formatNumber(stats.longestGap)}
                    label="días, su separación más larga"
                  />
                ) : (
                  <View style={{ flex: 1 }} />
                )}
              </View>
              {stats.averageGap !== null ? (
                <View style={{ flexDirection: 'row', gap: spacing.md }}>
                  <StatTile
                    value={formatNumber(stats.averageGap)}
                    label="días entre visitas, en promedio"
                  />
                  <View style={{ flex: 1 }} />
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
      );
  }

  return (
    <Screen scroll refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={{ gap: spacing.xl }}>
        <ScreenHeader
          back
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/memories'))}
          label={
            visits.length === 0
              ? undefined
              : `${visits.length} ${visits.length === 1 ? 'visita' : 'visitas'}`
          }
          title="Nuestras visitas"
          right={
            <IconButton
              name="plus"
              variant="filled"
              accessibilityLabel="Nueva visita"
              onPress={create}
            />
          }
        />
        {body}
      </View>
    </Screen>
  );
}
