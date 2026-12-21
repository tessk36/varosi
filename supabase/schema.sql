-- Kolodko-vadászat – Supabase adatbázis
-- Futtatás: Supabase Dashboard → SQL Editor → illeszd be az egészet → Run.
-- Újrafuttatható: a függvényeket felülírja, a táblákat csak akkor hozza létre, ha még nincsenek.
--
-- Biztonsági modell: a táblákhoz a böngésző (anon kulcs) közvetlenül NEM fér hozzá.
-- Minden művelet a lenti RPC függvényeken át megy, amelyek a szerveren számolnak
-- távolságot, ellenőrzik a választ, rögzítik az időbélyeget és pontoznak.
-- A helyes válasz indexe sosem kerül le a csapatok telefonjára.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  gm_secret text not null,
  name text not null,
  age_group text not null default 'adult',
  radius_m int not null default 10,
  status text not null default 'draft' check (status in ('draft','running','finished')),
  settings jsonb not null default '{}',
  start_info jsonb,
  finish_info jsonb,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create table if not exists stations (
  game_id uuid not null references games on delete cascade,
  ord int not null,
  name text not null,
  lat float8 not null,
  lon float8 not null,
  address text,
  clue text,
  story text,
  primary key (game_id, ord)
);

create table if not exists questions (
  id bigserial primary key,
  game_id uuid not null references games on delete cascade,
  station_ord int not null,
  age_group text not null,
  theme text,
  text text not null,
  options jsonb not null,
  correct_idx int not null check (correct_idx between 0 and 3),
  hint text
);
create index if not exists questions_lookup on questions (game_id, station_ord, age_group);

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  name text not null,
  members text,
  age_group text not null,
  current_ord int not null default 1,
  q_offset int not null default 0,
  tries int not null default 0,
  hint_used boolean not null default false,
  arrived boolean not null default false,
  score int not null default 0,
  last_lat float8,
  last_lon float8,
  last_ts timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists teams_unique_name on teams (game_id, lower(name));
-- 2026-11: visszalépési PIN (adatvesztés / telefoncsere esetére)
alter table teams add column if not exists pin text;
alter table teams add column if not exists pin_fails int not null default 0;
update teams set pin = lpad((floor(random() * 10000))::int::text, 4, '0') where pin is null;

create table if not exists events (
  id bigserial primary key,
  game_id uuid not null references games on delete cascade,
  team_id uuid not null references teams on delete cascade,
  station_ord int,
  kind text not null,              -- arrive | answer | hint | skip | manual_unlock | finish
  question_id bigint,
  correct boolean,
  points int not null default 0,
  lat float8, lon float8, acc float8,
  server_ts timestamptz not null default clock_timestamp()
);
create index if not exists events_game on events (game_id, station_ord, kind);

alter table games enable row level security;
alter table stations enable row level security;
alter table questions enable row level security;
alter table teams enable row level security;
alter table events enable row level security;
revoke all on games, stations, questions, teams, events from anon, authenticated;

-- ---------- segédfüggvények ----------

create or replace function hav(lat1 float8, lon1 float8, lat2 float8, lon2 float8)
returns float8 language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)))
$$;

create or replace function _pt(g games, k text, d int)
returns int language sql immutable as $$
  select coalesce((g.settings -> 'points' ->> k)::int, d)
$$;

create or replace function _gm(p_code text, p_secret text)
returns games language plpgsql security definer set search_path = public, extensions as $$
declare g games;
begin
  select * into g from games where code = upper(trim(p_code)) and gm_secret = p_secret;
  if not found then raise exception 'Hibás játékkód vagy játékmester-kulcs.'; end if;
  return g;
end $$;

create or replace function _team(p_token uuid)
returns teams language plpgsql security definer set search_path = public, extensions as $$
declare t teams;
begin
  select * into t from teams where token = p_token for update;
  if not found then raise exception 'Ismeretlen csapat. Csatlakozzatok újra a játékkóddal.'; end if;
  return t;
end $$;

