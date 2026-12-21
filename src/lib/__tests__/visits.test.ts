import {
  findOverlap,
  maxVisitEnd,
  justEndedVisit,
  rangesOverlap,
  validateVisit,
  visitDraftIssue,
  visitCalendar,
  visitForDate,
  visitLength,
  visitPhase,
  visitRangeLabel,
  visitStats,
  visitsHighlight,
  visitTitle,
  visitYears,
  type VisitLike,
} from '../visits';

const v = (id: string, start_date: string, end_date: string | null, title?: string): VisitLike => ({
  id,
  start_date,
  end_date,
  title,
});

describe('visitLength', () => {
  it('cuenta llegada y despedida', () => {
    expect(visitLength(v('a', '2026-10-12', '2026-10-12'))).toBe(1);
    expect(visitLength(v('a', '2026-10-12', '2026-10-18'))).toBe(7);
  });
  it('cruza fin de año y año bisiesto', () => {
    expect(visitLength(v('a', '2026-12-30', '2027-01-02'))).toBe(4);
    expect(visitLength(v('a', '2028-02-27', '2028-03-01'))).toBe(4);
    expect(visitLength(v('a', '2027-02-27', '2027-03-01'))).toBe(3);
  });
});

describe('rangesOverlap / findOverlap', () => {
  it('extremos incluidos', () => {
    expect(
      rangesOverlap(
        { start: '2026-10-01', end: '2026-10-05' },
        { start: '2026-10-05', end: '2026-10-09' },
      ),
    ).toBe(true);
    expect(
      rangesOverlap(
        { start: '2026-10-01', end: '2026-10-04' },
        { start: '2026-10-05', end: '2026-10-09' },
      ),
    ).toBe(false);
  });
  it('findOverlap ignora la propia visita', () => {
    const list = [v('a', '2026-10-01', '2026-10-05'), v('b', '2026-10-10', '2026-10-12')];
    expect(findOverlap(list, { start: '2026-10-04', end: '2026-10-06' })?.id).toBe('a');
    expect(findOverlap(list, { start: '2026-10-04', end: '2026-10-06' }, 'a')).toBeNull();
    expect(findOverlap(list, { start: '2026-10-06', end: '2026-10-09' })).toBeNull();
  });
});

describe('validateVisit', () => {
  const today = '2026-10-31';
  it('acepta planeadas y hasta nuevo aviso (D159)', () => {
    expect(validateVisit({ start: '2026-11-01', end: '2026-11-02' })).toBeNull();
    expect(validateVisit({ start: '2026-11-01', end: null })).toBeNull();
    expect(validateVisit({ start: null, end: null })).toBe('invalid_visit');
  });
  it('acepta rangos normales y visitas en curso', () => {
    expect(validateVisit({ start: '2026-10-12', end: '2026-10-18' })).toBeNull();
    expect(validateVisit({ start: today, end: today })).toBeNull();
    expect(validateVisit({ start: '2026-10-30', end: '2026-11-05' })).toBeNull();
  });
  it('rechaza lo inválido', () => {
    expect(validateVisit({ start: '2026-10-18', end: '2026-10-12' })).toBe('invalid_visit');
    expect(validateVisit({ start: null, end: '2026-10-12' })).toBe('invalid_visit');
    expect(validateVisit({ start: '2026-02-30', end: '2026-03-01' })).toBe('invalid_visit');
  });
  it('máximo 366 días', () => {
    expect(validateVisit({ start: '2025-10-31', end: '2026-10-31' })).toBeNull(); // 366
    expect(validateVisit({ start: '2025-10-30', end: '2026-10-31' })).toBe('invalid_visit'); // 367
    expect(maxVisitEnd('2025-10-31')).toBe('2026-10-31');
  });
});

