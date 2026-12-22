import { isNight } from '../night';

const CDMX = 'America/Mexico_City'; // UTC-6
const MADRID = 'Europe/Madrid'; // UTC+1 en diciembre
const at = (iso: string) => new Date(iso);

describe('isNight', () => {
  it('de 11 pm a 7 am en su hora', () => {
    expect(isNight(CDMX, CDMX, at('2026-12-22T04:59:00Z'))).toBe(false); // 22:59
    expect(isNight(CDMX, CDMX, at('2026-12-22T05:00:00Z'))).toBe(true); // 23:00
    expect(isNight(CDMX, CDMX, at('2026-12-22T06:30:00Z'))).toBe(true); // 00:30
    expect(isNight(CDMX, CDMX, at('2026-12-22T12:59:00Z'))).toBe(true); // 06:59
    expect(isNight(CDMX, CDMX, at('2026-12-22T13:00:00Z'))).toBe(false); // 07:00
  });

  it('cada quien con su zona: uno duerme y el otro no', () => {
    const now = at('2026-12-22T00:00:00Z');
    expect(isNight(CDMX, CDMX, now)).toBe(false); // 18:00
    expect(isNight(MADRID, CDMX, now)).toBe(true); // 01:00
  });

  it('sin zona o con una inválida usa la de la pareja y, si no, Ciudad de México', () => {
    const now = at('2026-12-22T00:00:00Z');
    expect(isNight(null, MADRID, now)).toBe(true);
    expect(isNight('Marte/Olimpo', MADRID, now)).toBe(true);
    expect(isNight(null, 'nada', now)).toBe(false);
  });
});
