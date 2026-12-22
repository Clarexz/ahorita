import { useRouter } from 'expo-router';

import { Button, IconButton } from '@/components';
import { shareCardParams, type ShareCardData } from '@/lib/shareCard';

type Props = {
  data: ShareCardData;
  /** `icon`: solo ícono de 48 dp. `button`: botón secundario con texto "Compartir". */
  kind?: 'icon' | 'button';
  accessibilityLabel?: string;
};

/** Acción "Compartir" de una tarjeta-imagen: abre `/share` para elegir el estilo. */
export function ShareCardButton({
  data,
  kind = 'icon',
  accessibilityLabel = 'Compartir como imagen',
}: Props) {
  const router = useRouter();
  const onPress = () => router.push({ pathname: '/share', params: shareCardParams(data) });
  return kind === 'icon' ? (
    <IconButton
      name="share"
      variant="soft"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
    />
  ) : (
    <Button title="Compartir" variant="secondary" size="sm" icon="share" onPress={onPress} />
  );
}