-- Aktuális kérdés: először a csapat korosztályának kérdései (csapatonként más sorrendben),
-- utánuk a többi korosztályé. Rossz válasz után (tries+1) mindig a következő, MÁSIK kérdés jön.
create or replace function _question(t teams)
returns questions language plpgsql stable security definer set search_path = public, extensions as $$
declare q questions; n int;
begin
  select count(*) into n from questions where game_id = t.game_id and station_ord = t.current_ord;
  if n = 0 then return null; end if;
  select * into q from questions
   where game_id = t.game_id and station_ord = t.current_ord
   order by (age_group = t.age_group) desc, ((id + t.q_offset) % 997), id
   offset (t.tries % n) limit 1;
  return q;
end $$;

create or replace function _state(t teams)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare g games; s stations; q questions; n int; res jsonb;
begin
  select * into g from games where id = t.game_id;
  select count(*) into n from stations where game_id = g.id;
  res := jsonb_build_object(
    'game', jsonb_build_object('code', g.code, 'name', g.name, 'status', g.status,
      'radius_m', g.radius_m, 'station_count', n, 'start_info', g.start_info,
      'finish_info', g.finish_info, 'started_at', g.started_at),
    'team', jsonb_build_object('id', t.id, 'name', t.name, 'members', t.members,
      'age_group', t.age_group, 'score', t.score, 'current_ord', t.current_ord,
      'finished', t.finished_at is not null, 'finished_at', t.finished_at,
      'arrived', t.arrived, 'hint_used', t.hint_used, 'tries', t.tries, 'pin', t.pin),
    'station', null, 'question', null);
  if g.status = 'running' and t.finished_at is null then
    select * into s from stations where game_id = g.id and ord = t.current_ord;
    res := res || jsonb_build_object('station', jsonb_build_object('ord', s.ord, 'name', s.name,
      'lat', s.lat, 'lon', s.lon, 'address', s.address, 'clue', s.clue));
    if t.arrived then
      q := _question(t);
      if q.id is not null then
        res := res || jsonb_build_object('question', jsonb_build_object('id', q.id, 'text', q.text,
          'options', q.options, 'theme', q.theme, 'story', s.story,
          'hint', case when t.hint_used then q.hint end));
      end if;
    end if;
  end if;
  return res;
end $$;

-- állomás lezárása és továbblépés (helyes válasz vagy kihagyás után); visszaadja a célbonuszt
create or replace function _advance(t teams, p_points int)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare g games; n int; frank int; fin jsonb; fbonus int := 0;
begin
  select * into g from games where id = t.game_id;
  select count(*) into n from stations where game_id = g.id;
  if t.current_ord >= n then
    select count(*) into frank from teams where game_id = g.id and finished_at is not null;
    fin := coalesce(g.settings -> 'points' -> 'finish', '[10,6,3]');
    fbonus := coalesce((fin ->> frank)::int, 0);
    update teams set score = score + p_points + fbonus, current_ord = current_ord + 1,
           tries = 0, hint_used = false, arrived = false, finished_at = clock_timestamp() where id = t.id;
    insert into events (game_id, team_id, station_ord, kind, points) values (g.id, t.id, n, 'finish', fbonus);
  else
    update teams set score = score + p_points, current_ord = current_ord + 1,
           tries = 0, hint_used = false, arrived = false where id = t.id;
  end if;
  return fbonus;
end $$;

-- ---------- játékmester ----------

