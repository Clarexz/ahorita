import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Mascot, Notice, Screen, SoftAskNote } from '@/components';
import { useCouple, useFruits, useToday } from '@/features/couple';
import { isLocationSupported, useDistance } from '@/features/distance';
import { EventsEvents, useCountdowns } from '@/features/events';
import {
  AfterVisitNote,
  DaysRow,
  HomeBubble,
  HomeHeader,
  HomeHeroBlock,
  HomeQuestionCard,
  HomeRows,
  questionStage,
  shortDate,
  useInView,
  useNight,
  useQuestionPulse,
  useScreenActive,
  useSeenValue,
  type HomeRow,
} from '@/features/home';
import { useLists, useListsRealtime } from '@/features/lists';
import { LOVE_QUIZ, useLoveLanguages } from '@/features/love-languages';
import { useOnThisDay } from '@/features/memories';
import { MoodSheet, useMoodRealtime, useMoods } from '@/features/mood';
import { usePushSoftAsk } from '@/features/notifications';
import { PendingForMeCard, useDailyQuestion, useStreak } from '@/features/questions';
import { groupActive, useActiveStories } from '@/features/stories';
import { useCelebrations } from '@/features/together';
import { UpdateNotice } from '@/features/updates';
import { FRUITS } from '@/lib/fruits';
import { haptic } from '@/lib/haptics';
import { homeSummary } from '@/lib/home';
import {
  distanceRowValue,
  homeHero,
  listsRowValue,
  loveRowValue,
  phaseGap,
  specialRow,
} from '@/lib/homeView';
import { homeLoveLanguages } from '@/lib/loveLanguages';
import { faceForMood, questionMarks, type MascotFaceKey } from '@/lib/mascot';
import { memoryCountLabel } from '@/lib/memories';
import { moodLabel } from '@/lib/mood';
import { firstSpecial } from '@/lib/nextTime';
import { useTheme } from '@/theme';

/** La hoja del mood termina de bajar antes de que tu mitad actúe: si no, no se vería. */
const AFTER_SHEET_MS = 260;

/** Una reacción de la mascota: `n` sube con cada una; `as` es lo que actúa (sin él, su mood). */
type Act = { n: number; as?: MascotFaceKey };
const next = (as?: MascotFaceKey) => (a: Act) => ({ n: a.n + 1, as });

