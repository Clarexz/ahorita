import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import {
  KeyboardAwareScrollView,
  useReanimatedKeyboardAnimation,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AnswerCard,
  AnswerCurtain,
  Button,
  Chip,
  FruitDot,
  Icon,
  Input,
  Notice,
  RollingNumber,
  Sheet,
  StreakPet,
  Text,
} from '@/components';
import { useToast } from '@/components/Toast';
import { useCouple, useToday } from '@/features/couple';
import type { AudioDraft } from '@/lib/audio';
import { errorMessage } from '@/lib/errors';
import type { Fruit } from '@/lib/fruits';
import { nudgeCountText } from '@/lib/nudges';
import { haptic } from '@/lib/haptics';
import { sameChoice } from '@/lib/questionCopy';
import { answerDisplay, streakDaysLabel } from '@/lib/questionsView';
import { petFace } from '@/lib/streakPet';
import {
  ANSWER_MAX_LENGTH,
  cardState,
  CHOICE_NOTE_MAX_LENGTH,
  OTHER_CHOICE,
  validateAnswerInput,
  type AnswerInfo,
  type QuestionCard,
  type QuestionInfo,
} from '@/lib/questions';
import { useTheme } from '@/theme';

import { useCelebrationStore } from '../celebration';
import { useDeleteAnswer, useQuestionNudge, useStreak, useSubmitAnswer } from '../hooks';
import { AnswerAudio } from './AnswerAudio';
import { AUDIO_RECORDING_SUPPORTED, AudioRecorderField } from './AudioRecorderField';
import { CommentComposer, CommentList } from './CommentThread';
import { PackNext } from './PackNext';
import { QuestionFeedback } from './QuestionFeedback';
import { StreakChip } from './StreakChip';
import { usePairFruits } from './usePairFruits';

const LONG_QUESTION_CHARS = 140;
/** Lo que necesita la cortina para verse (su carita). */
const CURTAIN_ROOM = 264;
/** Aire entre que se abre la cortina y que la chispa crece. */
const GROW_DELAY_MS = 500;

type AnswerValue = { text: string | null; choice: number | null; audio: AudioDraft | null };

/** Audio de una respuesta guardada (si lo tiene), para el `AnswerCard`. */
function answerAudio(answer: AnswerInfo, label: string, onFruit?: Fruit) {
  if (!answer.audio_path || !answer.audio_ms) return undefined;
  return (
    <AnswerAudio
      path={answer.audio_path}
      durationMs={answer.audio_ms}
      label={label}
      onFruit={onFruit}
    />
  );
}

type FormProps = {
  question: QuestionInfo;
  initial: AnswerInfo | null;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (value: AnswerValue) => void;
  onCancel?: () => void;
};