describe('visitStats', () => {
  const today = '2026-10-31';

  it('sin visitas ni aniversario', () => {
    const s = visitStats([], { start: null, today });
    expect(s).toMatchObject({
      count: 0,
      daysTogether: 0,
      daysApart: 0,
      pctTogether: null,
      longestVisit: null,
      longestGap: null,
      averageGap: null,
      current: null,
      last: null,
      daysSinceLast: null,
    });
  });

  it('sin visitas pero con aniversario: todo separados', () => {
    const s = visitStats([], { start: '2026-10-22', today });
    expect(s.daysApart).toBe(10);
    expect(s.pctTogether).toBe(0);
    expect(s.daysSinceLast).toBeNull();
  });

  it('aniversario futuro y sin visitas no mide nada', () => {
    const s = visitStats([], { start: '2027-01-01', today });
    expect(s.daysApart).toBe(0);
    expect(s.pctTogether).toBeNull();
  });

  it('calcula juntos, separados, huecos y porcentaje', () => {
    // periodo 2026-10-01..2026-10-31 = 31 días
    const visits = [
      v('a', '2026-10-03', '2026-10-05'), // 3
      v('b', '2026-10-10', '2026-10-19'), // 10, hueco 4
      v('c', '2026-10-21', '2026-10-22'), // 2, hueco 1
    ];
    const s = visitStats(visits, { start: '2026-10-01', today });
    expect(s.count).toBe(3);
    expect(s.daysTogether).toBe(15);
    expect(s.daysApart).toBe(16);
    expect(s.pctTogether).toBe(48);
    expect(s.longestVisit).toBe(10);
    expect(s.longestGap).toBe(4);
    expect(s.averageGap).toBe(3); // (4 + 1) / 2 = 2.5 -> 3
    expect(s.last?.id).toBe('c');
    expect(s.current).toBeNull();
    expect(s.daysSinceLast).toBe(9);
  });

  it('el periodo arranca en la primera visita si el aniversario es posterior o no hay', () => {
    const visits = [v('a', '2026-10-20', '2026-10-22')];
    const a = visitStats(visits, { start: null, today });
    expect(a.daysTogether + a.daysApart).toBe(12);
    const b = visitStats(visits, { start: '2026-10-25', today });
    expect(b.daysTogether + b.daysApart).toBe(12);
    // aniversario anterior: se cuenta desde el aniversario
    const c = visitStats(visits, { start: '2026-10-01', today });
    expect(c.daysTogether + c.daysApart).toBe(31);
  });

  it('visita en curso: cuenta hasta hoy y está junta', () => {
    const visits = [v('a', '2026-10-28', '2026-11-04')];
    const s = visitStats(visits, { start: '2026-10-01', today });
    expect(s.current?.id).toBe('a');
    expect(s.daysTogether).toBe(4);
    expect(s.longestVisit).toBe(4);
    expect(s.daysSinceLast).toBe(0);
    expect(s.daysApart).toBe(27);
  });

  it('visita que termina hoy está en curso', () => {
    const s = visitStats([v('a', '2026-10-29', today)], { start: null, today });
    expect(s.current?.id).toBe('a');
    expect(s.pctTogether).toBe(100);
  });

  it('ignora visitas que empiezan después de hoy', () => {
    const s = visitStats([v('a', '2026-11-05', '2026-11-08')], { start: null, today });
    expect(s.count).toBe(0);
    expect(s.last).toBeNull();
  });

  it('cambio de año y bisiesto', () => {
    const visits = [v('a', '2027-12-29', '2028-01-02'), v('b', '2028-02-27', '2028-03-01')];
    const s = visitStats(visits, { start: '2027-12-01', today: '2028-03-10' });
    expect(s.daysTogether).toBe(5 + 4);
    expect(s.longestGap).toBe(55); // 3 ene .. 26 feb (2028 bisiesto): 29 + 26 = 55
    expect(s.daysSinceLast).toBe(9);
    expect(s.daysApart + s.daysTogether).toBe(101);
  });

  it('visitas pegadas no generan hueco', () => {
    const s = visitStats([v('a', '2026-10-01', '2026-10-03'), v('b', '2026-10-04', '2026-10-06')], {
      start: null,
      today,
    });
    expect(s.longestGap).toBeNull();
    expect(s.averageGap).toBeNull();
  });

  it('no depende del orden de entrada', () => {
    const visits = [v('b', '2026-10-10', '2026-10-12'), v('a', '2026-10-01', '2026-10-02')];
    const s = visitStats(visits, { start: null, today });
    expect(s.longestGap).toBe(7);
    expect(s.last?.id).toBe('b');
  });
});

describe('visitCalendar / visitYears', () => {
  it('marca juntos, hoy y futuro', () => {
    const cal = visitCalendar([v('a', '2026-10-29', '2026-11-02')], 2026, '2026-10-31');
    expect(cal).toHaveLength(12);
    const oct = cal[9]!;
    expect(oct.days).toHaveLength(31);
    expect(oct.days.filter((d) => d.together).map((d) => d.day)).toEqual([29, 30, 31]);
    expect(oct.days.find((d) => d.today)?.day).toBe(31);
    expect(oct.days.find((d) => d.day === 30)?.future).toBe(false);
    // Lo que falta de una visita en curso se marca como planeado, no como juntos.
    expect(cal[10]!.days.filter((d) => d.together)).toEqual([]);
    expect(cal[10]!.days.filter((d) => d.planned).map((d) => d.day)).toEqual([1, 2]);
    expect(cal[10]!.days[0]?.future).toBe(true);
  });
  it('febrero bisiesto y desfase de semana (lunes primero)', () => {
    const cal = visitCalendar([], 2028, '2026-10-31');
    expect(cal[1]!.days).toHaveLength(29);
    expect(visitCalendar([], 2027, '2026-10-31')[1]!.days).toHaveLength(28);
    // 1 ene 2026 fue jueves -> 3 casillas vacías; 1 oct 2026 fue jueves
    expect(visitCalendar([], 2026, '2026-10-31')[0]!.offset).toBe(3);
    // 1 ene 2024 fue lunes
    expect(visitCalendar([], 2024, '2026-10-31')[0]!.offset).toBe(0);
    // 1 sep 2024 fue domingo
    expect(visitCalendar([], 2024, '2026-10-31')[8]!.offset).toBe(6);
  });
  it('años sin huecos e incluye el actual', () => {
    expect(visitYears([], '2026-10-31')).toEqual([2026]);
    expect(
      visitYears(
        [v('a', '2024-05-01', '2024-05-03'), v('b', '2026-12-30', '2027-01-02')],
        '2026-10-31',
      ),
    ).toEqual([2024, 2025, 2026, 2027]);
  });
});

