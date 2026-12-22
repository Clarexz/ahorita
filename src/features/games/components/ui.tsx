import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { BackLink, EmptyState, LoadingSymbol, Screen } from '@/components';
import { errorMessage } from '@/lib/errors';

/** Volver; si se entró por un aviso (sin historial) cae en el hub de juegos. */
export function useGoBack() {
  const router = useRouter();
  return () => {
    if (router.canGoBack?.() ?? true) router.back();
    else router.replace('/games');
  };
}

export function BackBar() {
  return <BackLink label="Atrás" onPress={useGoBack()} />;
}

/** ¿El error es "ya no existe" (clave estable del servidor)? */
export function isGone(error: unknown, key: 'round_not_found' | 'drawing_not_found'): boolean {
  return errorMessage(error) === errorMessage({ message: key });
}

export function LoadingPage({ label }: { label: string }) {
  return (
    <Screen>
      <BackBar />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSymbol accessibilityLabel={label} />
      </View>
    </Screen>
  );
}

export function ErrorPage({
  error,
  gone,
  goneTitle,
  loadTitle,
  onRetry,
}: {
  error: unknown;
  gone: boolean;
  goneTitle: string;
  loadTitle: string;
  onRetry: () => void;
}) {
  const goBack = useGoBack();
  return (
    <Screen>
      <BackBar />
      {gone ? (
        <EmptyState
          face="thinking"
          title={goneTitle}
          body={errorMessage(error)}
          action={{ label: 'Ir a Juegos', onPress: goBack }}
        />
      ) : (
        <EmptyState
          face="soSo"
          title={loadTitle}
          body="No pudimos conectarnos. Revisa tu internet y vuelve a intentar."
          action={{ label: 'Reintentar', onPress: onRetry }}
        />
      )}
    </Screen>
  );
}