export default function HomeScreen() {
  const { spacing } = useTheme();
  const router = useRouter();
  const active = useScreenActive();
  const { couple, me, partner, refetch: refetchCouple } = useCouple();
  const { today } = useToday();
  const fruits = useFruits();
  const { latestByUser, isLoading, isError, refetch: refetchMoods } = useMoods();
  const { stories, refetch: refetchStories } = useActiveStories();
  const softAsk = usePushSoftAsk();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [myAct, setMyAct] = useState<Act>({ n: 0 });
  const [partnerAct, setPartnerAct] = useState<Act>({ n: 0 });
  const reactPartner = () => setPartnerAct(next());
  const night = useNight();

  // La pregunta de hoy: brinca quien ya contestó y, cuando ya están los dos, los dos.
  const { card } = useDailyQuestion();
  const stage = questionStage(card);
  const marks = questionMarks({
    me: stage === 'mine' || stage === 'both',
    partner: stage === 'partner' || stage === 'both',
  });
  useQuestionPulse(card, active, (now) => {
    setPartnerAct(next('happy'));
    if (now === 'both') setMyAct(next('happy'));
  });

  // Llega un mood nuevo de tu pareja: su mitad lo actúa.
  useMoodRealtime(couple?.id ?? null, () => {
    reactPartner();
    haptic.light();
  });

  const reactTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (reactTimer.current) clearTimeout(reactTimer.current);
    },
    [],
  );
  const reactMine = () => {
    if (reactTimer.current) clearTimeout(reactTimer.current);
    reactTimer.current = setTimeout(() => setMyAct(next()), AFTER_SHEET_MS);
  };

  const anniversary = couple?.anniversary_date ?? null;
  const summary = useMemo(() => homeSummary(anniversary, today), [anniversary, today]);
  const {
    phase,
    justEnded,
    countdowns,
    visits,
    isLoading: visitsLoading,
    refetch: refetchEvents,
  } = useCountdowns();
  const hero = homeHero(phase, shortDate);
  const seenHero = useSeenValue(
    'hero',
    visitsLoading || !hero.before ? null : hero.value,
    active && !sheetOpen,
  );
  const daysRow = useInView();
  // Fuera de la vista la mascota y el confeti se detienen: no gastan batería mientras leen lo de abajo.
  const mascot = useInView(true);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    daysRow.onScroll(e);
    mascot.onScroll(e);
  };
  const { streak, isLoading: streakLoading } = useStreak();
  // Se contestó hoy, pero la pregunta aún no llega completa: "Ya están los dos" va antes que el récord.
  const cardBehind = !!streak?.today_done && !!card && stage !== 'both';
  useCelebrations({
    coupleId: couple?.id ?? null,
    anniversary,
    today,
    visits,
    streak,
    ready: active && !sheetOpen && !visitsLoading && !streakLoading && !cardBehind,
  });

  const { lists, refetch: refetchLists } = useLists();
  useListsRealtime();
  const { overview: loveOverview, refetch: refetchLove } = useLoveLanguages();
  const distance = useDistance();
  const { refetch: refetchDistance } = distance;
  const showDistance = distance.kind !== 'none' || isLocationSupported();
  const { items: onThisDay } = useOnThisDay();
  const partnerName = partner?.nickname || partner?.display_name || 'Tu pareja';

  const myMood = (me && latestByUser[me.id]) || null;
  const partnerMood = (partner && latestByUser[partner.id]) || null;
  const groups = groupActive(stories, me?.id, partner?.id);
  const partnerFruit = fruits.partner ?? FRUITS[fruits.me.suggested];

  const openStories = (userId: string) =>
    router.push({ pathname: '/story/view', params: { user: userId } });
  const openSheet = () => setSheetOpen(true);
  const greet = () => {
    haptic.light();
    reactPartner();
  };

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        refetchCouple(),
        refetchMoods(),
        refetchEvents(),
        refetchStories(),
        refetchLists(),
        refetchLove(),
        refetchDistance(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [
    refetchCouple,
    refetchMoods,
    refetchEvents,
    refetchStories,
    refetchLists,
    refetchLove,
    refetchDistance,
  ]);

  const memory = onThisDay[0]?.memory;
  const special = firstSpecial(countdowns ?? []);
  const rows: HomeRow[] = [];
  if (showDistance) {
    rows.push({
      key: 'distance',
      label: 'Distancia',
      value: distance.isLoading
        ? undefined
        : distanceRowValue(
            distance.isError ? { ...distance, kind: 'none' } : distance,
            partnerName,
          ),
      onPress: () => router.push('/distance'),
    });
  }
  if (memory) {
    rows.push({
      key: 'on-this-day',
      label: 'Un día como hoy',
      value: onThisDay.length === 1 ? memory.title : memoryCountLabel(onThisDay.length),
      onPress: () => router.push({ pathname: '/memory/[id]', params: { id: memory.id } }),
    });
  }
  rows.push(
    {
      key: 'lists',
      label: 'Listas',
      value: listsRowValue(lists),
      onPress: () => router.push('/lists'),
    },
    { key: 'moods', label: 'Cómo han andado', onPress: () => router.push('/moods') },
    {
      key: 'love',
      label: 'Lenguajes del amor',
      value: loveRowValue(homeLoveLanguages(loveOverview, LOVE_QUIZ.languages), partnerName),
      onPress: () => router.push('/love-languages'),
    },
  );
  if (special) {
    rows.push({ key: 'special', ...specialRow(special), onPress: () => router.push('/events') });
  }

  const myFace = faceForMood(myMood?.emoji);
  const partnerFace = faceForMood(partnerMood?.emoji);
  /** Lo que dice el lector de pantalla de una mitad: mood, si duerme y si ya contestó. */
  const describe = (emoji: string | undefined, asleep: boolean, answered: boolean) =>
    [
      (emoji && moodLabel(emoji)) || 'sin mood',
      asleep ? 'durmiendo' : null,
      answered ? 'ya contestó la pregunta de hoy' : null,
    ]
      .filter(Boolean)
      .join(', ');

  return (
    <Screen scroll refreshing={refreshing} onRefresh={refresh} onScroll={onScroll}>
      <EventsEvents />
      <View style={{ gap: 20 }}>
        <HomeHeader date={shortDate(today)} />

        <UpdateNotice />

        <HomeHeroBlock
          hero={hero}
          shown={seenHero ?? undefined}
          loading={visitsLoading}
          onOpenVisits={() => router.push('/visits')}
          onPlan={() => router.push('/visits/edit')}
        />

        <View style={{ gap: 14 }} onLayout={mascot.onLayout}>
          {/* Aire para lo que brinca y lo que sale de la mascota: no tapa la cuenta. */}
          <View style={{ paddingTop: 34 }}>
            <Mascot
              active={active && mascot.inView}
              gap={phaseGap(phase)}
              me={{
                fruit: fruits.me,
                face: night.me ? 'asleep' : myFace,
                actAs: myAct.as ?? myFace,
                react: myAct.n,
                mark: marks.me,
                onPress: openSheet,
                accessibilityLabel: `Tu mitad, ${describe(myMood?.emoji, night.me, !!marks.me)}`,
                accessibilityHint: 'Abre el selector de mood',
              }}
              partner={{
                fruit: partnerFruit,
                face: night.partner ? 'asleep' : partnerFace,
                actAs: partnerAct.as ?? partnerFace,
                react: partnerAct.n,
                mark: marks.partner,
                onPress: greet,
                accessibilityLabel: `La mitad de ${partnerName}, ${describe(partnerMood?.emoji, night.partner, !!marks.partner)}`,
                accessibilityHint: 'Actúa su mood',
              }}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
            <HomeBubble
              mine
              profile={me}
              name="Tú"
              fruit={fruits.me}
              mood={myMood}
              loading={isLoading}
              onPress={openSheet}
              onPressAvatar={() =>
                groups.mine.length > 0 && me ? openStories(me.id) : router.push('/stories')
              }
            />
            <HomeBubble
              profile={partner}
              name={partnerName}
              fruit={partnerFruit}
              mood={partnerMood}
              loading={isLoading}
              newStory={groups.partnerUnseen > 0}
              onPress={greet}
              onPressAvatar={
                partner && groups.partner.length > 0 ? () => openStories(partner.id) : undefined
              }
            />
          </View>
          {isError ? (
            <Notice tone="danger">
              No pudimos traer los moods. Desliza hacia abajo para reintentar.
            </Notice>
          ) : null}
        </View>

        <AfterVisitNote visit={justEnded} />

        <HomeQuestionCard />
        <PendingForMeCard partnerName={partnerName} variant="compact" />
        {softAsk.visible ? (
          <SoftAskNote
            partnerName={partner?.nickname || partner?.display_name}
            onAccept={() => void softAsk.accept()}
            onDismiss={softAsk.dismiss}
          />
        ) : null}

        <View onLayout={daysRow.onLayout}>
          <DaysRow summary={summary} active={active && daysRow.inView} />
        </View>

        <HomeRows rows={rows} />
      </View>
      <MoodSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        current={myMood}
        partnerName={partnerName}
        onShared={reactMine}
      />
    </Screen>
  );
}
