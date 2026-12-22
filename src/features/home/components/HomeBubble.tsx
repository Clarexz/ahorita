import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Avatar, LoadingSymbol, Text, useTapScale } from '@/components';
import type { Mood } from '@/features/mood';
import { useSignedUrl, type Profile } from '@/features/profile';
import type { Fruit } from '@/lib/fruits';
import { moodLabel } from '@/lib/mood';
import { storyAgo } from '@/lib/stories';
import { useTheme } from '@/theme';

const AVATAR = 36;
const TAIL = 16;

type Props = {
  mine?: boolean;
  profile: Profile | null;
  /** Nombre a mostrar ("Tú" en la mía). */
  name: string;
  fruit: Fruit;
  mood: Mood | null;
  loading?: boolean;
  newStory?: boolean;
  /** Tocar la foto: abre sus stories (o crear una); sin él, la foto no hace nada. */
  onPressAvatar?: () => void;
  /** La mía abre el selector; la de tu pareja hace actuar su mitad. */
  onPress: () => void;
  now?: Date;
};

/**
 * Lo que dice cada quien, bajo su mitad de la mascota (DISENO §8): foto chica con su aro, mood y
 * mensaje completo. El pico apunta a su mitad. En oscuro va neutra: solo el aro dice de quién es.
 */
export function HomeBubble({
  mine = false,
  profile,
  name,
  fruit,
  mood,
  loading = false,
  newStory = false,
  onPressAvatar,
  onPress,
  now = new Date(),
}: Props) {
  const { colors, spacing, isDark, tint } = useTheme();
  const tap = useTapScale();
  const url = useSignedUrl(profile?.avatar_path);
  const bg = isDark ? colors.surface : tint(fruit);

  const label = mood ? (moodLabel(mood.emoji) ?? mood.emoji) : mine ? '¿Y tú?' : 'Sin mood';
  const status = mood ? `${label} · ${storyAgo(mood.created_at, now)}` : label;
  const message = mood
    ? mood.note || (mine ? 'Toca para dejar un mensaje' : null)
    : mine
      ? 'Toca para elegir tu mood'
      : `${name} aún no elige`;
  const quiet = !mood?.note;

  const avatarLabel = newStory
    ? `Story nueva de ${name}`
    : mine
      ? 'Tus stories'
      : `Story de ${name}`;
  const avatar = (
    <Avatar
      name={profile?.nickname || profile?.display_name || name}
      source={url ?? undefined}
      size={AVATAR}
      fruit={fruit}
      ring
      newDot={newStory}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[`${name}: ${label}`, message].filter(Boolean).join('. ')}
        accessibilityHint={mine ? 'Abre el selector de mood' : 'Su mitad actúa su mood'}
        onPress={onPress}
        onPressIn={tap.onPressIn}
        onPressOut={tap.onPressOut}
      >
        <Animated.View
          style={[{ backgroundColor: bg, borderRadius: 20, padding: 12, minHeight: 92 }, tap.style]}
        >
          <View
            style={{
              position: 'absolute',
              top: -TAIL / 2 + 2,
              [mine ? 'right' : 'left']: 30,
              width: TAIL,
              height: TAIL,
              borderRadius: 4,
              backgroundColor: bg,
              transform: [{ rotate: '45deg' }],
            }}
          />
          {loading ? (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <LoadingSymbol size={24} />
            </View>
          ) : (
            <>
              <View
                style={{ minHeight: AVATAR, justifyContent: 'center', paddingLeft: AVATAR + 8 }}
              >
                <Text variant="bodyStrong" numberOfLines={1} style={{ fontSize: 16 }}>
                  {name}
                </Text>
              </View>
              <Text variant="note" tone="muted" style={{ marginTop: spacing.xs }}>
                {status}
              </Text>
              {message ? (
                <Text
                  variant="body"
                  tone={quiet ? 'muted' : 'ink'}
                  style={{ fontSize: 16, lineHeight: 21, marginTop: spacing.xs }}
                >
                  {message}
                </Text>
              ) : null}
            </>
          )}
        </Animated.View>
      </Pressable>
      {/* Hermana de la burbuja, no hija: así cada una se puede enfocar y tocar por separado. */}
      {loading ? null : onPressAvatar ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={avatarLabel}
          onPress={onPressAvatar}
          hitSlop={8}
          style={({ pressed }) => ({
            position: 'absolute',
            left: 12,
            top: 12,
            opacity: pressed ? 0.7 : 1,
          })}
        >
          {avatar}
        </Pressable>
      ) : (
        <View pointerEvents="none" style={{ position: 'absolute', left: 12, top: 12 }}>
          {avatar}
        </View>
      )}
    </View>
  );
}
