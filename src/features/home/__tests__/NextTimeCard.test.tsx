import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Countdown } from '@/lib/events';
import { ThemeProvider } from '@/theme';

import { NextTimeCardView } from '../components/NextTimeCard';

jest.mock('@/features/couple', () => ({
  useFruits: () => {
    const { FRUITS } = jest.requireActual('@/lib/fruits');
    return { me: FRUITS.mango, partner: FRUITS.sandia };
  },
}));
jest.mock('@/features/events', () => ({ useCountdowns: jest.fn() }));
jest.mock('@/features/memories', () => ({ useMemories: () => ({ memories: [] }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

const visit = {
  id: 'v1',
  start_date: '2026-12-22',
  end_date: '2026-12-29',
  title: 'Vacaciones y besitos',
  emoji: '💋',
  place: 'Guadalajara',
} as never;

const mesario: Countdown = {
  key: 'auto:monthiversary',
  kind: 'monthiversary',
  title: 'Mesario',
  emoji: null,
  date: '2027-01-18',
  daysUntil: 28,
  eventId: null,
  recurring: true,
};

const handlers = { onOpenVisits: jest.fn(), onOpenSpecial: jest.fn(), onPlan: jest.fn() };
const view = (props: Partial<React.ComponentProps<typeof NextTimeCardView>>) =>
  render(
    <ThemeProvider>
      <NextTimeCardView phase={null} {...handlers} {...props} />
    </ThemeProvider>,
  );

beforeEach(() => jest.clearAllMocks());

describe('NextTimeCardView', () => {
  it('planeada: título de la visita, días y mesario aparte', async () => {
    await view({
      phase: { phase: 'planned', visit, daysUntil: 1, lastEnd: null },
      special: mesario,
    });
    expect(screen.getByText('Próxima visita')).toBeTruthy();
    expect(screen.getByText('💋 Vacaciones y besitos')).toBeTruthy();
    expect(screen.getByText('Mañana')).toBeTruthy();
    expect(screen.getByText(/Guadalajara/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Mesario en 28 días/ }));
    expect(handlers.onOpenSpecial).toHaveBeenCalled();
  });

  it('juntos: día N y sin "faltan"', async () => {
    await view({
      phase: { phase: 'together', visit, day: 3, totalDays: 8, daysLeft: 5 },
    });
    expect(screen.getByText('Juntos')).toBeTruthy();
    expect(screen.getByText('Día 3')).toBeTruthy();
    expect(screen.getByText('de 8 · les quedan 5 días')).toBeTruthy();
    expect(screen.queryByText('Faltan')).toBeNull();
  });

  it('separados: invita a planear', async () => {
    await view({ phase: { phase: 'apart', last: visit, daysSince: 12 } });
    expect(screen.getByText('¿Cuándo se vuelven a ver?')).toBeTruthy();
    expect(screen.getByText('Llevan 12 días sin verse.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Planear visita' }));
    expect(handlers.onPlan).toHaveBeenCalled();
  });

  it('después de una visita: guardar o descartar', async () => {
    const onSave = jest.fn();
    const onDismiss = jest.fn();
    await view({
      phase: { phase: 'apart', last: visit, daysSince: 1 },
      afterVisit: { title: '💋 Vacaciones y besitos', onSave, onDismiss },
    });
    expect(screen.getByText('¿Cómo les fue en 💋 Vacaciones y besitos?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar la memoria' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ahora no' }));
    expect(onSave).toHaveBeenCalled();
    expect(onDismiss).toHaveBeenCalled();
  });

  it('cargando', async () => {
    await view({ loading: true });
    expect(screen.getByLabelText('Cargando la próxima visita')).toBeTruthy();
  });
});
