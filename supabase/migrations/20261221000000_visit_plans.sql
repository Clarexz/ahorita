-- =============================================================================
-- v0.17 — Una visita es una sola cosa, con rango, desde que se planea (D159).
--   * visits: title y emoji; start_date puede estar en el futuro (visita planeada); end_date
--     null = "hasta nuevo aviso" (visita abierta). Ya no se liga a un evento (event_id fuera).
--   * Los eventos `kind = 'visit'` pasan a visitas: los ligados le prestan nombre, emoji y nota a
--     su visita; los sueltos se vuelven una visita de un día (si no se encima con otra). Luego se
--     borran y `events` queda solo para fechas especiales (save_event ya no acepta 'visit').
--   * Memorias: ya no se marcan como visita (fuera memories.visit_id y set_memory_visit). La app
--     las agrupa por fecha dentro de la visita en que caen.
--   * save_visit(start, end, title, emoji, place, note, id): nueva firma.
--   * get_relationship_stats: solo cuenta visitas que ya empezaron y sus días hasta hoy.
--   * notification_event: el push de visita lleva nombre, emoji y si es planeada.
-- Errores (P0001): invalid_visit, visit_overlap, visit_not_found, invalid_event.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Columnas nuevas de visits
-- -----------------------------------------------------------------------------

alter table public.visits
  add column if not exists title text
    constraint visits_title_length check (title is null or char_length(btrim(title)) between 1 and 60),
  add column if not exists emoji text
    constraint visits_emoji_length check (emoji is null or char_length(emoji) between 1 and 16);
comment on column public.visits.title is 'Nombre de la visita ("Vacaciones y besitos"); null = sin nombre.';
comment on column public.visits.emoji is 'Emoji de la visita; null = sin emoji.';

alter table public.visits alter column end_date drop not null;
alter table public.visits drop constraint if exists visits_range;
alter table public.visits add constraint visits_range
  check (end_date is null or (end_date >= start_date and end_date - start_date <= 365));
comment on column public.visits.end_date is 'Último día juntos (incluido); null = hasta nuevo aviso.';
comment on table public.visits is 'Visitas de la pareja (pasadas, en curso o planeadas), con rango de fechas. Se escriben con save_visit()/delete_visit().';

-- -----------------------------------------------------------------------------
-- 2) Eventos de visita → visitas
-- -----------------------------------------------------------------------------

-- Los ligados le dan nombre, emoji y nota a su visita (sin pisar lo que ya tenga).
update public.visits v
set title = coalesce(v.title, e.title),
    emoji = coalesce(v.emoji, e.emoji),
    note = coalesce(v.note, e.note),
    updated_at = now()
from public.events e
where e.id = v.event_id and e.kind = 'visit';

-- Los sueltos: visita de un día si no se encima con otra; si se encima, le prestan el nombre.
do $$
declare
  r record;
  v_hit uuid;
begin
  for r in
    select e.* from public.events e
    where e.kind = 'visit'
      and not exists (select 1 from public.visits v where v.event_id = e.id)
    order by e.couple_id, e.date, e.created_at
  loop
    select v.id into v_hit from public.visits v
    where v.couple_id = r.couple_id
      and v.start_date <= r.date and coalesce(v.end_date, 'infinity'::date) >= r.date
    limit 1;
    if v_hit is null then
      insert into public.visits (couple_id, created_by, start_date, end_date, title, emoji, note, created_at)
      values (r.couple_id, r.created_by, r.date, r.date, r.title, r.emoji, r.note, r.created_at);
    else
      update public.visits v
      set title = coalesce(v.title, r.title), emoji = coalesce(v.emoji, r.emoji)
      where v.id = v_hit;
    end if;
  end loop;
end;
$$;

alter table public.visits drop column if exists event_id;
delete from public.events e where e.kind = 'visit';

alter table public.events drop constraint if exists events_kind;
alter table public.events add constraint events_kind check (kind = 'custom');
comment on table public.events is 'Fechas especiales de la pareja (las visitas viven en visits). Se escriben con save_event()/delete_event().';

-- Igual que en 20261105000000_events_lists_distance.sql, pero 'visit' ya no es un tipo válido.
create or replace function public.save_event(
  p_title text,
  p_date date,
  p_kind text default 'custom',
  p_emoji text default null,
  p_recurring_yearly boolean default false,
  p_note text default null,
  p_id uuid default null
)
returns public.events
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple_id uuid := private.require_couple();
  v_event public.events;
