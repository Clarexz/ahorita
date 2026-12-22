import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, View } from 'react-native';

import { EmptyState, LoadingSymbol, Screen, Segmented, TopicHeader } from '@/components';
import { useCouple } from '@/features/couple';
import { QuestionRow, useCategories, useCategoryQuestions } from '@/features/questions';
import { filterByAnswer, sortForMe, type AnswerFilter } from '@/lib/questionsView';
import { useTheme } from '@/theme';

const FILTER_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: 'unanswered', label: 'Sin contestar' },
  { value: 'answered', label: 'Contestadas' },
] as const;

export default function CategoryScreen() {
  const { spacing, page, fruit, topicColors } = useTheme();
  const router = useRouter();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { partner } = useCouple();
  const { categories } = useCategories();
  const list = useCategoryQuestions(slug);
  const category = categories.find((c) => c.slug === slug);
  const partnerName = partner?.nickname || partner?.display_name || 'Tu pareja';
  const done = list.questions.filter((q) => q.answered_by_me && q.answered_by_partner).length;
  // Primero las que ya contestó tu pareja y te faltan.
  const sorted = useMemo(() => sortForMe(list.questions), [list.questions]);
  const [filter, setFilter] = useState<AnswerFilter>('all');
  const questions = useMemo(() => filterByAnswer(sorted, filter), [sorted, filter]);

  const header = (
    <View style={{ gap: spacing.xl, paddingBottom: spacing.xl }}>
      <TopicHeader
        topic={slug}
        title={category?.name ?? 'Preguntas'}
        body={category?.description}
        note={
          list.questions.length > 0
            ? `${list.questions.length === 1 ? '1 pregunta' : `${list.questions.length} preguntas`} · ${done} contestadas por los dos`
            : undefined
        }
        emoji={category?.emoji}
        back="Preguntas"
      />
      <View style={{ gap: spacing.xl, paddingHorizontal: page.gutter }}>
        {!list.isLoading && !list.isError && list.questions.length > 0 ? (
          <Segmented
            fullWidth
            accessibilityLabel="Filtrar preguntas"
            options={FILTER_OPTIONS}
            value={filter}
            onChange={setFilter}
          />
        ) : null}
        {list.isLoading ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
            <LoadingSymbol accessibilityLabel="Cargando las preguntas" />
          </View>
        ) : list.isError ? (
          <EmptyState
            face="soSo"
            title="No pudimos abrir esta categoría"
            body="No pudimos conectarnos. Revisa tu internet y vuelve a intentar."
            action={{ label: 'Reintentar', onPress: () => void list.refetch() }}
          />
        ) : null}
      </View>
    </View>
  );

  return (
    <Screen padded={false} topColor={topicColors(slug).bg}>
      <FlashList
        showsVerticalScrollIndicator={false}
        data={questions}
        keyExtractor={(q) => q.id}
        ListHeaderComponent={header}
        ListEmptyComponent={
          list.isLoading || list.isError ? null : list.questions.length > 0 ? (
            <EmptyState
              face="happy"
              title={
                filter === 'unanswered' ? 'Ya contestaste todas' : 'Todavía no contestas ninguna'
              }
              body={
                filter === 'unanswered'
                  ? 'No te falta ninguna de esta categoría.'
                  : 'Las que contestes van a aparecer aquí.'
              }
            />
          ) : (
            <EmptyState
              face="thinking"
              title="Aquí todavía no hay preguntas"
              body="Cuando se agreguen, van a aparecer aquí."
            />
          )
        }
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        ListFooterComponent={<View style={{ height: spacing.xl }} />}
        renderItem={({ item: q }) => (
          <View style={{ paddingHorizontal: page.gutter }}>
            <QuestionRow
              question={q}
              partnerName={partnerName}
              onPress={() => router.push({ pathname: '/question', params: { id: q.id } })}
            />
          </View>
        )}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            tintColor={fruit.me.hex}
            colors={[fruit.me.hex]}
          />
        }
      />
    </Screen>
  );
}