describe('visitRangeLabel', () => {
  it('formatos', () => {
    expect(visitRangeLabel(v('a', '2026-10-12', '2026-10-18'))).toBe('12–18 oct 2026');
    expect(visitRangeLabel(v('a', '2026-09-28', '2026-10-02'))).toBe('28 sep – 2 oct 2026');
    expect(visitRangeLabel(v('a', '2026-10-12', '2026-10-12'))).toBe('12 oct 2026');
    expect(visitRangeLabel(v('a', '2026-12-28', '2027-01-03'))).toBe('28 dic 2026 – 3 ene 2027');
    expect(visitRangeLabel(v('a', '2026-12-18', null))).toBe('Desde el 18 dic 2026');
  });
});

describe('visitsHighlight', () => {
  it('resume las visitas para el bloque de Memorias', () => {
    const base = { count: 0, current: null, daysSinceLast: null, daysTogether: 0 };
    expect(visitsHighlight(base, '2026-10-10')).toBeNull();
    const current = { id: 'v', start_date: '2026-10-08', end_date: '2026-10-12' };
    expect(visitsHighlight({ ...base, count: 1, current, daysSinceLast: 0 }, '2026-10-10')).toEqual(
      { value: 'Juntos', label: 'Día 3 de esta visita' },
    );
    expect(visitsHighlight({ ...base, count: 2, daysSinceLast: 1 }, '2026-10-10')?.label).toBe(
      'día sin verse',
    );
    expect(visitsHighlight({ ...base, count: 2, daysSinceLast: 12 }, '2026-10-10')).toMatchObject({
      value: '12',
      label: 'días sin verse',
    });
  });
});

describe('visitas abiertas (hasta nuevo aviso)', () => {
  const today = '2026-12-21';
  it('cuentan hasta hoy en estadísticas', () => {
    const s = visitStats([v('a', '2026-12-18', null)], { start: null, today });
    expect(s.current?.id).toBe('a');
    expect(s.daysTogether).toBe(4);
    expect(s.daysSinceLast).toBe(0);
  });
  it('se enciman con todo lo que venga después', () => {
    expect(
      rangesOverlap({ start: '2027-05-01', end: '2027-05-02' }, { start: '2026-12-18', end: null }),
    ).toBe(true);
    expect(
      rangesOverlap({ start: '2026-12-01', end: '2026-12-17' }, { start: '2026-12-18', end: null }),
    ).toBe(false);
  });
  it('el calendario marca juntos hasta hoy y nada después', () => {
    const dec = visitCalendar([v('a', '2026-12-18', null)], 2026, today)[11]!;
    expect(dec.days.filter((d) => d.together).map((d) => d.day)).toEqual([18, 19, 20, 21]);
    expect(dec.days.some((d) => d.planned)).toBe(false);
  });
  it('visitLength sin fin cuenta hasta hoy', () => {
    expect(visitLength(v('a', '2026-12-18', null), today)).toBe(4);
  });
});

describe('visitCalendar: planeadas', () => {
  it('los días de una visita futura son planned, no together', () => {
    const dec = visitCalendar([v('a', '2026-12-28', '2026-12-30')], 2026, '2026-12-21')[11]!;
    expect(dec.days.filter((d) => d.planned).map((d) => d.day)).toEqual([28, 29, 30]);
    expect(dec.days.some((d) => d.together)).toBe(false);
  });
});

