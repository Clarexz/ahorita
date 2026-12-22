import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Button, Screen, ShareCard, SHARE_CARD_WIDTH, SplitFill, Text } from '@/components';
import { useFruits } from '@/features/couple';
import { useNames } from '@/features/games/components/useNames';
import { FRUIT_KEYS, FRUITS } from '@/lib/fruits';
import { parseShareCardParams } from '@/lib/shareCard';
import { HALF_CUTS, type HalfCut, type ShareCardStyleKind } from '@/lib/shareCardStyle';
import { darkColors, lightColors, useTheme } from '@/theme';

import { cardStyleOf, useCardPrefs } from './cardPrefs';
import { useShareCard } from './useShareCard';

const STYLE_LABELS: [ShareCardStyleKind, string][] = [
  ['light', 'Claro'],
  ['dark', 'Oscuro'],
  ['halves', 'Mitades'],
  ['color', 'Color'],
];

const CUT_LABELS: Record<HalfCut, string> = {
  vertical: 'Vertical',
  horizontal: 'Horizontal',
  diagonal: 'Diagonal',
};

function Option({
  label,
  selected,
  onPress,
  row = false,
  children,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  row?: boolean;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        flexDirection: row ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: row ? 8 : 6,
        minHeight: 52,
        paddingVertical: 8,
        borderRadius: 18,
        backgroundColor: selected ? colors.surface2 : undefined,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {children}
      <Text variant="ui" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 14 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Pantalla `/share`: vista previa de cualquier tarjeta (`shareCardParams`) y sus cuatro estilos. */
export function ShareScreen() {
  const { colors, page } = useTheme();
  const router = useRouter();
  const data = parseShareCardParams(useLocalSearchParams());
  const missing = data === null;
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  const fruits = useFruits();
  const theirs = fruits.partner ?? FRUITS[fruits.me.suggested];
  const { meName, partnerName } = useNames();
  const [prefs, update] = useCardPrefs();
  const { share, host, sharing } = useShareCard();
  const { width, height } = useWindowDimensions();

  useEffect(() => {
    if (missing) leave();
  }, [missing, leave]);

  if (!data) return <Screen>{null}</Screen>;

  const style = cardStyleOf(prefs);
  // La tarjeta cede alto en celulares bajos; con la rejilla de frutas, un poco más.
  const base = prefs.kind === 'color' ? 296 : 355;
  const cardWidth = Math.min(
    width - page.gutter * 2,
    base,
    Math.max(220, Math.round(height * 0.5 * 0.8)),
  );
  const contentWidth = width - page.gutter * 2;
  const dot = Math.min(32, Math.floor(contentWidth / 8) - 6);

  const swatch = (first: string, second: string) => (
    <View
      style={{
        width: 36,
        height: 45,
        borderRadius: 9,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: colors.line,
      }}
    >
      <SplitFill cut="vertical" first={first} second={second} width={34} height={43} />
    </View>
  );

  const swatchColors: Record<ShareCardStyleKind, [string, string]> = {
    light: [lightColors.bg, lightColors.bg],
    dark: [darkColors.bg, darkColors.bg],
    halves: [fruits.me.hex, theirs.hex],
    color: [FRUITS[prefs.fruit].hex, FRUITS[prefs.fruit].hex],
  };

  return (
    <Screen>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Atrás"
        onPress={leave}
        hitSlop={8}
        style={({ pressed }) => ({
          alignSelf: 'flex-start',
          minHeight: 44,
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Text variant="ui">Atrás</Text>
      </Pressable>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 14, paddingVertical: 8 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel="Vista previa de la tarjeta"
          style={{
            alignSelf: 'center',
            borderRadius: 20,
            overflow: 'hidden',
            borderWidth: 1,
            borderColor: colors.line,
          }}
        >
          <ShareCard
            data={data}
            cardStyle={style}
            meName={meName}
            partnerName={partnerName}
            scale={cardWidth / SHARE_CARD_WIDTH}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {STYLE_LABELS.map(([kind, label]) => (
            <Option
              key={kind}
              label={label}
              selected={prefs.kind === kind}
              onPress={() => update({ kind })}
            >
              {swatch(...swatchColors[kind])}
            </Option>
          ))}
        </View>

        {prefs.kind === 'halves' ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {HALF_CUTS.map((cut) => (
              <Option
                key={cut}
                row
                label={CUT_LABELS[cut]}
                selected={prefs.cut === cut}
                onPress={() => update({ cut })}
              >
                <View style={{ borderRadius: 7, overflow: 'hidden' }}>
                  <SplitFill
                    cut={cut}
                    first={fruits.me.hex}
                    second={theirs.hex}
                    width={24}
                    height={30}
                  />
                </View>
              </Option>
            ))}
          </View>
        ) : null}

        {prefs.kind === 'color' ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {FRUIT_KEYS.map((key) => {
              const selected = prefs.fruit === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={FRUITS[key].name}
                  accessibilityState={{ selected }}
                  onPress={() => update({ fruit: key })}
                  style={{
                    width: '12.5%',
                    height: 45,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {selected ? (
                    <View
                      style={{
                        position: 'absolute',
                        width: dot + 10,
                        height: dot + 10,
                        borderRadius: (dot + 10) / 2,
                        borderWidth: 2.5,
                        borderColor: colors.ink,
                      }}
                    />
                  ) : null}
                  <View
                    style={{
                      width: dot,
                      height: dot,
                      borderRadius: dot / 2,
                      backgroundColor: FRUITS[key].hex,
                    }}
                  />
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
      <Button
        title="Compartir"
        fullWidth
        loading={sharing}
        onPress={() => void share(data, style)}
      />
      {host}
    </Screen>
  );
}