create or replace function gm_create_game(p jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games; c text; n int;
begin
  if coalesce(trim(p ->> 'name'), '') = '' then raise exception 'Adj nevet a játéknak.'; end if;
  n := jsonb_array_length(coalesce(p -> 'stations', '[]'));
  if n < 1 or n > 15 then raise exception 'Az állomások száma 1 és 15 között lehet.'; end if;
  loop
    c := substr(translate(upper(encode(gen_random_bytes(9), 'base64')), '+/=0O1IL', ''), 1, 5);
    exit when length(c) = 5 and not exists (select 1 from games where code = c);
  end loop;
  insert into games (code, gm_secret, name, age_group, radius_m, settings, start_info, finish_info)
  values (c, encode(gen_random_bytes(12), 'hex'), trim(p ->> 'name'),
          coalesce(nullif(p ->> 'age_group', ''), 'adult'),
          greatest(3, coalesce((p ->> 'radius_m')::int, 10)),
          coalesce(p -> 'settings', '{}'), p -> 'start_info', p -> 'finish_info')
  returning * into g;
  insert into stations (game_id, ord, name, lat, lon, address, clue, story)
  select g.id, (x ->> 'ord')::int, x ->> 'name', (x ->> 'lat')::float8, (x ->> 'lon')::float8,
         x ->> 'address', x ->> 'clue', x ->> 'story'
    from jsonb_array_elements(p -> 'stations') x;
  insert into questions (game_id, station_ord, age_group, theme, text, options, correct_idx, hint)
  select g.id, (x ->> 'station_ord')::int, x ->> 'age_group', x ->> 'theme', x ->> 'text',
         x -> 'options', (x ->> 'correct_idx')::int, x ->> 'hint'
    from jsonb_array_elements(coalesce(p -> 'questions', '[]')) x;
  return jsonb_build_object('code', g.code, 'secret', g.gm_secret);
end $$;

create or replace function gm_start(p_code text, p_secret text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games;
begin
  g := _gm(p_code, p_secret);
  update games set status = 'running', started_at = coalesce(started_at, now()), finished_at = null where id = g.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function gm_finish(p_code text, p_secret text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games;
begin
  g := _gm(p_code, p_secret);
  update games set status = 'finished', finished_at = now() where id = g.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function gm_unlock(p_code text, p_secret text, p_team uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games; t teams;
begin
  g := _gm(p_code, p_secret);
  update teams set arrived = true where id = p_team and game_id = g.id and finished_at is null returning * into t;
  if not found then raise exception 'A csapat nem található vagy már célba ért.'; end if;
  insert into events (game_id, team_id, station_ord, kind) values (g.id, t.id, t.current_ord, 'manual_unlock');
  return jsonb_build_object('ok', true);
end $$;

create or replace function gm_overview(p_code text, p_secret text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games;
begin
  g := _gm(p_code, p_secret);
  return jsonb_build_object(
    'game', to_jsonb(g) - 'gm_secret' - 'id',
    'stations', (select coalesce(jsonb_agg(to_jsonb(s) - 'game_id' order by s.ord), '[]') from stations s where s.game_id = g.id),
    'questions', (select coalesce(jsonb_agg(jsonb_build_object('station_ord', station_ord, 'age_group', age_group, 'theme', theme,
                    'text', text, 'options', options, 'correct_idx', correct_idx, 'hint', hint) order by station_ord, id), '[]')
                    from questions where game_id = g.id),
    'question_counts', (select coalesce(jsonb_object_agg(x.station_ord::text, x.c), '{}')
                          from (select station_ord, count(*) c from questions where game_id = g.id group by 1) x),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'members', members,
                'age_group', age_group, 'score', score, 'current_ord', current_ord, 'arrived', arrived,
                'tries', tries, 'hint_used', hint_used, 'finished_at', finished_at, 'pin', pin,
                'last_lat', last_lat, 'last_lon', last_lon, 'last_ts', last_ts)
                order by score desc, finished_at asc nulls last), '[]') from teams where game_id = g.id),
    'events', (select coalesce(jsonb_agg(e order by e.server_ts desc), '[]') from (
                 select ev.kind, ev.station_ord, ev.correct, ev.points, ev.server_ts, tm.name as team
                   from events ev join teams tm on tm.id = ev.team_id
                  where ev.game_id = g.id order by ev.server_ts desc limit 60) e));
end $$;

create or replace function gm_set_cert(p_code text, p_secret text, p jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games;
begin
  g := _gm(p_code, p_secret);
  update games set settings = settings
      || jsonb_build_object('cert_title', left(coalesce(p ->> 'cert_title', ''), 80))
      || jsonb_build_object('cert_bg', left(coalesce(nullif(p ->> 'cert_bg', ''), 'klasszikus'), 30))
      || jsonb_build_object('signer', jsonb_build_object(
           'name', left(coalesce(p -> 'signer' ->> 'name', ''), 40),
           'title', left(coalesce(p -> 'signer' ->> 'title', ''), 40)))
      || jsonb_build_object('cert_orient', case when p ->> 'cert_orient' in ('portrait', 'landscape') then p ->> 'cert_orient' else '' end)
      || jsonb_build_object('city', left(coalesce(nullif(p ->> 'city', ''), settings ->> 'city', 'Budapest'), 40))
   where id = g.id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- csapatok ----------

create or replace function team_join(p_code text, p_name text, p_members text, p_age text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games; t teams;
begin
  select * into g from games where code = upper(trim(p_code));
  if not found then raise exception 'Nincs ilyen játékkód.'; end if;
  if g.status = 'finished' then raise exception 'Ez a játék már véget ért.'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Add meg a csapat nevét.'; end if;
  if exists (select 1 from teams where game_id = g.id and lower(name) = lower(trim(p_name))) then
    raise exception 'Ez a csapatnév már foglalt ebben a játékban.';
  end if;
  insert into teams (game_id, name, members, age_group, q_offset, pin)
  values (g.id, trim(p_name), p_members, coalesce(nullif(p_age, ''), g.age_group), floor(random() * 1000)::int,
          lpad((floor(random() * 10000))::int::text, 4, '0'))
  returning * into t;
  return jsonb_build_object('token', t.token) || _state(t);
end $$;

-- visszalépés másik telefonról / törölt böngészőadat után: játékkód + csapatnév + 4 jegyű PIN
create or replace function team_recover(p_code text, p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games; t teams;
begin
  select * into g from games where code = upper(trim(p_code));
  if not found then raise exception 'Nincs ilyen játékkód.'; end if;
  select * into t from teams where game_id = g.id and lower(name) = lower(trim(p_name)) for update;
  if not found then raise exception 'Nincs ilyen nevű csapat ebben a játékban.'; end if;
  if t.pin_fails >= 10 then raise exception 'Túl sok hibás PIN. Kérjétek a játékmestert: ő látja a csapat PIN-kódját.'; end if;
  if t.pin is distinct from trim(p_pin) then
    update teams set pin_fails = pin_fails + 1 where id = t.id;
    return jsonb_build_object('error', 'Hibás PIN-kód.');
  end if;
  update teams set pin_fails = 0 where id = t.id returning * into t;
  return jsonb_build_object('token', t.token) || _state(t);
end $$;

create or replace function team_state(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
begin
  return _state(_team(p_token));
end $$;

create or replace function team_checkin(p_token uuid, p_lat float8, p_lon float8, p_acc float8)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare t teams; g games; s stations; d float8; tol float8;
begin
  t := _team(p_token);
  select * into g from games where id = t.game_id;
  update teams set last_lat = p_lat, last_lon = p_lon, last_ts = now() where id = t.id;
  if g.status <> 'running' or t.finished_at is not null then return _state(t); end if;
  select * into s from stations where game_id = g.id and ord = t.current_ord;
  d := hav(p_lat, p_lon, s.lat, s.lon);
  -- 10 m + a telefon által jelzett pontosság, legfeljebb +15 m
  tol := g.radius_m + least(greatest(coalesce(p_acc, 15), 0), 15);
  if d <= tol and not t.arrived then
    update teams set arrived = true where id = t.id returning * into t;
    insert into events (game_id, team_id, station_ord, kind, lat, lon, acc)
    values (g.id, t.id, t.current_ord, 'arrive', p_lat, p_lon, p_acc);
  end if;
  return _state(t) || jsonb_build_object('distance', round(d::numeric, 1), 'tolerance', round(tol::numeric, 1));
end $$;

create or replace function team_hint(p_token uuid)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare t teams; g games; pen int;
begin
  t := _team(p_token);
  select * into g from games where id = t.game_id;
  if g.status <> 'running' or not t.arrived or t.finished_at is not null then return _state(t); end if;
  if not t.hint_used then
    pen := _pt(g, 'hint', -3);
    update teams set hint_used = true, score = score + pen where id = t.id returning * into t;
    insert into events (game_id, team_id, station_ord, kind, points) values (g.id, t.id, t.current_ord, 'hint', pen);
  end if;
  return _state(t);
end $$;

create or replace function team_answer(p_token uuid, p_question bigint, p_idx int)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare t teams; g games; q questions; s stations; arank int;
        base int; bonus int := 0; fbonus int := 0; arr jsonb; rev jsonb;
begin
  t := _team(p_token);
  select * into g from games where id = t.game_id;
  if g.status <> 'running' then raise exception 'A játék jelenleg nem fut.'; end if;
  if t.finished_at is not null then raise exception 'Már célba értetek.'; end if;
  if not t.arrived then raise exception 'Előbb érjetek az állomáshoz.'; end if;
  q := _question(t);
  if q.id is distinct from p_question then raise exception 'Ez a kérdés már nem aktuális, frissítsd az oldalt.'; end if;
  select * into s from stations where game_id = g.id and ord = t.current_ord;
  rev := jsonb_build_object('text', q.text, 'options', q.options, 'chosen_idx', p_idx,
                            'correct_idx', q.correct_idx, 'correct_text', q.options ->> q.correct_idx,
                            'story', s.story, 'station', s.name);

  if p_idx = q.correct_idx then
    base := case t.tries when 0 then _pt(g, 'first', 10) when 1 then _pt(g, 'second', 6) else _pt(g, 'later', 3) end;
    -- érkezési sorrend: hányadik csapat zárta le ezt az állomást helyes válasszal (szerveridő szerint)
    select count(distinct team_id) into arank from events
     where game_id = g.id and station_ord = t.current_ord and kind = 'answer' and correct;
    arr := coalesce(g.settings -> 'points' -> 'arrival', '[5,3,1]');
    bonus := coalesce((arr ->> arank)::int, 0);
    insert into events (game_id, team_id, station_ord, kind, question_id, correct, points)
    values (g.id, t.id, t.current_ord, 'answer', q.id, true, base + bonus);
    fbonus := _advance(t, base + bonus);
    select * into t from teams where id = t.id;
    return jsonb_build_object('correct', true, 'points', base, 'bonus', bonus, 'rank', arank + 1,
                              'finish_bonus', fbonus, 'reveal', rev) || _state(t);
  else
    insert into events (game_id, team_id, station_ord, kind, question_id, correct)
    values (g.id, t.id, t.current_ord, 'answer', q.id, false);
    update teams set tries = tries + 1 where id = t.id returning * into t;
    -- a rossz kérdés helyes válasza megmutatható: a csapat már egy MÁSIK kérdést kap
    return jsonb_build_object('correct', false, 'reveal', rev - 'story') || _state(t);
  end if;
end $$;

-- „Nem tudjuk” – az állomás 0 ponttal lezárul, a helyes válasz és a történet megjelenik
create or replace function team_skip(p_token uuid, p_question bigint)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare t teams; g games; q questions; s stations; fbonus int; rev jsonb;
begin
  t := _team(p_token);
  select * into g from games where id = t.game_id;
  if g.status <> 'running' then raise exception 'A játék jelenleg nem fut.'; end if;
  if t.finished_at is not null then raise exception 'Már célba értetek.'; end if;
  if not t.arrived then raise exception 'Előbb érjetek az állomáshoz.'; end if;
  q := _question(t);
  if q.id is distinct from p_question then raise exception 'Ez a kérdés már nem aktuális, frissítsd az oldalt.'; end if;
  select * into s from stations where game_id = g.id and ord = t.current_ord;
  rev := jsonb_build_object('text', q.text, 'options', q.options, 'chosen_idx', null,
                            'correct_idx', q.correct_idx, 'correct_text', q.options ->> q.correct_idx,
                            'story', s.story, 'station', s.name);
  insert into events (game_id, team_id, station_ord, kind, question_id, points) values (g.id, t.id, t.current_ord, 'skip', q.id, 0);
  fbonus := _advance(t, 0);
  select * into t from teams where id = t.id;
  return jsonb_build_object('skipped', true, 'finish_bonus', fbonus, 'reveal', rev) || _state(t);
end $$;

-- ---------- nyilvános eredménytábla ----------

create or replace function board(p_code text)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare g games; n int;
begin
  select * into g from games where code = upper(trim(p_code));
  if not found then raise exception 'Nincs ilyen játékkód.'; end if;
  select count(*) into n from stations where game_id = g.id;
  return jsonb_build_object(
    'game', jsonb_build_object('code', g.code, 'name', g.name, 'status', g.status, 'station_count', n,
                               'started_at', g.started_at, 'finished_at', g.finished_at,
                               'signer', g.settings -> 'signer', 'cert_title', g.settings ->> 'cert_title',
                               'cert_bg', coalesce(g.settings ->> 'cert_bg', 'klasszikus'),
                               'cert_orient', coalesce(g.settings ->> 'cert_orient', ''),
                               'city', coalesce(g.settings ->> 'city', 'Budapest'),
                               'finish_name', g.finish_info ->> 'name'),
    'teams', (select coalesce(jsonb_agg(jsonb_build_object('id', tm.id, 'name', tm.name, 'members', tm.members,
                'score', tm.score, 'current_ord', tm.current_ord, 'finished_at', tm.finished_at, 'created_at', tm.created_at,
                'done', least(tm.current_ord - 1, n),
                'hints', (select count(*) from events e where e.team_id = tm.id and e.kind = 'hint'),
                'wrongs', (select count(*) from events e where e.team_id = tm.id and e.kind = 'answer' and not e.correct),
                'skips', (select count(*) from events e where e.team_id = tm.id and e.kind = 'skip'),
                'first_try', (select count(*) from events e where e.team_id = tm.id and e.kind = 'answer' and e.correct
                               and not exists (select 1 from events w where w.team_id = tm.id and w.station_ord = e.station_ord
                                                and w.kind = 'answer' and not w.correct)))
                order by tm.score desc, tm.finished_at asc nulls last, tm.current_ord desc), '[]')
                from teams tm where tm.game_id = g.id));
end $$;

-- ---------- jogosultságok ----------

revoke execute on function
  hav(float8, float8, float8, float8), _pt(games, text, int), _gm(text, text), _team(uuid),
  _question(teams), _state(teams), _advance(teams, int),
  gm_create_game(jsonb), gm_start(text, text), gm_finish(text, text), gm_unlock(text, text, uuid),
  gm_overview(text, text), gm_set_cert(text, text, jsonb), team_join(text, text, text, text), team_state(uuid),
  team_checkin(uuid, float8, float8, float8), team_hint(uuid), team_answer(uuid, bigint, int), board(text),
  team_recover(text, text, text), team_skip(uuid, bigint)
from public, anon, authenticated;
grant execute on function
  gm_create_game(jsonb), gm_start(text, text), gm_finish(text, text), gm_unlock(text, text, uuid),
  gm_overview(text, text), gm_set_cert(text, text, jsonb), team_join(text, text, text, text), team_state(uuid),
  team_checkin(uuid, float8, float8, float8), team_hint(uuid), team_answer(uuid, bigint, int), board(text),
  team_recover(text, text, text), team_skip(uuid, bigint)
to anon, authenticated;

-- ---------- Városi felfedező: automatikus ébrentartás (ping) ----------
-- Az ingyenes Supabase-projekt kb. egy hét kevés forgalom után szünetel. A Netlify ütemezett függvénye
-- (netlify/functions/keepalive.mjs) naponta egyszer meghívja ezt a függvényt, amely egy heartbeat sor
-- időbélyegét frissíti. A játékadatokhoz nem nyúl. Újrafuttatható.

create table if not exists heartbeat (
  id int primary key default 1 check (id = 1),
  last_ping timestamptz not null default now(),
  pings bigint not null default 0
);
alter table heartbeat enable row level security;
revoke all on heartbeat from anon, authenticated;

create or replace function ping()
returns jsonb language plpgsql security definer set search_path = public as $$
declare r heartbeat;
begin
  insert into heartbeat (id, last_ping, pings) values (1, now(), 1)
  on conflict (id) do update set last_ping = now(), pings = heartbeat.pings + 1
  returning * into r;
  return jsonb_build_object('ok', true, 'at', r.last_ping, 'pings', r.pings);
end $$;

revoke execute on function ping() from public;
grant execute on function ping() to anon, authenticated;