describe('visitPhase', () => {
  const today = '2026-12-21';
  it('juntos: día de la visita y cuántos quedan', () => {
    const p = visitPhase([v('a', '2026-12-19', '2026-12-30', 'Vacaciones')], today);
    expect(p).toMatchObject({ phase: 'together', day: 3, totalDays: 12, daysLeft: 9 });
  });
  it('juntos hasta nuevo aviso: sin total ni días restantes', () => {
    const p = visitPhase([v('a', '2026-12-19', null)], today);
    expect(p).toMatchObject({ phase: 'together', day: 3, totalDays: null, daysLeft: null });
  });
  it('el último día también es juntos, con 0 restantes', () => {
    expect(visitPhase([v('a', '2026-12-15', today)], today)).toMatchObject({
      phase: 'together',
      daysLeft: 0,
    });
  });
  it('planeada: la más próxima, con la última despedida para medir la espera', () => {
    const p = visitPhase(
      [
        v('old', '2026-11-01', '2026-11-03'),
        v('far', '2027-03-01', '2027-03-02'),
        v('next', '2027-01-05', '2027-01-08'),
      ],
      today,
    );
    expect(p).toMatchObject({ phase: 'planned', daysUntil: 15, lastEnd: '2026-11-03' });
    expect(p.phase === 'planned' && p.visit.id).toBe('next');
  });
  it('separados sin plan: días desde la última; nunca se han visto: null', () => {
    expect(visitPhase([v('a', '2026-12-10', '2026-12-20')], today)).toMatchObject({
      phase: 'apart',
      daysSince: 1,
    });
    expect(visitPhase([], today)).toEqual({ phase: 'apart', last: null, daysSince: null });
  });
});

describe('justEndedVisit', () => {
  const today = '2026-12-21';
  it('la que terminó hace 1 a 3 días', () => {
    expect(justEndedVisit([v('a', '2026-12-10', '2026-12-20')], today)?.id).toBe('a');
    expect(justEndedVisit([v('a', '2026-12-10', '2026-12-18')], today)?.id).toBe('a');
    expect(justEndedVisit([v('a', '2026-12-10', '2026-12-17')], today)).toBeNull();
  });
  it('no mientras están juntos ni si nunca terminó', () => {
    expect(justEndedVisit([v('a', '2026-12-10', today)], today)).toBeNull();
    expect(justEndedVisit([v('a', '2026-12-10', null)], today)).toBeNull();
    expect(justEndedVisit([], today)).toBeNull();
  });
});

describe('visitForDate / visitTitle', () => {
  const today = '2026-12-21';
  it('encuentra la visita que cubre la fecha (abiertas hasta hoy)', () => {
    const visits = [v('a', '2026-12-01', '2026-12-03'), v('b', '2026-12-18', null)];
    expect(visitForDate(visits, '2026-12-02', today)?.id).toBe('a');
    expect(visitForDate(visits, '2026-12-20', today)?.id).toBe('b');
    expect(visitForDate(visits, '2026-12-10', today)).toBeNull();
    expect(visitForDate(visits, '2026-12-25', today)).toBeNull();
  });
  it('nombre con emoji o respaldo', () => {
    expect(visitTitle({ title: 'Vacaciones y besitos', emoji: '💋' })).toBe(
      '💋 Vacaciones y besitos',
    );
    expect(visitTitle({ title: '  ', emoji: null })).toBe('Su visita');
    expect(visitTitle({ title: null, emoji: null }, 'Su próxima visita')).toBe('Su próxima visita');
  });
});

describe('visitDraftIssue', () => {
  const visits = [v('a', '2026-12-01', '2026-12-05'), v('b', '2027-02-01', null)];
  it('acepta planeadas y abiertas sin choque', () => {
    expect(visitDraftIssue(visits, { start: '2026-12-20', end: '2026-12-27' })).toBeNull();
    expect(visitDraftIssue([], { start: '2026-12-20', end: null })).toBeNull();
  });
  it('fechas inválidas y rango al revés', () => {
    expect(visitDraftIssue(visits, { start: '', end: null })).toEqual({
      field: 'start',
      code: 'invalid',
    });
    expect(visitDraftIssue(visits, { start: '2026-12-20', end: 'x' })?.code).toBe('invalid');
    expect(visitDraftIssue(visits, { start: '2026-12-20', end: '2026-12-10' })?.code).toBe(
      'end_before_start',
    );
    expect(visitDraftIssue([], { start: '2026-01-01', end: '2027-06-01' })?.code).toBe('too_long');
  });
  it('encimada: dice con cuál choca; una abierta choca con todo lo posterior', () => {
    const a = visitDraftIssue(visits, { start: '2026-12-05', end: '2026-12-08' });
    expect(a).toMatchObject({ code: 'overlap', clash: { id: 'a' } });
    const b = visitDraftIssue(visits, { start: '2027-03-01', end: '2027-03-02' });
    expect(b).toMatchObject({ code: 'overlap', clash: { id: 'b' } });
    expect(visitDraftIssue(visits, { start: '2027-02-10', end: null }, 'b')).toBeNull();
  });
});
