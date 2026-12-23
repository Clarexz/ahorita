import { Pressable, View, useWindowDimensions } from 'react-native';

import { Button, LoadingSymbol, RollingNumber, Text } from '@/components';
import { heroFontSize, type HomeHero } from '@/lib/homeView';
import { useTheme } from '@/theme';

type Props = {
  hero: HomeHero;
  loading?: boolean;
  /** Lo que se dibuja como número: la cuenta que ya habían visto, hasta que le toca rodar. */
  shown?: string;
  onOpenVisits: () => void;
  onPlan: () => void;
};

/** La cuenta grande de Inicio: cuánto falta, qué día van o la invitación a planear. */
export function HomeHeroBlock({ hero, shown, loading = false, onOpenVisits, onPlan }: Props) {
  const { spacing, page, type } = useTheme();
  const width = useWindowDimensions().width - page.gutter * 2;
  const size = heroFontSize(hero.value, width, type.hero.fontSize);
  if (loading) {
    return (
      <View style={{ minHeight: 128, justifyContent: 'center', alignItems: 'flex-start' }}>
        <LoadingSymbol size={32} accessibilityLabel="Cargando la próxima visita" />
      </View>
    );
  }
  if (!hero.before) {
    return (
      <View style={{ gap: spacing.sm }}>
        <Text variant="h1" accessibilityRole="header">
          {hero.value}
        </Text>
        <Text variant="ui" tone="muted">
          {hero.note}
        </Text>
        <View style={{ alignItems: 'flex-start', marginTop: spacing.xs }}>
          <Button title="Planear visita" variant="secondary" size="sm" onPress={onPlan} />
        </View>
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[`${hero.before} ${hero.value}`, hero.title, hero.note]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint="Abre sus visitas"
      onPress={onOpenVisits}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <Text variant="h3">{hero.before}</Text>
      <RollingNumber
        variant="hero"
        value={shown ?? hero.value}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={{ fontSize: size, lineHeight: size + 2 }}
      />
      <View style={{ marginTop: spacing.sm, gap: spacing.xxs }}>
        {hero.title ? (
          <Text variant="ui" numberOfLines={2}>
            {hero.title}
          </Text>
        ) : null}
        <Text variant="note" tone="muted" style={{ fontSize: 16, lineHeight: 22 }}>
          {hero.note}
        </Text>
      </View>
    </Pressable>
  );
}
