import { Alert, Platform } from 'react-native';

import { useToast } from '@/components/Toast';
import { errorMessage } from '@/lib/errors';

import type { VisitRow } from '../api';
import { useSaveVisit } from '../hooks';

/**
 * "Ya nos despedimos": cierra una visita abierta con la despedida de hoy, previa confirmación
 * breve. Conserva el resto de los datos de la visita.
 */
export function useGoodbye(today: string, onDone?: () => void) {
  const save = useSaveVisit();
  const toast = useToast();

  const close = (visit: VisitRow) => {
    save.mutate(
      {
        id: visit.id,
        startDate: visit.start_date,
        endDate: today,
        title: visit.title,
        emoji: visit.emoji,
        place: visit.place,
        note: visit.note,
      },
      {
        onSuccess: onDone,
        onError: (e) => toast.show({ message: errorMessage(e), tone: 'error' }),
      },
    );
  };

  const confirm = (visit: VisitRow) => {
    if (save.isPending) return;
    if (Platform.OS === 'web') {
      close(visit);
      return;
    }
    Alert.alert('¿Ya se despidieron?', 'La visita termina hoy. Después la puedes editar.', [
      { text: 'Todavía no', style: 'cancel' },
      { text: 'Ya nos despedimos', onPress: () => close(visit) },
    ]);
  };

  return { confirm, pending: save.isPending };
}
