import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { Button, Input, MascotFace, Sheet, Text, useToast } from '@/components';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { MASCOT_MOODS } from '@/lib/mascot';
import { MOOD_NOTE_MAX } from '@/lib/mood';
import { useTheme } from '@/theme';

import type { Mood } from '../api';
import { useSetMood } from '../hooks';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Mi mood actual: se preselecciona el emoji; el mensaje siempre arranca vacío. */
  current?: Mood | null;
  /** Para "Un mensajito para …". */
  partnerName?: string;
  /** Al compartirlo (Inicio hace actuar mi mitad de la mascota). */
  onShared?: () => void;
};

/** Con columnas más angostas que esto, "Apapachable" no cabe a 14: baja a 12. */
const NARROW_WIDTH = 392;

function MoodForm({
  current,
  partnerName,
  onSubmit,
}: {
  current?: Mood | null;
  partnerName?: string;
  onSubmit: (value: { emoji: string; note: string }) => void;
}) {
  const { colors, spacing, radius, fruit } = useTheme();
  const { width } = useWindowDimensions();
  const narrow = width < NARROW_WIDTH;
  const tiny = width < 344;
  const [emoji, setEmoji] = useState(current?.emoji ?? '');
  // El mensaje arranca vacío cada vez que se abre: el anterior no se arrastra.
  const [note, setNote] = useState('');

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.lg }}>
        {MASCOT_MOODS.map((option) => {
          const selected = option.emoji === emoji;
          return (
            <View key={option.emoji} style={{ width: '25%', paddingHorizontal: spacing.xxs }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected }}
                onPress={() => {
                  haptic.light();
                  setEmoji(option.emoji);
                }}
                style={({ pressed }) => ({
                  minHeight: 96,
                  flexGrow: 1,
                  alignItems: 'center',
                  paddingTop: 10,
                  paddingBottom: spacing.xs,
                  gap: 5,
                  borderRadius: radius.md,
                  backgroundColor: selected ? colors.surface2 : 'transparent',
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <MascotFace face={option.face} height={47} fruit={fruit.me} />
                <Text
                  variant="ui"
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.15}
                  style={{
                    fontSize: tiny ? 11 : narrow ? 12 : 14,
                    lineHeight: narrow ? 14 : 16,
                    textAlign: 'center',
                  }}
                >
                  {option.label}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <View style={{ gap: spacing.xs }}>
        <Input
          label="¿Algo más? (opcional)"
          value={note}
          onChangeText={setNote}
          maxLength={MOOD_NOTE_MAX}
          placeholder={partnerName ? `Un mensajito para ${partnerName}` : undefined}
          returnKeyType="done"
        />
        <Text variant="note" tone="muted" style={{ textAlign: 'right' }}>
          {Array.from(note).length}/{MOOD_NOTE_MAX}
        </Text>
      </View>
      <Button
        title="Compartir mi mood"
        fullWidth
        disabled={!emoji}
        onPress={() => onSubmit({ emoji, note })}
      />
    </View>
  );
}

/** Selector de mood: las 16 medias caras en 4 columnas y un mensaje opcional (DISENO §7). */
export function MoodSheet({ visible, onClose, current, partnerName, onShared }: Props) {
  const toast = useToast();
  const setMood = useSetMood();
  // Cada apertura es un formulario nuevo (mensaje vacío), aunque el Sheet siga montado al cerrar.
  const [openCount, setOpenCount] = useState(visible ? 1 : 0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setOpenCount((n) => n + 1);
  }

  const submit = (value: { emoji: string; note: string }) => {
    setMood.mutate(value, {
      onError: (e) => {
        haptic.error();
        toast.show({ message: errorMessage(e), tone: 'error' });
      },
    });
    haptic.light();
    onClose();
    onShared?.();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="¿Cómo andas?">
      <MoodForm key={openCount} current={current} partnerName={partnerName} onSubmit={submit} />
    </Sheet>
  );
}
