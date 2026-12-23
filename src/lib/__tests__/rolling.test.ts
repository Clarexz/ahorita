import { rollPlan } from '../rolling';

const changed = (from: string, to: string) =>
  rollPlan(from, to)?.cells.map((c) => (c.from === null ? c.char : `${c.from || '_'}>${c.char}`));

describe('rollPlan', () => {
  it('solo ruedan las cifras que cambian, y hacia abajo si baja', () => {
    expect(changed('12 días', '11 días')).toEqual(['1', '2>1']);
    expect(rollPlan('12 días', '11 días')).toMatchObject({ dir: -1, prefix: '', suffix: ' días' });
    expect(changed('20 días', '19 días')).toEqual(['2>1', '0>9']);
  });

  it('sube y gana una cifra, también con coma', () => {
    expect(changed('99', '100')).toEqual(['_>1', '9>0', '9>0']);
    expect(changed('999', '1,000')).toEqual(['_>1', '_>,', '9>0', '9>0', '9>0']);
    expect(rollPlan('999', '1,000')?.dir).toBe(1);
  });

  it('al perder una cifra se queda con las que hay', () => {
    expect(changed('100', '99')).toEqual(['0>9', '0>9']);
  });

  it('el texto de los lados es el nuevo, pero el de antes tiene que ser igual', () => {
    expect(rollPlan('2 días', '1 día')?.suffix).toBe(' día');
    expect(rollPlan('Día 3', 'Día 4')).toMatchObject({ prefix: 'Día ', dir: 1 });
    expect(rollPlan('1 día', 'Día 1')).toBeNull();
  });

  it('sin número o sin cambio no rueda', () => {
    expect(rollPlan('2 días', 'Mañana')).toBeNull();
    expect(rollPlan('Hoy', '3 días')).toBeNull();
    expect(rollPlan('12 días', '12 días')).toBeNull();
  });
});
