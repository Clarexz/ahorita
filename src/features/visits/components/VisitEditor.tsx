import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import {
  ArrivalOverlay,
  Button,
  DateField,
  EmptyState,
  Input,
  LoadingSymbol,
  Notice,
  Screen,
  ScreenHeader,
  Text,
  Toggle,
} from '@/components';
import { useToast } from '@/components/Toast';
import { useToday } from '@/features/couple';
import { isoDateToParts, partsToIsoDate, type DateParts } from '@/lib/dateParts';
import { errorMessage } from '@/lib/errors';
import {
  VISIT_EMOJI_MAX,
  VISIT_NOTE_MAX,
  VISIT_PLACE_MAX,
  VISIT_TITLE_MAX,
  visitDraftIssue,
  visitRangeLabel,
  visitTitle,
  type VisitDraftIssue,
} from '@/lib/visits';
import { useTheme } from '@/theme';

import type { VisitRow } from '../api';
import { useDeleteVisit, useSaveVisit, useVisits } from '../hooks';
import { useGoodbye } from './useGoodbye';

type Props = {
  /** Con id se edita; sin id se crea. */
  id?: string;
};

type Parsed = ReturnType<typeof partsToIsoDate>;

/** Mensaje de un problema del borrador (qué pasó y qué hacer). */
function issueMessage(issue: VisitDraftIssue<VisitRow>): string {
  switch (issue.code) {
    case 'invalid':
      return issue.field === 'start'
        ? 'Pon el día en que empieza la visita.'
        : 'Pon el día en que se despiden o activa "Hasta nuevo aviso".';
    case 'end_before_start':
      return 'La despedida no puede ser antes de la llegada. Cambia una de las dos fechas.';
    case 'too_long':
      return 'Una visita dura máximo un año. Acorta la fecha de despedida o usa "Hasta nuevo aviso".';
    case 'overlap':
      return `Se enciman con ${visitTitle(issue.clash)} (${visitRangeLabel(issue.clash)}). Cambia las fechas o ajusta esa visita.`;
  }
}

/** Problema del borrador a partir de las casillas de fecha ya parseadas. */
function draftIssue(args: {
  start: Parsed;
  end: Parsed | null;
  visits: VisitRow[];
  ignoreId?: string;
}): VisitDraftIssue<VisitRow> | null {
  const { start, end, visits, ignoreId } = args;
  if (!start.ok) return { field: 'start', code: 'invalid' };
  if (end && !end.ok) return { field: 'end', code: 'invalid' };
  return visitDraftIssue(visits, { start: start.value, end: end ? end.value : null }, ignoreId);
}

