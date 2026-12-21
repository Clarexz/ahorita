-- =============================================================================
-- v0.17 — Recuperar la racha sin sorpresas (D160).
--   * compute_streak: el día en que se recupera ya no queda "neutral": si contestan la de ese
--     día también suma; si no, no rompe (así ninguna racha vieja baja al recalcular). Hoy cuenta
--     como hecho aunque ayer siga pendiente (solo no suma hasta recuperarlo). Devuelve además la
--     última vez que se rompió: broken_day (el día que quedó sin contestar) y broken_from (la
--     racha que se perdió).
--   * private.couple_streak(pareja, persona): la racha más quién ya hizo su parte del día por
--     recuperar (repair_mine_done / repair_partner_done) y a quién le faltó el día que se rompió
--     (broken_missing: 'me' | 'partner' | 'both'). get_streak() la usa con auth.uid().
--   * notification_event: el push de una respuesta a la pregunta de AYER dice si es para salvar
--     la racha (repair) o si ya quedó salvada (repair_saved), con la racha (streak_current).
-- =============================================================================

create or replace function private.compute_streak(
  p_today date,
  p_start date,
  p_member_count integer,
  p_completed jsonb
)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  c_per_month constant integer := 5;
  v_start date := coalesce(p_start, p_today);
  v_run integer := 0;
  v_best integer := 0;
  v_repairs date[] := '{}';   -- días (d + 1) en que se gastó una recuperación
  v_grace date;               -- día siguiente a una recuperación: suma si se contestó, nunca rompe
  v_repair_day date;
  v_today_done boolean := false;
  v_today_is_repair boolean := false;
  v_broken_day date;
  v_broken_from integer;
  v_d date;
  v_c date;
  v_used integer;
begin
  for v_d in
    select g::date from generate_series(v_start, p_today, interval '1 day') g
  loop
    v_c := nullif(p_completed ->> (v_d::text), '')::date;

    if v_grace = v_d then
      if v_d = p_today then
        v_today_is_repair := true;
      end if;
      if v_c is not null and v_c <= v_d then
        v_run := v_run + 1;
        if v_d = p_today then v_today_done := true; end if;
        if v_run > v_best then v_best := v_run; end if;
      end if;
      continue;
    end if;

    if v_d < p_today then
      select count(*)::integer into v_used from unnest(v_repairs) r
      where to_char(r, 'YYYY-MM') = to_char(v_d + 1, 'YYYY-MM');

      if v_c is not null and v_c <= v_d then
        v_run := v_run + 1;
      elsif v_c = v_d + 1 and v_run > 0 and v_used < c_per_month then
        v_run := v_run + 1;
        v_repairs := v_repairs || (v_d + 1);
        v_grace := v_d + 1;
      elsif v_d = p_today - 1 and v_run > 0 and p_member_count = 2 and v_used < c_per_month then
        -- Ayer pendiente: todavía se puede recuperar hoy.
        v_repair_day := v_d;
      else
        if v_run > 0 then
          v_broken_day := v_d;
          v_broken_from := v_run;
        end if;
        v_run := 0;
      end if;
      if v_run > v_best then v_best := v_run; end if;
    elsif v_c is not null and v_c <= v_d then
      -- Hoy contestado: está hecho, pero con ayer pendiente no suma hasta recuperarlo.
      v_today_done := true;
      if v_repair_day is null then
        v_run := v_run + 1;
        if v_run > v_best then v_best := v_run; end if;
      end if;
    end if;
  end loop;

  select count(*)::integer into v_used from unnest(v_repairs) r
  where to_char(r, 'YYYY-MM') = to_char(p_today, 'YYYY-MM');

  return jsonb_build_object(
    'current', v_run,
    'best', v_best,
    'today', p_today,
    'today_done', v_today_done,
    'today_is_repair', v_today_is_repair,
    'repair_day', v_repair_day,
    'repairs_used', v_used,
    'repairs_left', greatest(c_per_month - v_used, 0),
    'repairs_per_month', c_per_month,
    'broken_day', v_broken_day,
    'broken_from', v_broken_from,
    -- Compatibilidad con APKs viejos: a lo más el día recuperable.
    'missing_days', case when v_repair_day is null then '[]'::jsonb else jsonb_build_array(v_repair_day) end
  );
