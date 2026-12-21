import type { QuestionCard, Streak } from '../questions';
import {
  packCardNote,
  packCompactNote,
  commentCountLabel,
  partnerFoldedLabel,
  questionErrorKind,
  repairPrompt,
  repairsLeftLine,
  repairView,
  brokenNote,
  repairButtonLabel,
  repairedTodayNote,
  sameChoice,
  streakLine,
  streakView,
} from '../questionCopy';

const ans = (choice: number | null) => ({
  id: 'a',
  user_id: 'u',
  text: null,
  choice,
  audio_path: null,
  audio_ms: null,
  created_at: '',
  updated_at: '',
});

describe('questionCopy', () => {
  it('escribe la racha con singular y plural', () => {
    expect(streakLine(23)).toBe('23 días seguidos contestando.');
    expect(streakLine(1)).toBe('1 día seguido contestando.');
    expect(streakLine(0)).toMatch(/Contesten hoy/);
  });

  it('escribe el aviso de recuperar ayer', () => {
    expect(repairPrompt({ current: 12, who: 'none' }, 'Ana')).toBe(
      'Se les pasó la de ayer. Contéstenla los dos antes de medianoche para salvar su racha de 12 días.',
    );
    expect(repairPrompt({ current: 1, who: 'me' }, 'Ana')).toBe(
      'Ya hiciste tu parte. Falta Ana: tiene hasta medianoche para contestar la de ayer y salvar su racha de 1 día.',
    );
    expect(repairPrompt({ current: 3, who: 'partner' }, 'Ana')).toMatch(
      /^Ana ya hizo su parte\. Contesta/,
    );
    expect(repairButtonLabel('me')).toBe('Ver la de ayer');
    expect(repairButtonLabel('none')).toBe('Contestar la de ayer');
    expect(repairedTodayNote(5, true)).toBe('¡Racha salvada! Van 5 días seguidos.');
    expect(repairedTodayNote(4, false)).toMatch(/contesten la de hoy/);
    expect(repairsLeftLine(3, 5)).toBe('Les quedan 3 de 5 recuperaciones este mes');
    expect(repairsLeftLine(1, 5)).toBe('Les queda 1 de 5 recuperación este mes');
    expect(repairsLeftLine(0, 5)).toMatch(/Ya no les quedan/);
  });

  it('decide qué mostrar de la recuperación', () => {
    const s: Streak = {
      current: 4,
      best: 9,
      today: '2026-11-04',
      today_done: false,
      today_is_repair: false,
      repair_day: '2026-11-03',
      repairs_used: 1,
      repairs_left: 4,
      repairs_per_month: 5,
      repair_mine_done: false,
      repair_partner_done: false,
      broken_day: null,
      broken_from: null,
      broken_missing: null,
      missing_days: ['2026-11-03'],
    };
    expect(repairView(s)).toEqual({
      kind: 'repair',
      day: '2026-11-03',
      current: 4,
      left: 4,
      perMonth: 5,
      who: 'none',
    });
    expect(repairView({ ...s, repair_partner_done: true })).toMatchObject({ who: 'partner' });
    expect(repairView({ ...s, repair_mine_done: true, repair_partner_done: true })).toMatchObject({
      who: 'me',
    });
    expect(repairView({ ...s, repairs_left: 0 })).toEqual({ kind: 'none' });
    expect(repairView({ ...s, repair_day: null })).toEqual({ kind: 'none' });
    expect(repairView({ ...s, today_is_repair: true, repair_day: null })).toEqual({
      kind: 'repaired_today',
      current: 4,
      todayDone: false,
    });
  });

  it('explica la racha rota solo unos días y sin culpar', () => {
    const s: Streak = {
      current: 1,
      best: 10,
      today: '2026-11-04',
      today_done: true,
      today_is_repair: false,
      repair_day: null,
      repairs_used: 0,
      repairs_left: 5,
      repairs_per_month: 5,
      repair_mine_done: false,
      repair_partner_done: false,
      broken_day: '2026-11-02',
      broken_from: 10,
      broken_missing: 'partner',
      missing_days: [],
    };
    const v = repairView(s);
    expect(v).toEqual({ kind: 'broken', day: '2026-11-02', from: 10, missing: 'partner' });
    if (v.kind !== 'broken') throw new Error('esperaba broken');
    expect(brokenNote(v, 'Ana')).toBe(
      'Se les rompió su racha de 10 días: faltó la respuesta de Ana en la del 2 de noviembre. Para la próxima: si se les pasa un día, tienen hasta la medianoche del día siguiente para recuperarlo.',
    );
    expect(brokenNote({ ...v, missing: 'me' }, 'Ana')).toMatch(/faltó tu respuesta en la del 2/);
    expect(brokenNote({ ...v, missing: null }, 'Ana')).toMatch(
      /la del 2 de noviembre se quedó sin contestar/,
    );
    // Ya pasó mucho, o la racha nueva ya superó a la rota, o era de 1 día: no se explica.
    expect(repairView({ ...s, today: '2026-11-06' })).toEqual({ kind: 'none' });
    expect(repairView({ ...s, current: 11 })).toEqual({ kind: 'none' });
    expect(repairView({ ...s, broken_from: 1 })).toEqual({ kind: 'none' });
  });

  it('cuenta comentarios', () => {
    expect(commentCountLabel(0)).toBe('Sin comentarios todavía');
    expect(commentCountLabel(1)).toBe('1 comentario');
    expect(commentCountLabel(4)).toBe('4 comentarios');
  });

  it('dice el estado de la respuesta doblada', () => {
    expect(partnerFoldedLabel('Caleb', true)).toBe('Caleb ya escribió y la dobló. Te toca.');
    expect(partnerFoldedLabel('Caleb', false)).toBe('Caleb todavía no contesta');
  });

  it('detecta si eligieron lo mismo', () => {
    const base = { mine: ans(1), partner: ans(1) } as Pick<QuestionCard, 'mine' | 'partner'>;
    expect(sameChoice(base)).toBe(true);
    expect(sameChoice({ ...base, partner: ans(2) })).toBe(false);
    expect(sameChoice({ mine: ans(null), partner: ans(null) })).toBe(false);
    expect(sameChoice({ mine: null, partner: null })).toBe(false);
    expect(sameChoice({ mine: ans(-1), partner: ans(-1) })).toBe(false);
  });

  it('clasifica los errores de pregunta', () => {
    expect(questionErrorKind({ message: 'no_questions' })).toBe('no_questions');
    expect(questionErrorKind({ code: 'question_not_found' })).toBe('not_found');
    expect(questionErrorKind(new Error('x'))).toBe('other');
    expect(questionErrorKind(null)).toBe('other');
  });

  it('resume la racha', () => {
    const s: Streak = {
      current: 4,
      best: 9,
      today: '',
      today_done: true,
      today_is_repair: false,
      repair_day: 'a',
      repairs_used: 0,
      repairs_left: 5,
      repairs_per_month: 5,
      repair_mine_done: false,
      repair_partner_done: false,
      broken_day: null,
      broken_from: null,
      broken_missing: null,
      missing_days: ['a'],
    };
    expect(streakView(s)).toEqual({ kind: 'streak', current: 4, missing: 1 });
    expect(streakView({ ...s, current: 0, missing_days: [] })).toEqual({
      kind: 'start',
      missing: 0,
    });
  });

  it('la nota de la tarjeta de un tema', () => {
    expect(packCardNote('locked', { total: 10, answered_by_both: 0 })).toBe(
      'Se abre cuando los dos quieran.',
    );
    expect(packCardNote('empty', { total: 0, answered_by_both: 0 })).toMatch(/Pronto/);
    expect(packCardNote('in_progress', { total: 12, answered_by_both: 3 })).toBe(
      '3 de 12 contestadas por los dos',
    );
    expect(packCardNote('finished', { total: 12, answered_by_both: 12 })).toBe(
      'Las 12 contestadas por los dos.',
    );
  });

  it('la nota corta de los temas', () => {
    expect(packCompactNote('in_progress', { total: 12, answered_by_both: 3 })).toBe('3 de 12');
    expect(packCompactNote('locked', { total: 12, answered_by_both: 0 })).toBe('Con candado');
  });
});