/** Formulario de respuesta: tu `Input` con foco en tu fruta, u opciones para elegir. */
function AnswerForm({ question, initial, submitting, submitLabel, onSubmit, onCancel }: FormProps) {
  const { colors, spacing, radius, fruit } = useTheme();
  const isChoice = question.type === 'choice';
  const [text, setText] = useState(
    !isChoice || initial?.choice === OTHER_CHOICE ? (initial?.text ?? '') : '',
  );
  const [choice, setChoice] = useState<number | null>(initial?.choice ?? null);
  const [audio, setAudio] = useState<AudioDraft | null>(
    !isChoice && initial?.audio_path && initial.audio_ms
      ? { kind: 'existing', path: initial.audio_path, ms: initial.audio_ms }
      : null,
  );
  const [recording, setRecording] = useState(false);
  const isOther = isChoice && choice === OTHER_CHOICE;
  // Respuestas viejas con opción + nota: la nota ya no se edita, pero se conserva tal cual.
  const legacyNote = isChoice && initial && initial.choice !== OTHER_CHOICE ? initial.text : null;
  const showInput = !isChoice || isOther;
  const max = isChoice ? CHOICE_NOTE_MAX_LENGTH : ANSWER_MAX_LENGTH;
  const length = Array.from(text).length;
  const over = length - max;
  const validation = validateAnswerInput(question, {
    text: !isChoice || isOther ? text : legacyNote,
    choice,
    hasAudio: !isChoice && !!audio,
  });

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <FruitDot fruit={fruit.me} />
        <Text variant="ui">Tú</Text>
      </View>
      {isChoice ? (
        <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
          {[
            ...(question.options ?? []).map((option, i) => ({ option, value: i })),
            { option: 'Otra', value: OTHER_CHOICE },
          ].map(({ option, value }) => {
            const selected = choice === value;
            return (
              <Pressable
                key={value}
                onPress={() => {
                  haptic.light();
                  setChoice(value);
                }}
                accessibilityRole="radio"
                accessibilityLabel={option}
                accessibilityState={{ selected }}
                style={{
                  minHeight: 52,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.sm,
                  paddingVertical: spacing.sm,
                  paddingHorizontal: spacing.lg,
                  backgroundColor: colors.surface,
                  borderRadius: radius.md,
                  borderWidth: 2,
                  borderColor: selected ? fruit.me.hex : 'transparent',
                }}
              >
                <Text variant={selected ? 'bodyStrong' : 'body'} style={{ flex: 1 }}>
                  {option}
                </Text>
                {selected ? <Icon name="check" size={20} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {showInput ? (
        <>
          <Input
            variant="multiline"
            label={isChoice ? 'Escribe tu opción' : undefined}
            accessibilityLabel={isChoice ? 'Tu opción' : 'Tu respuesta'}
            value={text}
            onChangeText={setText}
            placeholder={isChoice ? undefined : 'Escribe con calma, aquí nadie te apura.'}
            error={
              over > 0 ? `Te pasaste por ${over} ${over === 1 ? 'letra' : 'letras'}.` : undefined
            }
          />
          {length > max * 0.8 ? (
            <Text
              variant="note"
              tone={over > 0 ? 'danger' : 'muted'}
              style={{ alignSelf: 'flex-end' }}
              accessibilityLabel={`${length} de ${max} caracteres`}
            >
              {length}/{max}
            </Text>
          ) : null}
        </>
      ) : null}
      {!isChoice && (AUDIO_RECORDING_SUPPORTED || audio) ? (
        AUDIO_RECORDING_SUPPORTED ? (
          <AudioRecorderField
            value={audio}
            onChange={setAudio}
            disabled={submitting}
            onBusyChange={setRecording}
          />
        ) : audio?.kind === 'existing' ? (
          <AnswerAudio path={audio.path} durationMs={audio.ms} label="Tu audio" />
        ) : null
      ) : null}
      <Button
        title={submitLabel}
        fullWidth
        disabled={!validation.ok || recording}
        loading={submitting}
        onPress={() => {
          if (validation.ok) onSubmit({ ...validation.value, audio: isChoice ? null : audio });
        }}
      />
      {onCancel ? <Button title="Cancelar" variant="ghost" fullWidth onPress={onCancel} /> : null}
    </View>
  );
}

/**
 * Contenido de la pantalla de una pregunta (DISENO §8): contestar, ver a tu pareja y comentar.
 * `pack` (slug del tema) activa "Siguiente del tema" una vez contestada.
 */
export function QuestionView({ card, pack }: { card: QuestionCard; pack?: string }) {
  const { spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { me, partner } = useCouple();
  const { today, timeZone } = useToday();
  const fruits = usePairFruits();
  const submit = useSubmitAnswer();
  const remove = useDeleteAnswer();
  const { streak } = useStreak();
  const claim = useCelebrationStore((s) => s.claim);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { question, mine } = card;
  const partnerName = partner?.nickname || partner?.display_name || 'Tu pareja';
  const showForm = !mine || editing;
  const long = Array.from(question.text).length > LONG_QUESTION_CHARS;
  const nudge = useQuestionNudge(question.id);
  const nudgeText = nudgeCountText(nudge.count, partnerName);

  // La cortina corre una vez, cuando la tarjeta pasa a "contestada por los dos" estando aquí:
  // nunca al abrir una ya completa ni al editar. Se decide al pintar, no en un efecto, para que
  // las respuestas no se asomen ni un cuadro.
  const complete = cardState(card) === 'both';
  const [wasComplete, setWasComplete] = useState(complete);
  const [curtain, setCurtain] = useState<'closing' | 'covered' | null>(null);
  if (complete !== wasComplete) {
    setWasComplete(complete);
    setCurtain(complete && !editing ? 'closing' : null);
  }
  const revealed = complete && curtain !== 'closing';
  const onCovered = useCallback(() => setCurtain((c) => (c ? 'covered' : c)), []);
  const onCurtainDone = useCallback(() => setCurtain(null), []);

  useFocusEffect(useCallback(() => claim(question.id), [claim, question.id]));

  // Al cerrarse la cortina, las tarjetas tienen que estar a la vista.
  const cardsY = useRef(0);
  const viewHeight = useRef(0);
  const running = curtain !== null;
  useEffect(() => {
    if (!running) return;
    Keyboard.dismiss();
    const timer = setTimeout(() => {
      const y = cardsY.current;
      const fits = y + CURTAIN_ROOM <= viewHeight.current;
      scrollRef.current?.scrollTo?.({ y: fits ? 0 : Math.max(0, y - spacing.lg), animated: true });
    }, 50);
    return () => clearTimeout(timer);
  }, [running, spacing.lg]);

  // La racha grande sale con las dos respuestas de hoy; entonces sobra el chip de arriba.
  const streakDays = card.day && streak && streak.current > 0 ? streak.current : 0;
  const bigStreak = streakDays > 0 && complete && card.day === today;
  // Al abrirse la cortina la chispa sale con los días de ayer y crece a los de hoy a la vista.
  const [grown, setGrown] = useState(complete);
  // Con la de ayer por recuperar, la de hoy todavía no suma; sin la racha nueva, sigue la de ayer.
  const added = !!streak?.today_done && !streak.repair_day;
  const petDays = !grown && added ? streakDays - 1 : streakDays;
  const growing = !grown && bigStreak && added && curtain === null;
  useEffect(() => {
    if (!growing) return;
    const timer = setTimeout(() => setGrown(true), GROW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [growing]);

  const onSubmit = async (value: AnswerValue) => {
    try {
      const result = await submit.mutateAsync({ question, ...value });
      setEditing(false);
      // Si con esto se abren las dos, la háptica la pone la cortina al abrirse.
      if (editing || !result.card.partner_answered) haptic.light();
    } catch (e) {
      toast.show({ message: errorMessage(e), tone: 'danger' });
    }
  };

  const onDelete = async () => {
    setDeleteError(null);
    try {
      await remove.mutateAsync(question.id);
      setConfirming(false);
      setEditing(false);
      toast.show({ message: 'Listo, la borramos. Puedes volver a contestar.', tone: 'info' });
    } catch (e) {
      setDeleteError(errorMessage(e));
    }
  };

  const onNudge = () => {
    if (nudge.isPending) return;
    haptic.light();
    // Sin toast al salir bien: la cuenta de abajo ya dice que llegó (y se puede picar seguido).
    nudge.send(undefined, {
      onError: (e) => toast.show({ message: errorMessage(e), tone: 'danger' }),
    });
  };

  const matched = question.type === 'choice' && complete && sameChoice(card);

  const partnerCard = card.partner ? (
    <AnswerCard
      solid
      grow
      fruit={fruits.partner}
      name={partnerName}
      text={answerDisplay(card.partner, question)}
      audio={answerAudio(card.partner, `Audio de ${partnerName}`, fruits.partner)}
    />
  ) : null;

  const form = (
    <AnswerForm
      key={editing ? 'edit' : 'new'}
      question={question}
      initial={editing ? mine : null}
      submitting={submit.isPending}
      submitLabel={editing ? 'Guardar cambios' : 'Contestar'}
      onSubmit={onSubmit}
      onCancel={editing ? () => setEditing(false) : undefined}
    />
  );

  const myActions = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
      <Button title="Editar" variant="ghost" onPress={() => setEditing(true)} />
      <Button
        title="Borrar mi respuesta"
        variant="ghost"
        onPress={() => {
          setDeleteError(null);
          setConfirming(true);
        }}
      />
    </View>
  );

  // Debajo de la vista ya están la barra de navegación (safe area) y el padding inferior de
  // `Screen` (`spacing.xl`, `/question` no usa `floating`): eso no hace falta subirlo.
  const keyboard = useReanimatedKeyboardAnimation();
  const below = insets.bottom + spacing.xl;
  const air = spacing.sm;
  // Worklet: solo aritmética y Math en línea (llamar funciones de JS cierra el APK, D144).
  const liftStyle = useAnimatedStyle(() => {
    const kb = -keyboard.height.value;
    return { paddingBottom: kb > 0 ? Math.max(0, kb - below + air) : 0 };
  });

  return (
    // Se sube con la altura del teclado menos lo que ya hay abajo, sin medir posiciones en la
    // ventana: `KeyboardAvoidingView` (aun con `automaticOffset`, D156) dejaba el composer tras el
    // teclado en el celular (D157).
    <Animated.View style={[{ flex: 1 }, liftStyle]}>
      <KeyboardAwareScrollView
        showsVerticalScrollIndicator={false}
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: spacing.xl, paddingBottom: spacing.xl }}
        keyboardShouldPersistTaps="handled"
        onLayout={(e) => {
          viewHeight.current = e.nativeEvent.layout.height;
        }}
      >
        {/* Encabezado */}
        <View style={{ gap: spacing.lg }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.md,
            }}
          >
            <Text variant="label" tone="muted">
              {card.day ? 'Pregunta del día' : 'Pregunta extra'}
            </Text>
            {streakDays > 0 && !bigStreak ? <StreakChip days={streakDays} /> : null}
          </View>
          <Text variant={long ? 'h3' : 'h2'} accessibilityRole="header">
            {question.text}
          </Text>
          <Chip label={question.category_name} />
        </View>

        {complete ? (
          // Ya están los dos: la tuya y la suya en fruta sólida, bajo la cortina.
          <View
            style={{ gap: spacing.md }}
            onLayout={(e) => {
              cardsY.current = e.nativeEvent.layout.y;
            }}
          >
            {editing ? null : (
              <AnswerCurtain
                active={curtain !== null}
                left={fruits.me}
                right={fruits.partner}
                onCovered={onCovered}
                onDone={onCurtainDone}
              >
                {mine ? (
                  <AnswerCard
                    solid
                    grow
                    fruit={fruits.me}
                    name="Tú"
                    text={answerDisplay(mine, question)}
                    audio={answerAudio(mine, 'Tu audio', fruits.me)}
                  />
                ) : null}
                {partnerCard}
              </AnswerCurtain>
            )}
            {editing ? (
              <>
                {partnerCard}
                {form}
              </>
            ) : revealed ? (
              <>
                {matched ? <Notice tone="success">Pusieron lo mismo.</Notice> : null}
                {myActions}
                {bigStreak ? (
                  <View
                    accessible
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: spacing.sm,
                      marginTop: spacing.sm,
                    }}
                  >
                    <StreakPet days={petDays} face={petFace(petDays, true)} size={96} />
                    <RollingNumber variant="display" value={String(petDays)} />
                    <Text variant="ui">{streakDaysLabel(streakDays)}</Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        ) : (
          <>
            {/* Tu pareja: cerrada hasta que contestes */}
            {card.partner_answered ? (
              <AnswerCard
                fruit={fruits.partner}
                name={`${partnerName} ya contestó`}
                locked
                lockedText="Se abre cuando contestes."
              />
            ) : null}

            {/* Lo tuyo */}
            {showForm ? (
              form
            ) : mine ? (
              <View style={{ gap: spacing.md }}>
                <AnswerCard
                  fruit={fruits.me}
                  name="Tú"
                  text={answerDisplay(mine, question)}
                  audio={answerAudio(mine, 'Tu audio')}
                />
                {myActions}
              </View>
            ) : null}
          </>
        )}

        {/* Tu pareja todavía no contesta: un toque ("pícale") */}
        {mine && !card.partner_answered ? (
          <View style={{ gap: spacing.md }}>
            <Notice tone="info">{`${partnerName} todavía no contesta.`}</Notice>
            <View style={{ alignItems: 'flex-start', gap: spacing.xs }}>
              <Button
                title={`Pícale a ${partnerName}`}
                variant="secondary"
                loading={nudge.isPending}
                onPress={onNudge}
              />
              {nudgeText ? (
                <Text variant="note" tone="muted" accessibilityLiveRegion="polite">
                  {nudgeText}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Si vienes de un tema: lo que sigue */}
        {pack && mine && !showForm ? <PackNext pack={pack} questionId={question.id} /> : null}

        <QuestionFeedback questionId={question.id} />

        {/* Comentarios: solo cuando ya contestaste */}
        {mine ? (
          <CommentList
            questionId={question.id}
            myId={me?.id ?? null}
            partnerName={partnerName}
            timeZone={timeZone}
            commentCount={card.comment_count}
          />
        ) : null}
      </KeyboardAwareScrollView>

      {mine ? (
        <CommentComposer
          questionId={question.id}
          onSent={() => setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 150)}
        />
      ) : null}

      <Sheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title="¿Borrar tu respuesta?"
      >
        <View style={{ gap: spacing.md }}>
          <Text variant="body">
            La pregunta vuelve a quedar sin contestar y {partnerName} deja de ver la tuya.
          </Text>
          {deleteError ? <Notice tone="danger">{deleteError}</Notice> : null}
          <Button
            title="Borrar"
            variant="danger"
            fullWidth
            loading={remove.isPending}
            onPress={onDelete}
          />
          <Button title="Mejor no" variant="ghost" fullWidth onPress={() => setConfirming(false)} />
        </View>
      </Sheet>
    </Animated.View>
  );
}