end;
$$;
comment on function private.compute_streak(date, date, integer, jsonb) is 'Racha día por día con recuperaciones (5 por mes; el día de la recuperación suma si se contestó y nunca rompe). Espejo de src/lib/streak.ts.';
revoke all on function private.compute_streak(date, date, integer, jsonb) from public, anon, authenticated;

-- La racha de una pareja vista por `p_user`: lo de compute_streak más quién ya hizo su parte del
-- día por recuperar y a quién le faltó el día que se rompió.
create or replace function private.couple_streak(p_couple_id uuid, p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date := public.couple_today(p_couple_id);
  v_partner uuid := private.partner_of(p_couple_id, p_user);
  v_completed jsonb;
  v_s jsonb;
  v_day date;
  v_qid uuid;
  v_me boolean;
  v_other boolean;
begin
  -- completed_on: día de la pareja en que llegó la última respuesta de los 2 miembros actuales.
  select coalesce(jsonb_object_agg(s.day::text, s.completed_on::text), '{}'::jsonb)
  into v_completed
  from (
    select dq.day, private.couple_day_at(p_couple_id, max(a.created_at)) as completed_on
    from public.daily_questions dq
    join public.answers a on a.couple_id = dq.couple_id and a.question_id = dq.question_id
    join public.couple_members cm on cm.couple_id = a.couple_id and cm.user_id = a.user_id
    where dq.couple_id = p_couple_id and dq.day <= v_today
    group by dq.day
    having count(distinct a.user_id) = 2
  ) s;

  v_s := private.compute_streak(
    v_today,
    public.couple_start_day(p_couple_id),
    public.couple_member_count(p_couple_id),
    v_completed
  );

  -- Día por recuperar: quién ya contestó la pregunta de ese día.
  v_day := nullif(v_s ->> 'repair_day', '')::date;
  if v_day is not null then
    select dq.question_id into v_qid from public.daily_questions dq
    where dq.couple_id = p_couple_id and dq.day = v_day;
    v_me := exists (select 1 from public.answers a
      where a.couple_id = p_couple_id and a.question_id = v_qid and a.user_id = p_user);
    v_other := v_partner is not null and exists (select 1 from public.answers a
      where a.couple_id = p_couple_id and a.question_id = v_qid and a.user_id = v_partner);
    v_s := v_s || jsonb_build_object('repair_mine_done', v_me, 'repair_partner_done', v_other);
  else
    v_s := v_s || jsonb_build_object('repair_mine_done', false, 'repair_partner_done', false);
  end if;

  -- Día en que se rompió: a quién le faltó contestar a tiempo (ese día o al siguiente).
  v_day := nullif(v_s ->> 'broken_day', '')::date;
  if v_day is not null then
    select dq.question_id into v_qid from public.daily_questions dq
    where dq.couple_id = p_couple_id and dq.day = v_day;
    v_me := exists (select 1 from public.answers a
      where a.couple_id = p_couple_id and a.question_id = v_qid and a.user_id = p_user
        and private.couple_day_at(p_couple_id, a.created_at) <= v_day + 1);
    v_other := v_partner is not null and exists (select 1 from public.answers a
      where a.couple_id = p_couple_id and a.question_id = v_qid and a.user_id = v_partner
        and private.couple_day_at(p_couple_id, a.created_at) <= v_day + 1);
    v_s := v_s || jsonb_build_object('broken_missing',
      case when v_me and not v_other then 'partner'
           when v_other and not v_me then 'me'
           else 'both' end);
  else
    v_s := v_s || jsonb_build_object('broken_missing', null);
  end if;

  return v_s;
end;
$$;
comment on function private.couple_streak(uuid, uuid) is 'Racha de la pareja vista por una persona: quién hizo su parte del día por recuperar y a quién le faltó el día que se rompió.';
revoke all on function private.couple_streak(uuid, uuid) from public, anon, authenticated;

create or replace function public.get_streak()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return private.couple_streak(public.require_couple(), auth.uid());
end;
$$;
comment on function public.get_streak() is 'Racha actual y récord de la pareja de auth.uid(), con recuperaciones del día anterior (5 por mes), quién falta por recuperar y por qué se rompió la última.';

-- Igual que en 20261221000000_visit_plans.sql; solo cambia la rama 'answer' (racha por salvar).
create or replace function private.notification_event(
  p_kind text,
  p_couple_id uuid,
  p_actor uuid,
  p_row jsonb
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
  v_tokens jsonb;
  v_prefs public.notification_prefs;
  v_data jsonb := '{}'::jsonb;
  v_question_id uuid;
  v_day date;
  v_answered boolean;
  v_streak jsonb;
begin
  if p_kind = 'test' then
    v_recipient := p_actor;
  else
    select cm.user_id into v_recipient
    from public.couple_members cm
    where cm.couple_id = p_couple_id and cm.user_id <> p_actor
    limit 1;
    -- El actor debe seguir en la pareja (filas viejas o de otra pareja no avisan).
    if v_recipient is null or not exists (
      select 1 from public.couple_members cm where cm.couple_id = p_couple_id and cm.user_id = p_actor
    ) then
      return null;
    end if;
  end if;

  select coalesce(jsonb_agg(pt.token order by pt.updated_at desc), '[]'::jsonb) into v_tokens
  from public.push_tokens pt where pt.user_id = v_recipient;
  if jsonb_array_length(v_tokens) = 0 then
    return null;
  end if;

  select * into v_prefs from public.notification_prefs np where np.user_id = v_recipient;

  if p_kind in ('answer', 'comment') then
    v_question_id := (p_row ->> 'question_id')::uuid;
    select max(dq.day) into v_day
    from public.daily_questions dq
    where dq.couple_id = p_couple_id and dq.question_id = v_question_id;
    v_answered := exists (
      select 1 from public.answers a
      where a.couple_id = p_couple_id and a.question_id = v_question_id and a.user_id = v_recipient
    );
    v_data := jsonb_build_object(
      'question_id', v_question_id,
      'day', v_day,
      'question_text', (select q.text from public.questions q where q.id = v_question_id),
      'recipient_answered', v_answered
    );
    if p_kind = 'comment' then
      v_data := v_data || jsonb_build_object(
        'comment_id', p_row ->> 'id',
        'body', case when v_answered then p_row ->> 'body' end
      );
    end if;
    -- v0.17 (D160): una respuesta a la pregunta de AYER es para salvar la racha.
    if p_kind = 'answer' and v_day = public.couple_today(p_couple_id) - 1 then
      v_streak := private.couple_streak(p_couple_id, v_recipient);
      v_data := v_data || jsonb_build_object(
        'repair', not v_answered and (v_streak ->> 'repair_day') = v_day::text,
        'repair_saved', v_answered and coalesce((v_streak ->> 'today_is_repair')::boolean, false),
        'streak_current', (v_streak ->> 'current')::integer
      );
    end if;
  elsif p_kind = 'mood' then
    v_data := jsonb_build_object('mood_id', p_row ->> 'id', 'emoji', p_row ->> 'emoji', 'note', p_row ->> 'note');
  elsif p_kind = 'nudge' then
    -- Desde la v0.16 el toque va a una pregunta: el push abre esa, dice si es la de hoy y cuántos van.
    v_question_id := (p_row ->> 'question_id')::uuid;
    if v_question_id is null then
      v_day := public.couple_today(p_couple_id);
    else
      select max(dq.day) into v_day
      from public.daily_questions dq
      where dq.couple_id = p_couple_id and dq.question_id = v_question_id;
    end if;
    v_data := jsonb_build_object(
      'nudge_id', p_row ->> 'id',
      'nudge_kind', p_row ->> 'kind',
      'question_id', v_question_id,
      'day', v_day,
      'today', v_day is not null and v_day = public.couple_today(p_couple_id),
      'question_text', (select q.text from public.questions q where q.id = v_question_id),
      'nudge_count', case when v_question_id is null then 1 else (
        select count(*) from public.nudges n
        where n.couple_id = p_couple_id and n.from_user = p_actor and n.question_id = v_question_id
      ) end
    );
  elsif p_kind = 'story' then
    v_data := jsonb_build_object(
      'story_id', p_row ->> 'id',
      'story_kind', p_row ->> 'kind',
      'text', case when p_row ->> 'kind' = 'text' then p_row ->> 'text' end
    );
  elsif p_kind = 'memory' then
    v_data := jsonb_build_object(
      'memory_id', p_row ->> 'id',
      'title', p_row ->> 'title',
      'happened_on', p_row ->> 'happened_on',
      'place_name', p_row ->> 'place_name'
    );
  elsif p_kind = 'game' then
    v_data := jsonb_build_object(
      'round_id', p_row ->> 'round_id',
      'game', p_row ->> 'game',
      'event', p_row ->> 'event',
      'match_pct', p_row -> 'match_pct'
    );
  elsif p_kind = 'drawing' then
    -- La palabra solo viaja cuando el reto ya terminó.
    v_data := jsonb_build_object(
      'drawing_id', p_row ->> 'drawing_id',
      'event', p_row ->> 'event',
      'word', case when p_row ->> 'event' in ('solved', 'gave_up') then p_row ->> 'word' end
    );
  elsif p_kind = 'story_reply' then
    v_data := jsonb_build_object(
      'story_id', p_row ->> 'story_id',
      'reply_id', p_row ->> 'id',
      'body', p_row ->> 'body',
      'story_author_id', (select s.user_id from public.stories s where s.id = (p_row ->> 'story_id')::uuid)
    );
  elsif p_kind = 'love_language' then
    -- Nunca viaja el resultado: solo que ya lo hizo y si quien recibe también.
    v_data := jsonb_build_object(
      'event', p_row ->> 'event',
      'recipient_done', coalesce((p_row ->> 'recipient_done')::boolean, false)
    );
  elsif p_kind = 'visit' then
    -- v0.17: nombre, emoji y si es planeada (empieza después de hoy). end_date null = abierta.
    v_data := jsonb_build_object(
      'visit_id', p_row ->> 'id',
      'start_date', p_row ->> 'start_date',
      'end_date', p_row ->> 'end_date',
      'place', p_row ->> 'place',
      'title', p_row ->> 'title',
      'emoji', p_row ->> 'emoji',
      'planned', (p_row ->> 'start_date')::date > public.couple_today(p_couple_id)
    );
  elsif p_kind <> 'test' then
    return null;
  end if;

  return jsonb_build_object(
    'kind', p_kind,
    'couple_id', p_couple_id,
    'actor', jsonb_build_object('id', p_actor, 'name', private.person_name(p_actor)),
    'recipient', jsonb_build_object('id', v_recipient, 'name', private.person_name(v_recipient)),
    'tokens', v_tokens,
    'prefs', jsonb_build_object(
      'answers', coalesce(v_prefs.answers, true),
      'comments', coalesce(v_prefs.comments, true),
      'moods', coalesce(v_prefs.moods, true),
      'nudges', coalesce(v_prefs.nudges, true),
      'stories', coalesce(v_prefs.stories, true),
      'memories', coalesce(v_prefs.memories, true),
      'games', coalesce(v_prefs.games, true)
    ),
    'data', v_data
  );
end;
$$;

revoke all on function private.notification_event(text, uuid, uuid, jsonb) from public, anon, authenticated;