begin
  if p_date is null or p_date < date '1900-01-01' or p_date > date '2200-12-31'
    or coalesce(p_kind, '') <> 'custom'
  then
    raise exception 'invalid_event' using errcode = 'P0001';
  end if;

  begin
    if p_id is null then
      insert into public.events (couple_id, created_by, kind, title, emoji, date, recurring_yearly, note)
      values (
        v_couple_id, v_uid, 'custom', btrim(coalesce(p_title, '')),
        nullif(btrim(coalesce(p_emoji, '')), ''), p_date, coalesce(p_recurring_yearly, false),
        nullif(btrim(coalesce(p_note, '')), '')
      )
      returning * into v_event;
    else
      update public.events e
      set kind = 'custom',
          title = btrim(coalesce(p_title, '')),
          emoji = nullif(btrim(coalesce(p_emoji, '')), ''),
          date = p_date,
          recurring_yearly = coalesce(p_recurring_yearly, false),
          note = nullif(btrim(coalesce(p_note, '')), ''),
          updated_at = now()
      where e.id = p_id and e.couple_id = v_couple_id
      returning * into v_event;
      if v_event.id is null then
        raise exception 'event_not_found' using errcode = 'P0001';
      end if;
    end if;
  exception when check_violation then
    raise exception 'invalid_event' using errcode = 'P0001';
  end;

  perform private.send_widget_push(v_couple_id, v_uid, 'events');
  return v_event;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3) Memorias: ya no se marcan como visita
-- -----------------------------------------------------------------------------

drop function if exists public.set_memory_visit(uuid, boolean, date);
drop index if exists public.memories_visit_idx;
alter table public.memories drop column if exists visit_id;

-- -----------------------------------------------------------------------------
-- 4) RPC de visitas
-- -----------------------------------------------------------------------------

drop function if exists public.save_visit(date, date, text, text, uuid, uuid);

-- Crea (p_id null) o edita una visita: pasada, en curso o planeada. p_end_date null = hasta
-- nuevo aviso. Valida rango y que no se encime con otra (una abierta llega hasta el infinito).
create or replace function public.save_visit(
  p_start_date date,
  p_end_date date default null,
  p_title text default null,
  p_emoji text default null,
  p_place text default null,
  p_note text default null,
  p_id uuid default null
)
returns public.visits
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple_id uuid := private.require_couple();
  v_visit public.visits;
  v_existing public.visits;
  v_end date := coalesce(p_end_date, 'infinity'::date);
begin
  if p_start_date is null
    or p_start_date < date '1900-01-01' or p_start_date > date '2200-12-31'
    or (p_end_date is not null and p_end_date > date '2200-12-31')
  then
    raise exception 'invalid_visit' using errcode = 'P0001';
  end if;

  if p_id is not null then
    select * into v_existing from public.visits v where v.id = p_id and v.couple_id = v_couple_id
    for update;
    if v_existing.id is null then
      raise exception 'visit_not_found' using errcode = 'P0001';
    end if;
  end if;

  -- Serializa las altas de la pareja para que dos visitas simultáneas no se encimen.
  perform 1 from public.couples c where c.id = v_couple_id for update;
  if exists (
    select 1 from public.visits v
    where v.couple_id = v_couple_id
      and v.id is distinct from p_id
      and v.start_date <= v_end and coalesce(v.end_date, 'infinity'::date) >= p_start_date
  ) then
    raise exception 'visit_overlap' using errcode = 'P0001';
  end if;

  begin
    if p_id is null then
      insert into public.visits (couple_id, created_by, start_date, end_date, title, emoji, place, note)
      values (
        v_couple_id, v_uid, p_start_date, p_end_date,
        nullif(btrim(coalesce(p_title, '')), ''), nullif(btrim(coalesce(p_emoji, '')), ''),
        nullif(btrim(coalesce(p_place, '')), ''), nullif(btrim(coalesce(p_note, '')), '')
      )
      returning * into v_visit;
    else
      update public.visits v
      set start_date = p_start_date,
          end_date = p_end_date,
          title = nullif(btrim(coalesce(p_title, '')), ''),
          emoji = nullif(btrim(coalesce(p_emoji, '')), ''),
          place = nullif(btrim(coalesce(p_place, '')), ''),
          note = nullif(btrim(coalesce(p_note, '')), ''),
          updated_at = now()
      where v.id = p_id
      returning * into v_visit;
    end if;
  exception when check_violation then
    raise exception 'invalid_visit' using errcode = 'P0001';
  end;

  if p_id is null then
    perform private.send_notification('visit', v_couple_id, v_uid, to_jsonb(v_visit));
  end if;
  -- El widget de tu pareja muestra la próxima visita.
  perform private.send_widget_push(v_couple_id, v_uid, 'events');
  return v_visit;
end;
$$;
comment on function public.save_visit(date, date, text, text, text, text, uuid) is 'Crea o edita una visita (pasada, en curso o planeada) de la pareja de auth.uid(). p_end_date null = hasta nuevo aviso.';

