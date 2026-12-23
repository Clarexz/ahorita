import { act, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { RollingNumber } from '../RollingNumber';
import { StreakPet } from '../StreakPet';

const pet = (days: number) => (
  <ThemeProvider>
    <StreakPet days={days} face="happy" />
  </ThemeProvider>
);
const shown = (stage: number) =>
  screen.queryByTestId(`streak-pet-${stage}`, { includeHiddenElements: true });

describe('StreakPet', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('al cruzar de etapa crece; al perder la racha se duerme luego luego', async () => {
    const view = await render(pet(29));
    expect(shown(2)).toBeTruthy();
    await view.rerender(pet(30));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(shown(3)).toBeTruthy();
    await view.rerender(pet(0));
    expect(shown(0)).toBeTruthy();
  });

  it('un día más en la misma etapa no la cambia', async () => {
    const view = await render(pet(12));
    await view.rerender(pet(13));
    await act(async () => jest.advanceTimersByTime(1000));
    expect(shown(2)).toBeTruthy();
  });
});

describe('RollingNumber', () => {
  it('sin medir (o con textos que no ruedan) cambia directo', async () => {
    const view = await render(
      <ThemeProvider>
        <RollingNumber variant="num" value="2 días" />
      </ThemeProvider>,
    );
    await view.rerender(
      <ThemeProvider>
        <RollingNumber variant="num" value="Mañana" />
      </ThemeProvider>,
    );
    expect(screen.getByText('Mañana')).toBeTruthy();
  });
});