/** Pantalla `/visits/edit`: planear o apuntar una visita, o editarla con `?id=`. */
export function VisitEditor({ id }: Props) {
  const editing = !!id;
  const { spacing } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { today } = useToday();
  const { visits, isLoading, isError, refetch } = useVisits();
  const save = useSaveVisit();
  const remove = useDeleteVisit();

  const [title, setTitle] = useState('');
  const [emoji, setEmoji] = useState('');
  const [start, setStart] = useState<DateParts>(() => isoDateToParts(today));
  const [end, setEnd] = useState<DateParts>(() => isoDateToParts(today));
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState('');
  const [note, setNote] = useState('');
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [sealed, setSealed] = useState(false);

  // Al editar: se llenan los campos una sola vez con la visita cargada.
  const loaded = useMemo(
    () => (id ? (visits.find((v) => v.id === id) ?? null) : null),
    [visits, id],
  );
  if (editing && loaded && loadedId !== loaded.id) {
    setLoadedId(loaded.id);
    setTitle(loaded.title ?? '');
    setEmoji(loaded.emoji ?? '');
    setStart(isoDateToParts(loaded.start_date));
    setEnd(isoDateToParts(loaded.end_date ?? loaded.start_date));
    setOpen(loaded.end_date === null);
    setPlace(loaded.place ?? '');
    setNote(loaded.note ?? '');
  }

  const startParsed = partsToIsoDate(start);
  const endParsed = open ? null : partsToIsoDate(end);
  const issue = draftIssue({ start: startParsed, end: endParsed, visits, ignoreId: id });
  const startMessage = showErrors && issue?.field === 'start' ? issueMessage(issue) : undefined;
  const endMessage = showErrors && issue?.field === 'end' ? issueMessage(issue) : undefined;
  const planning = startParsed.ok && startParsed.value > today;
  const busy = save.isPending || remove.isPending || sealed;
  const goodbye = useGoodbye(today, () => setSealed(true));
  const canSayGoodbye =
    editing && !!loaded && loaded.end_date === null && loaded.start_date <= today;

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/visits');
  };

  const submit = () => {
    if (busy) return;
    setShowErrors(true);
    if (issue || !startParsed.ok || (endParsed && !endParsed.ok)) return;
    save.mutate(
      {
        id,
        startDate: startParsed.value,
        endDate: endParsed && endParsed.ok ? endParsed.value : null,
        title: title.trim() || null,
        emoji: emoji.trim() || null,
        place: place.trim() || null,
        note: note.trim() || null,
      },
      {
        onSuccess: () => setSealed(true),
        onError: (e) => toast.show({ message: errorMessage(e), tone: 'error' }),
      },
    );
  };

  const confirmDelete = () => {
    if (!id || busy) return;
    const run = () =>
      remove.mutate(id, {
        onSuccess: leave,
        onError: (e) => toast.show({ message: errorMessage(e), tone: 'error' }),
      });
    if (Platform.OS === 'web') {
      run();
      return;
    }
    Alert.alert('¿Borrar esta visita?', 'Se borra para los dos y no se puede deshacer.', [
      { text: 'Mejor no', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: run },
    ]);
  };

  // --- estados al editar ---
  if (editing && !loaded) {
    return (
      <Screen>
        <ScreenHeader back="Visitas" onBack={leave} title="Visita" />
        {isLoading ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
            <LoadingSymbol accessibilityLabel="Abriendo la visita" />
          </View>
        ) : isError ? (
          <View style={{ marginTop: spacing.xl }}>
            <Notice tone="danger" action={{ label: 'Reintentar', onPress: () => void refetch() }}>
              No pudimos abrir la visita. Revisa tu señal e intenta otra vez.
            </Notice>
          </View>
        ) : (
          <EmptyState
            face="thinking"
            title="Esa visita ya no está"
            body="Quizá la borraron desde el otro celular."
            action={{ label: 'Ir a Visitas', onPress: () => router.replace('/visits') }}
          />
        )}
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Screen scroll>
        <View style={{ gap: spacing.xl }}>
          <ScreenHeader
            back="Visitas"
            onBack={leave}
            title={editing ? 'Editar la visita' : planning ? 'Planear visita' : 'Apuntar visita'}
          />

          <Input
            label="Nombre (opcional)"
            value={title}
            onChangeText={setTitle}
            maxLength={VISIT_TITLE_MAX}
            placeholder="Vacaciones y besitos"
            editable={!busy}
          />

          <Input
            label="Emoji (opcional)"
            value={emoji}
            onChangeText={setEmoji}
            maxLength={VISIT_EMOJI_MAX}
            placeholder="💋"
            editable={!busy}
          />

          <DateField
            label="Desde"
            value={start}
            onChange={setStart}
            error={startMessage}
            disabled={busy}
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ flex: 1, gap: spacing.xxs }}>
              <Text variant="bodyStrong">Hasta nuevo aviso</Text>
              <Text variant="note" tone="muted">
                Para cuando van a estar juntos y todavía no hay fecha de regreso.
              </Text>
            </View>
            <Toggle
              value={open}
              onValueChange={setOpen}
              accessibilityLabel="Hasta nuevo aviso"
              disabled={busy}
            />
          </View>

          {open ? null : (
            <DateField
              label="Hasta"
              value={end}
              onChange={setEnd}
              error={endMessage}
              disabled={busy}
            />
          )}
          {open && endMessage ? <Notice tone="danger">{endMessage}</Notice> : null}

          <Input
            label="Lugar (opcional)"
            value={place}
            onChangeText={setPlace}
            maxLength={VISIT_PLACE_MAX}
            placeholder="Guadalajara"
            editable={!busy}
          />

          <View style={{ gap: spacing.xs }}>
            <Input
              label="Una nota (opcional)"
              variant="multiline"
              value={note}
              onChangeText={setNote}
              maxLength={VISIT_NOTE_MAX}
              placeholder="Lo que no quieren olvidar de esos días"
              editable={!busy}
            />
            <Text variant="note" tone="muted" accessibilityLiveRegion="polite">
              {note.length}/{VISIT_NOTE_MAX}
            </Text>
          </View>

          <View style={{ gap: spacing.sm }}>
            <Button
              title={
                editing ? 'Guardar los cambios' : planning ? 'Planear visita' : 'Apuntar visita'
              }
              onPress={submit}
              loading={save.isPending}
              disabled={busy}
              fullWidth
            />
            {canSayGoodbye && loaded ? (
              <Button
                title="Ya nos despedimos"
                variant="secondary"
                onPress={() => goodbye.confirm(loaded)}
                loading={goodbye.pending}
                disabled={busy}
                fullWidth
              />
            ) : null}
            {editing ? (
              <Button
                title="Borrar esta visita"
                variant="danger"
                onPress={confirmDelete}
                disabled={busy}
                fullWidth
              />
            ) : null}
          </View>
        </View>
      </Screen>
      {sealed ? (
        <ArrivalOverlay
          text={editing ? 'Guardada.' : planning ? 'Planeada.' : 'Apuntada.'}
          onDone={leave}
        />
      ) : null}
    </View>
  );
}
