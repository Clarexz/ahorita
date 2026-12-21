import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { ToastProvider } from '@/components/Toast';
import { ThemeProvider } from '@/theme';

import type { VisitRow } from '../api';
import { VisitEditor } from '../components/VisitEditor';
import { VisitsScreen } from '../components/VisitsScreen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/couple', () => ({
  useFruits: () => ({
    me: { key: 'mango', hex: '#FFC24B', on: '#1B1B1F', name: 'Mango' },
    partner: { key: 'sandia', hex: '#F2495C', on: '#1B1B1F', name: 'Sandía' },
  }),
  useCouple: () => ({ couple: { id: 'c1', anniversary_date: '2025-10-01' } }),
  useToday: () => ({ today: '2026-10-31', timeZone: 'America/Mexico_City' }),
}));

let mockVisits: VisitRow[] = [];
let mockState = { isLoading: false, isError: false };
const mockSave = jest.fn();
const mockRefetch = jest.fn();
jest.mock('../hooks', () => ({
  useVisits: () => ({
    visits: mockVisits,
    ...mockState,
    refetch: mockRefetch,
    isRefetching: false,
  }),
  useVisitsRealtime: jest.fn(),
  useSaveVisit: () => ({ mutate: mockSave, isPending: false }),
  useDeleteVisit: () => ({ mutate: jest.fn(), isPending: false }),
}));

const visit = (id: string, start_date: string, end_date: string | null, extra = {}): VisitRow => ({
  id,
  couple_id: 'c1',
  created_by: 'u1',
  title: null,
  emoji: null,
  start_date,
  end_date,
  place: null,
  note: null,
  created_at: '',
  updated_at: '',
  ...extra,
});

const wrap = (ui: React.ReactElement) =>
  render(
    <ThemeProvider>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  // Confirma al instante la alerta nativa (el último botón es la acción).
  jest
    .spyOn(Alert, 'alert')
    .mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
  mockVisits = [];
  mockState = { isLoading: false, isError: false };
});

describe('Visitas', () => {
  it('vacío: invita a apuntar la primera', async () => {
    await wrap(<VisitsScreen />);
    expect(screen.getByText('Aquí irá su primera visita')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Planear visita' }));
    expect(mockPush).toHaveBeenCalledWith('/visits/edit');
  });

  it('error: permite reintentar', async () => {
    mockState = { isLoading: false, isError: true };
    await wrap(<VisitsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Reintentar' }));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('con visitas: días sin verse, lista y estadísticas', async () => {
    mockVisits = [
      visit('b', '2026-10-10', '2026-10-18', { place: 'Guadalajara' }),
      visit('a', '2026-09-01', '2026-09-03'),
    ];
    await wrap(<VisitsScreen />);
    expect(screen.getByLabelText('13 días sin verse')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('días juntos')).toBeTruthy();
    expect(screen.getByText('10–18 oct 2026')).toBeTruthy();
    expect(screen.getByText('Guadalajara')).toBeTruthy();
    expect(screen.getByText('días, su visita más larga')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^10–18 oct 2026/));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/visits/edit', params: { id: 'b' } });
  });

  it('visita en curso: están juntos', async () => {
    mockVisits = [visit('a', '2026-10-29', '2026-11-03')];
    await wrap(<VisitsScreen />);
    expect(screen.getAllByText('Juntos').length).toBeGreaterThan(0);
  });

  it('secciones Ahora y Planeadas, y las planeadas no cuentan en las estadísticas', async () => {
    mockVisits = [
      visit('p', '2026-11-10', '2026-11-15', { title: 'Vacaciones y besitos', emoji: '💋' }),
      visit('n', '2026-10-29', null, { title: 'Quedándome' }),
    ];
    await wrap(<VisitsScreen />);
    expect(screen.getByText('Ahora')).toBeTruthy();
    expect(screen.getByText('Planeadas')).toBeTruthy();
    expect(screen.getByText('💋 Vacaciones y besitos')).toBeTruthy();
    expect(screen.getByText(/en 10 días/)).toBeTruthy();
    expect(screen.getByText(/Día 3 · hasta nuevo aviso/)).toBeTruthy();
    // 29, 30 y 31 de oct: solo los días ya vividos
    expect(screen.getByLabelText('3 días juntos')).toBeTruthy();
  });

  it('"Ya nos despedimos" cierra la abierta con hoy', async () => {
    mockVisits = [visit('n', '2026-10-29', null, { title: 'Quedándome', place: 'Puebla' })];
    await wrap(<VisitsScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ya nos despedimos' }));
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      id: 'n',
      startDate: '2026-10-29',
      endDate: '2026-10-31',
      place: 'Puebla',
    });
  });

  it('solo planeadas: no hay días sin verse ni estadísticas', async () => {
    mockVisits = [visit('p', '2026-11-10', '2026-11-15')];
    await wrap(<VisitsScreen />);
    expect(screen.getByText('Planeadas')).toBeTruthy();
    expect(screen.queryByText('días juntos')).toBeNull();
  });
});

describe('VisitEditor', () => {
  const type = (label: string, value: string) =>
    fireEvent.changeText(screen.getAllByLabelText(label)[0], value);

  it('apunta una visita de hoy con fin y sin nombre', async () => {
    await wrap(<VisitEditor />);
    await fireEvent.press(screen.getByRole('button', { name: 'Apuntar visita' }));
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      startDate: '2026-10-31',
      endDate: '2026-10-31',
      title: null,
    });
  });

  it('planear una futura cambia el título y el botón', async () => {
    await wrap(<VisitEditor />);
    await type('Día', '15');
    await type('Mes', '12');
    expect(screen.getAllByText('Planear visita').length).toBeGreaterThan(0);
    expect(screen.queryByText('Apuntar visita')).toBeNull();
  });

  it('hasta nuevo aviso guarda sin fecha de fin', async () => {
    await wrap(<VisitEditor />);
    await fireEvent(screen.getByLabelText('Hasta nuevo aviso'), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Apuntar visita' }));
    expect(mockSave.mock.calls[0][0]).toMatchObject({ startDate: '2026-10-31', endDate: null });
  });

  it('avisa con cuál visita se enciman y no guarda', async () => {
    mockVisits = [visit('a', '2026-10-31', '2026-10-31', { title: 'Puebla' })];
    await wrap(<VisitEditor />);
    await fireEvent.press(screen.getByRole('button', { name: 'Apuntar visita' }));
    expect(mockSave).not.toHaveBeenCalled();
    expect(screen.getByText(/Se enciman con Puebla \(31 oct 2026\)/)).toBeTruthy();
  });

  it('editando una abierta ofrece "Ya nos despedimos"', async () => {
    mockVisits = [visit('a', '2026-10-29', null, { title: 'Puebla' })];
    await wrap(<VisitEditor id="a" />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ya nos despedimos' }));
    expect(mockSave.mock.calls[0][0]).toMatchObject({ id: 'a', endDate: '2026-10-31' });
  });

  it('una visita cerrada no ofrece despedirse', async () => {
    mockVisits = [visit('a', '2026-10-01', '2026-10-05')];
    await wrap(<VisitEditor id="a" />);
    expect(screen.queryByRole('button', { name: 'Ya nos despedimos' })).toBeNull();
  });

  it('editando una que no existe: ya no está', async () => {
    await wrap(<VisitEditor id="zzz" />);
    expect(screen.getByText('Esa visita ya no está')).toBeTruthy();
  });
});
