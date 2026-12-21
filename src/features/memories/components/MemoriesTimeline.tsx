import { FlashList } from '@shopify/flash-list';
import { useMemo, type ReactElement, type ReactNode } from 'react';
import { View, type RefreshControlProps } from 'react-native';

import { Button, Text } from '@/components';
import { useToday } from '@/features/couple';
import { useVisits, type VisitRow } from '@/features/visits';
import { chapterRows, memoryCountLabel, type ChapterRow } from '@/lib/memories';
import { visitRangeLabel, visitTitle } from '@/lib/visits';
import { useTheme } from '@/theme';

import { useAuthorFruit } from '../authorFruit';
import type { Memory } from '../api';
import { useMemoryPhotoUrls } from '../hooks';
import { MemoryCard } from './MemoryCard';

type Props = {
  memories: Memory[];
  onOpen: (id: string) => void;
  /** Agregar una memoria a una visita que aún no tiene (recibe el inicio de la visita). */
  onAddToVisit?: (date: string) => void;
  /** Todo lo que va arriba de las memorias (título, resumen de visitas, selector). */
  header: ReactElement;
  /** Lo que va debajo: estados de carga/error/vacío o el mapa (con `memories` vacío). */
  footer?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
};

/**
 * Diario virtualizado (FlashList): agrupado por mes; la memoria más reciente grande y las demás en
 * rejilla de 2 (DISENO §8). Las URLs de las portadas se piden en un solo lote para toda la lista.
 */
export function MemoriesTimeline({
  memories,
  onOpen,
  onAddToVisit,
  header,
  footer,
  refreshControl,
}: Props) {
  const { spacing } = useTheme();
  const fruitOf = useAuthorFruit();
  const { today } = useToday();
  const currentYear = Number(today.slice(0, 4)) || null;
  const { visits } = useVisits();
  // Sin memorias a la vista (mapa, carga, vacío) tampoco hay capítulos.
  const rows = useMemo(
    () => (memories.length === 0 ? [] : chapterRows(memories, visits, today, currentYear)),
    [memories, visits, today, currentYear],
  );
  const paths = useMemo(
    () => memories.flatMap((m) => (m.photos[0] ? [m.photos[0].thumb_path] : [])),
    [memories],
  );
  const { urls } = useMemoryPhotoUrls(paths);
  const urlOf = (m: Memory) => (m.photos[0] ? urls[m.photos[0].thumb_path] : undefined);

  const renderRow = ({ item: row }: { item: ChapterRow<Memory, VisitRow> }) => {
    if (row.kind === 'month') {
      return (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            paddingTop: row.first ? 0 : spacing.xl - spacing.lg,
            paddingBottom: spacing.lg,
          }}
        >
          <Text variant="h3" accessibilityRole="header">
            {row.title}
          </Text>
          <Text variant="note" tone="muted">
            {memoryCountLabel(row.count)}
          </Text>
        </View>
      );
    }
    if (row.kind === 'chapter') {
      const place = row.visit.place?.trim();
      const range = visitRangeLabel(row.visit);
      return (
        <View
          style={{
            gap: spacing.xs,
            paddingTop: row.first ? 0 : spacing.xl - spacing.lg,
            paddingBottom: spacing.lg,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
            }}
          >
            <Text variant="h3" accessibilityRole="header" style={{ flex: 1 }}>
              {visitTitle(row.visit, range)}
            </Text>
            {row.count > 0 ? (
              <Text variant="note" tone="muted">
                {memoryCountLabel(row.count)}
              </Text>
            ) : null}
          </View>
          <Text variant="note" tone="muted">
            {place ? `${range} · ${place}` : range}
          </Text>
          {row.count === 0 && onAddToVisit ? (
            <View style={{ alignItems: 'flex-start' }}>
              <Button
                title="Agregar una memoria"
                variant="ghost"
                icon="plus"
                onPress={() => onAddToVisit(row.visit.start_date.slice(0, 10))}
              />
            </View>
          ) : null}
        </View>
      );
    }
    if (row.kind === 'featured') {
      return (
        <View style={{ paddingBottom: spacing.lg }}>
          <MemoryCard
            memory={row.memory}
            size="featured"
            url={urlOf(row.memory)}
            fruit={fruitOf(row.memory.created_by)}
            onPress={() => onOpen(row.memory.id)}
          />
        </View>
      );
    }
    // `grid` (sueltas) y `chapterGrid` (dentro de un capítulo) se pintan igual.
    return (
      <View style={{ flexDirection: 'row', gap: spacing.lg, paddingBottom: spacing.lg }}>
        {row.memories.map((m) => (
          <View key={m.id} style={{ flex: 1 }}>
            <MemoryCard
              memory={m}
              size="grid"
              url={urlOf(m)}
              fruit={fruitOf(m.created_by)}
              onPress={() => onOpen(m.id)}
            />
          </View>
        ))}
        {row.memories.length === 1 ? <View style={{ flex: 1 }} /> : null}
      </View>
    );
  };

  return (
    <FlashList
      data={rows}
      keyExtractor={(row) => row.key}
      getItemType={(row) => row.kind}
      renderItem={renderRow}
      ListHeaderComponent={
        <View style={{ gap: spacing.xl, paddingBottom: spacing.xl }}>{header}</View>
      }
      ListFooterComponent={footer ? <View>{footer}</View> : null}
      refreshControl={refreshControl}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    />
  );
}
