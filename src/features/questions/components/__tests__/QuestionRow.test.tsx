import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { QuestionRow } from '../QuestionRow';

const question = { text: '¿Mar o montaña?', answered_by_me: false, answered_by_partner: true };
const show = (scheme: 'light' | 'dark') =>
  render(
    <ThemeProvider scheme={scheme}>
      <QuestionRow question={question} partnerName="Caleb" onPress={jest.fn()} />
    </ThemeProvider>,
  );

describe('QuestionRow cuando la pareja ya contestó', () => {
  it('en claro lo dice con el tinte y una frase', async () => {
    await show('light');
    expect(screen.getByText('Caleb contestó. Te toca.')).toBeTruthy();
  });

  it('en oscuro lo dice con la etiqueta en su fruta, y se lee igual', async () => {
    await show('dark');
    expect(screen.getByText('Te toca')).toBeTruthy();
    expect(screen.getByText('Caleb ya contestó.')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '¿Mar o montaña?. Caleb contestó. Te toca.' }),
    ).toBeTruthy();
  });
});