-- Igual que en 20261107000000_love_languages_visits_stats.sql, más el aviso al widget.
create or replace function public.delete_visit(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple_id uuid := private.require_couple();
begin
  delete from public.visits v where v.id = p_id and v.couple_id = v_couple_id;
  if not found then
    raise exception 'visit_not_found' using errcode = 'P0001';
  end if;
  perform private.send_widget_push(v_couple_id, v_uid, 'events');
end;
$$;
comment on function public.delete_visit(uuid) is 'Borra una visita de la pareja de auth.uid().';

revoke all on function public.save_visit(date, date, text, text, text, text, uuid) from public, anon;
grant execute on function public.save_visit(date, date, text, text, text, text, uuid) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 5) Estadísticas: solo visitas que ya empezaron, días hasta hoy
-- -----------------------------------------------------------------------------

-- Igual que en 20261107000000_love_languages_visits_stats.sql salvo el bloque de visitas.
create or replace function public.get_relationship_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_couple_id uuid := private.require_couple();
  v_partner uuid := private.partner_of(v_couple_id, v_uid);
  v_streak jsonb := public.get_streak();
  v_questions jsonb;
  v_games jsonb;
  v_by_game jsonb;
  v_drawings jsonb;
  v_memories jsonb;
  v_visits jsonb;
  v_today date := public.couple_today(v_couple_id);
begin
  select jsonb_build_object(
    'answered_me', (select count(*) from public.answers a
      where a.couple_id = v_couple_id and a.user_id = v_uid),
    'answered_partner', (select count(*) from public.answers a
      where a.couple_id = v_couple_id and a.user_id = v_partner),
    'answered_both', (select count(*) from (
      select a.question_id from public.answers a
      where a.couple_id = v_couple_id and a.user_id in (v_uid, v_partner)
      group by a.question_id having count(distinct a.user_id) = 2) s),
    'daily_complete', (select count(*) from public.couple_complete_days(v_couple_id)),
    'comments', (select count(*) from public.answer_comments c where c.couple_id = v_couple_id)
  ) into v_questions;

  with finished as (
    select r.game, (private.game_round_match(r, v_uid) ->> 'pct')::integer as pct
    from public.game_rounds r
    where r.couple_id = v_couple_id and r.status = 'finished'
  )
  select
    jsonb_build_object(
      'rounds', (select count(*) from finished),
      'avg_pct', (select round(avg(f.pct))::integer from finished f),
      'best_pct', (select max(f.pct) from finished f)
    ),
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'game', g.game, 'rounds', g.rounds, 'avg_pct', g.avg_pct
      ) order by g.game)
      from (
        select f.game, count(*)::integer as rounds, round(avg(f.pct))::integer as avg_pct
        from finished f group by f.game
      ) g
    ), '[]'::jsonb)
  into v_games, v_by_game;
  v_games := v_games || jsonb_build_object('by_game', v_by_game);

  select jsonb_build_object(
    'solved', count(*) filter (where c.status = 'solved'),
    'finished', count(*) filter (where c.status in ('solved', 'gave_up'))
  ) into v_drawings
  from public.drawing_challenges c where c.couple_id = v_couple_id;

  select jsonb_build_object(
    'total', (select count(*) from public.memories m where m.couple_id = v_couple_id),
    'photos', (select count(*) from public.memory_photos p where p.couple_id = v_couple_id),
    'by_month', coalesce((
      select jsonb_agg(jsonb_build_object('month', s.month, 'count', s.n) order by s.month)
      from (
        select to_char(m.happened_on, 'YYYY-MM') as month, count(*)::integer as n
        from public.memories m where m.couple_id = v_couple_id
        group by 1
      ) s
    ), '[]'::jsonb)
  ) into v_memories;

  -- Solo las que ya empezaron; una en curso (o abierta) cuenta sus días hasta hoy.
  select jsonb_build_object(
    'count', count(*),
    'days', coalesce(sum(least(coalesce(v.end_date, v_today), v_today) - v.start_date + 1), 0)
  ) into v_visits
  from public.visits v where v.couple_id = v_couple_id and v.start_date <= v_today;

  return jsonb_build_object(
    'since', public.couple_start_day(v_couple_id),
    'today', public.couple_today(v_couple_id),
    'questions', v_questions,
    'streak', jsonb_build_object('current', v_streak -> 'current', 'best', v_streak -> 'best'),
    'games', v_games,
    'drawings', v_drawings,
    'memories', v_memories,
    'visits', v_visits,
    'stories', (select count(*) from public.stories s where s.couple_id = v_couple_id),
    'moods', (select count(*) from public.moods m where m.couple_id = v_couple_id)
  );
end;
$$;
comment on function public.get_relationship_stats() is 'Estadísticas de la relación de la pareja de auth.uid() (solo agregados).';
comment on function public.get_relationship_stats() is 'Estadísticas de la relación de la pareja de auth.uid() (solo agregados).';

-- -----------------------------------------------------------------------------
-- 6) Push de visita con nombre, emoji y si es planeada
-- -----------------------------------------------------------------------------

-- Igual que en 20261125000000_question_nudges.sql; solo cambia la rama 'visit'.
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
