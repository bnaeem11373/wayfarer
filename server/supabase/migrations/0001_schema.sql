-- =====================================================================
-- Wayfarer database (Supabase / Postgres)
-- Run this first in Supabase: SQL Editor > New query > paste > Run.
-- Then run 0002_seed_reference_data.sql.
--
-- Security model
--  * Row Level Security is ON for every table.
--  * Phones can read/write only their own rows (and public feed posts).
--  * Game answers live in game_rounds, which phones can NEVER read.
--    All game actions go through SECURITY DEFINER functions below that
--    check the turn, use the SERVER clock for deadlines, and do the scoring.
--  * Feed posts are written through post_feed()/comment_feed(), which run
--    the bad-word filter on the server, block links/images, and rate-limit.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Reference data (read-only for everyone)
-- ---------------------------------------------------------------------
create table if not exists public.countries (
  code text primary key,            -- hc-key / ISO-ish 2-letter code used by the app (e.g. 'ps')
  name text not null,
  continent text not null,
  lat double precision,
  lon double precision,
  has_flag boolean not null default false
);
create table if not exists public.capitals (
  code text primary key references public.countries(code) on delete cascade,
  capital text not null
);
create table if not exists public.landmarks (
  id text primary key,
  name text not null,
  place text not null,
  country text not null references public.countries(code),
  region text not null,
  kind text not null check (kind in ('built','nature','ancient')),
  wonder boolean not null default false
);
create table if not exists public.pin_cities (
  name text primary key,
  country text not null,
  lat double precision not null,
  lon double precision not null
);

-- ---------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9._]{3,20}$'),
  name text not null check (char_length(name) between 1 and 60),
  first_name text generated always as (split_part(trim(name), ' ', 1)) stored,
  color text not null default '#7C5CFF',
  avatar_url text,
  home text references public.countries(code),
  bio text not null default '' check (char_length(bio) <= 120),
  pinned_badges text[] not null default '{}',
  settings jsonb not null default '{"units":"km","sound":true,"haptics":true}',
  theme text not null default 'atlas',
  created_at timestamptz not null default now()
);

-- Create a profile automatically when someone signs up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare base text; h text; n int := 0;
begin
  base := lower(regexp_replace(coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1), 'traveler'), '[^a-z0-9]+', '.', 'gi'));
  base := trim(both '.' from left(base, 16));
  if char_length(base) < 3 then base := 'traveler'; end if;
  h := base;
  while exists (select 1 from public.profiles where handle = h) loop
    n := n + 1; h := left(base, 16) || n::text;
  end loop;
  insert into public.profiles (id, handle, name)
  values (new.id, h, coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1)));
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Places, trips, landmarks
-- ---------------------------------------------------------------------
create table if not exists public.places (
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null references public.countries(code),
  kind text not null check (kind in ('visited','wish')),
  first_visit date,                         -- earliest trip month, drives stats
  created_at timestamptz not null default now(),
  primary key (user_id, code)               -- a country is either visited or wish, never both
);
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null references public.countries(code),
  month text check (month is null or month ~ '^\d{4}-\d{2}$'),
  nights int check (nights is null or nights between 0 and 365),
  rating int not null default 0 check (rating between 0 and 5),
  cities text[] not null default '{}' check (cardinality(cities) <= 8),
  notes text not null default '' check (char_length(notes) <= 280),
  created_at timestamptz not null default now()
);
create index if not exists trips_user_code on public.trips(user_id, code);
create table if not exists public.landmarks_seen (
  user_id uuid not null references public.profiles(id) on delete cascade,
  landmark_id text not null references public.landmarks(id),
  seen_at timestamptz not null default now(),
  primary key (user_id, landmark_id)
);

-- Seeing a landmark also marks its country visited
create or replace function public.set_landmark(p_id text, p_seen boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  select country into c from landmarks where id = p_id;
  if c is null then raise exception 'Unknown landmark.'; end if;
  if p_seen then
    insert into landmarks_seen(user_id, landmark_id) values (auth.uid(), p_id) on conflict do nothing;
    insert into places(user_id, code, kind) values (auth.uid(), c, 'visited')
      on conflict (user_id, code) do update set kind = 'visited';
  else
    delete from landmarks_seen where user_id = auth.uid() and landmark_id = p_id;
  end if;
end $$;

-- Keep places.first_visit in sync with the earliest dated trip
create or replace function public.sync_first_visit() returns trigger
language plpgsql security definer set search_path = public as $$
declare u uuid := coalesce(new.user_id, old.user_id); c text := coalesce(new.code, old.code); m text;
begin
  select min(month) into m from trips where user_id = u and code = c and month is not null;
  insert into places(user_id, code, kind, first_visit) values (u, c, 'visited', case when m is null then null else (m || '-15')::date end)
    on conflict (user_id, code) do update set kind = 'visited', first_visit = excluded.first_visit;
  return null;
end $$;
drop trigger if exists trips_first_visit on public.trips;
create trigger trips_first_visit after insert or update or delete on public.trips for each row execute function public.sync_first_visit();

-- ---------------------------------------------------------------------
-- Friends and blocks
-- ---------------------------------------------------------------------
create table if not exists public.friendships (
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create table if not exists public.blocks (
  blocker uuid not null references public.profiles(id) on delete cascade,
  blocked uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create or replace function public.is_friend(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted'
    and ((requester = a and addressee = b) or (requester = b and addressee = a)));
$$;

create or replace function public.add_friend(p_handle text) returns json
language plpgsql security definer set search_path = public as $$
declare them profiles;
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  select * into them from profiles where handle = lower(trim(both '@' from p_handle));
  if them.id is null then raise exception 'No traveler with that handle.'; end if;
  if them.id = auth.uid() then raise exception 'That''s you.'; end if;
  if exists (select 1 from blocks where (blocker = them.id and blocked = auth.uid())) then raise exception 'No traveler with that handle.'; end if;
  -- If they already asked you, accept; otherwise send a request
  if exists (select 1 from friendships where requester = them.id and addressee = auth.uid()) then
    update friendships set status = 'accepted' where requester = them.id and addressee = auth.uid();
  else
    insert into friendships(requester, addressee) values (auth.uid(), them.id) on conflict do nothing;
  end if;
  return json_build_object('handle', them.handle, 'name', them.name,
    'visited', (select count(*) from places where user_id = them.id and kind = 'visited'));
end $$;

-- Friend leaderboard (you + accepted friends)
create or replace view public.leaderboard with (security_invoker = true) as
  select p.id, p.handle, p.name, p.color, p.avatar_url,
    (select count(*) from places pl where pl.user_id = p.id and pl.kind = 'visited') as visited
  from profiles p
  where p.id = auth.uid() or public.is_friend(auth.uid(), p.id);

-- ---------------------------------------------------------------------
-- Games: the server owns questions, answers, time and scores
-- ---------------------------------------------------------------------
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('mystery','pin')),
  mode text check (mode in ('outline','flag','capital','landmark')),
  style text check (style in ('choice','type')),
  rounds int not null check (rounds in (5,10)),
  turn_seconds int not null,
  max_guesses int not null,
  player0 uuid not null references public.profiles(id) on delete cascade,
  player1 uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'active' check (status in ('active','finished','expired')),
  score0 int not null default 0, score1 int not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  check (player0 <> player1)
);
-- ANSWER KEY: no select policy for clients, ever.
create table if not exists public.game_rounds (
  game_id uuid not null references public.games(id) on delete cascade,
  round int not null,
  answer text not null,                 -- country code (mystery) or city name (pin)
  landmark_id text,                     -- landmark mode
  choices jsonb,                        -- [{code,name}] shown to players (contains the answer, but not which one)
  primary key (game_id, round)
);
create table if not exists public.game_turns (
  game_id uuid not null references public.games(id) on delete cascade,
  round int not null,
  player int not null check (player in (0,1)),
  opened_at timestamptz not null default now(),
  deadline timestamptz not null,
  closed boolean not null default false,
  forfeited boolean not null default false,
  guesses text[] not null default '{}',
  solved boolean not null default false,
  pin_lat double precision, pin_lon double precision, km double precision,
  points int not null default 0,
  primary key (game_id, round, player)
);

create or replace function public._km(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)));
$$;
create or replace function public._me_in(g games) returns int language sql stable as $$
  select case when auth.uid() = g.player0 then 0 when auth.uid() = g.player1 then 1 else null end;
$$;

-- Start a game against a friend. Answers are drawn here and never leave the server.
create or replace function public.create_game(p_kind text, p_opponent text, p_rounds int, p_mode text default 'outline', p_style text default 'choice')
returns json language plpgsql security definer set search_path = public as $$
declare opp uuid; g games; secs int; r int; ans text; lm text; ch jsonb;
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  select id into opp from profiles where handle = lower(trim(both '@' from p_opponent));
  if opp is null or not is_friend(auth.uid(), opp) then raise exception 'You can only challenge friends.'; end if;
  if p_rounds not in (5,10) then p_rounds := 5; end if;
  secs := case when p_kind = 'pin' then 20 when p_style = 'choice' then (case when p_mode = 'outline' then 15 else 12 end) else (case when p_mode = 'outline' then 45 else 35 end) end;
  insert into games(kind, mode, style, rounds, turn_seconds, max_guesses, player0, player1)
    values (p_kind, case when p_kind = 'mystery' then p_mode end, case when p_kind = 'mystery' then p_style end,
            p_rounds, secs, case when p_kind = 'mystery' and p_style = 'type' then 6 else 1 end, auth.uid(), opp)
    returning * into g;

  for r in 0..p_rounds - 1 loop
    if p_kind = 'pin' then
      select name into ans from pin_cities where name not in (select answer from game_rounds where game_id = g.id) order by random() limit 1;
      lm := null;
    elsif p_mode = 'landmark' then
      select l.id, l.country into lm, ans from landmarks l
        where l.country not in (select answer from game_rounds where game_id = g.id) order by random() limit 1;
    else
      select c.code into ans from countries c
        where (p_mode <> 'flag' or c.has_flag)
          and (p_mode <> 'capital' or exists (select 1 from capitals k where k.code = c.code))
          and c.code not in (select answer from game_rounds where game_id = g.id)
        order by random() limit 1;
      lm := null;
    end if;
    -- Six choices: the answer + 3 from the same continent + 2 others, shuffled
    if p_kind = 'mystery' and p_style = 'choice' then
      select jsonb_agg(jsonb_build_object('code', x.code, 'name', x.name) order by random()) into ch from (
        (select code, name from countries where code = ans)
        union all (select code, name from countries where code <> ans and continent = (select continent from countries where code = ans) order by random() limit 3)
        union all (select code, name from countries where code <> ans and continent <> (select continent from countries where code = ans) order by random() limit 2)
      ) x;
    else ch := null; end if;
    insert into game_rounds(game_id, round, answer, landmark_id, choices) values (g.id, r, ans, lm, ch);
  end loop;
  return json_build_object('id', g.id, 'kind', g.kind, 'rounds', g.rounds, 'turnSeconds', g.turn_seconds,
    'mode', g.mode, 'style', g.style, 'maxGuesses', g.max_guesses);
end $$;

-- Open your turn. The clock starts now (server time) and never resets.
create or replace function public.open_turn(p_game uuid, p_round int) returns json
language plpgsql security definer set search_path = public as $$
declare g games; me int; t game_turns; gr game_rounds; res json;
begin
  select * into g from games where id = p_game;
  me := _me_in(g);
  if me is null then raise exception 'Not your game.'; end if;
  if g.status <> 'active' then raise exception 'This game is over.'; end if;
  if p_round < 0 or p_round >= g.rounds then raise exception 'Invalid round.'; end if;
  if p_round > 0 and exists (select 1 from generate_series(0,1) pl
      where not exists (select 1 from game_turns where game_id = p_game and round = p_round - 1 and player = pl and closed)) then
    raise exception 'Finish the previous round first.';
  end if;
  insert into game_turns(game_id, round, player, deadline)
    values (p_game, p_round, me, now() + make_interval(secs => g.turn_seconds))
    on conflict (game_id, round, player) do nothing;
  select * into t from game_turns where game_id = p_game and round = p_round and player = me;
  if t.closed then raise exception 'This turn is already over.'; end if;
  select * into gr from game_rounds where game_id = p_game and round = p_round;
  res := json_build_object(
    'round', p_round,
    'openedAt', (extract(epoch from t.opened_at) * 1000)::bigint,
    'deadline', (extract(epoch from t.deadline) * 1000)::bigint,
    -- The prompt only: outline shape key, flag code, capital, landmark, or city name
    'outlineKey', case when g.mode = 'outline' then gr.answer end,
    'flagCode',   case when g.mode = 'flag' then gr.answer end,
    'capital',    case when g.mode = 'capital' then (select capital from capitals where code = gr.answer) end,
    'landmark',   case when g.mode = 'landmark' then (select json_build_object('name', name, 'kind', kind, 'region', region) from landmarks where id = gr.landmark_id) end,
    'cityName',   case when g.kind = 'pin' then gr.answer end,
    'choices',    gr.choices);
  return res;
end $$;
-- NOTE on outline mode: the outline key IS the country code, so a determined player could
-- read it from the response. For strict play, render outlines server-side to an SVG path
-- (or send a per-game random id mapped to the shape) instead of the code. Flag, capital,
-- landmark and pin modes do not leak the answer.

create or replace function public._close_turn(p_game uuid, p_round int, p_player int, p_points int, p_forfeit boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update game_turns set closed = true, forfeited = p_forfeit, points = case when p_forfeit then 0 else p_points end,
    solved = case when p_forfeit then false else solved end
    where game_id = p_game and round = p_round and player = p_player and not closed;
  if found then
    update games set score0 = score0 + case when p_player = 0 and not p_forfeit then p_points else 0 end,
                     score1 = score1 + case when p_player = 1 and not p_forfeit then p_points else 0 end
      where id = p_game;
  end if;
  -- Finish the game when the last round is closed for both players
  update games set status = 'finished', finished_at = now()
    where id = p_game and status = 'active'
      and (select count(*) from game_turns where game_id = p_game and round = rounds - 1 and closed) = 2;
end $$;

create or replace function public.guess(p_game uuid, p_round int, p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare g games; me int; t game_turns; gr game_rounds; correct boolean; pts int := 0; wrong int; d double precision;
  a countries; c countries; done boolean; hints text[] := '{}'; brg double precision;
begin
  select * into g from games where id = p_game; me := _me_in(g);
  if me is null then raise exception 'Not your game.'; end if;
  if g.kind <> 'mystery' then raise exception 'Wrong game type.'; end if;
  select * into t from game_turns where game_id = p_game and round = p_round and player = me for update;
  if t.game_id is null then raise exception 'This turn has not started.'; end if;
  if t.closed then raise exception 'This turn is already over.'; end if;
  if now() > t.deadline + interval '1.5 seconds' then
    perform _close_turn(p_game, p_round, me, 0, true); raise exception 'Time is up.';
  end if;
  select * into gr from game_rounds where game_id = p_game and round = p_round;
  if g.style = 'choice' and not exists (select 1 from jsonb_array_elements(gr.choices) e where e->>'code' = p_code) then
    raise exception 'Pick one of the six options.';
  end if;
  if not exists (select 1 from countries where code = p_code) then raise exception 'Not a valid country.'; end if;
  if p_code = any(t.guesses) then raise exception 'Already guessed.'; end if;

  correct := p_code = gr.answer;
  t.guesses := t.guesses || p_code;
  if correct then
    if g.style = 'choice' then
      pts := 500 + round(500 * greatest(0, extract(epoch from (t.deadline - now())) / g.turn_seconds))::int;
    else
      pts := (array[1000,800,600,450,300,200])[least(cardinality(t.guesses), 6)];
    end if;
  end if;
  update game_turns set guesses = t.guesses, solved = correct, points = pts where game_id = p_game and round = p_round and player = me;

  select * into a from countries where code = gr.answer; select * into c from countries where code = p_code;
  d := case when correct then 0 else _km(c.lat, c.lon, a.lat, a.lon) end;
  brg := degrees(atan2(sin(radians(a.lon - c.lon)) * cos(radians(a.lat)),
         cos(radians(c.lat)) * sin(radians(a.lat)) - sin(radians(c.lat)) * cos(radians(a.lat)) * cos(radians(a.lon - c.lon))));
  brg := mod((brg + 360)::numeric, 360)::double precision;
  wrong := cardinality(t.guesses) - case when correct then 1 else 0 end;
  if g.style = 'type' then
    if wrong >= 2 then hints := hints || ('Continent: ' || a.continent); end if;
    if wrong >= 4 then hints := hints || ('Starts with "' || left(a.name, 1) || '"'); end if;
  end if;
  done := correct or cardinality(t.guesses) >= g.max_guesses;
  if done then perform _close_turn(p_game, p_round, me, pts, false); end if;
  return json_build_object('correct', correct, 'km', round(d), 'deg', brg,
    'dirLabel', (array['N','NE','E','SE','S','SW','W','NW'])[(round(brg / 45)::int % 8) + 1],
    'points', pts, 'done', done, 'hints', to_json(hints));
end $$;

create or replace function public.drop_pin(p_game uuid, p_round int, p_lat double precision, p_lon double precision) returns json
language plpgsql security definer set search_path = public as $$
declare g games; me int; t game_turns; city pin_cities; d double precision; pts int;
begin
  select * into g from games where id = p_game; me := _me_in(g);
  if me is null then raise exception 'Not your game.'; end if;
  if g.kind <> 'pin' then raise exception 'Wrong game type.'; end if;
  select * into t from game_turns where game_id = p_game and round = p_round and player = me for update;
  if t.game_id is null then raise exception 'This turn has not started.'; end if;
  if t.closed then raise exception 'This turn is already over.'; end if;
  if now() > t.deadline + interval '1.5 seconds' then
    perform _close_turn(p_game, p_round, me, 0, true); raise exception 'Time is up.';
  end if;
  select pc.* into city from pin_cities pc join game_rounds gr on gr.answer = pc.name where gr.game_id = p_game and gr.round = p_round;
  if p_lat is null or p_lon is null then d := null; pts := 0;
  else d := _km(p_lat, p_lon, city.lat, city.lon); pts := round(1000 * exp(-d / 1500))::int; end if;
  update game_turns set pin_lat = p_lat, pin_lon = p_lon, km = d where game_id = p_game and round = p_round and player = me;
  perform _close_turn(p_game, p_round, me, pts, false);
  return json_build_object('km', case when d is null then null else round(d) end, 'points', pts);
end $$;

-- Timer ran out or the player left the app: no answer, 0 points
create or replace function public.forfeit_turn(p_game uuid, p_round int) returns void
language plpgsql security definer set search_path = public as $$
declare g games; me int;
begin
  select * into g from games where id = p_game; me := _me_in(g);
  if me is null then raise exception 'Not your game.'; end if;
  insert into game_turns(game_id, round, player, deadline) values (p_game, p_round, me, now())
    on conflict do nothing;
  perform _close_turn(p_game, p_round, me, 0, true);
end $$;

-- Results for a round: only after BOTH players are done
create or replace function public.reveal_round(p_game uuid, p_round int) returns json
language plpgsql security definer set search_path = public as $$
declare g games; gr game_rounds; t0 game_turns; t1 game_turns; nm text; extra text; la double precision; lo double precision;
begin
  select * into g from games where id = p_game;
  if _me_in(g) is null then raise exception 'Not your game.'; end if;
  select * into t0 from game_turns where game_id = p_game and round = p_round and player = 0;
  select * into t1 from game_turns where game_id = p_game and round = p_round and player = 1;
  if not coalesce(t0.closed, false) or not coalesce(t1.closed, false) then raise exception 'Both players must finish this round first.'; end if;
  select * into gr from game_rounds where game_id = p_game and round = p_round;
  if g.kind = 'pin' then
    select name, country, lat, lon into nm, extra, la, lo from pin_cities where name = gr.answer;
  else
    select name into nm from countries where code = gr.answer;
    extra := case when g.mode = 'capital' then 'Capital: ' || (select capital from capitals where code = gr.answer)
                  when g.mode = 'landmark' then (select name || ' is in ' || place from landmarks where id = gr.landmark_id) end;
  end if;
  return json_build_object('answerName', nm, 'answerCountry', extra, 'lat', la, 'lon', lo,
    'players', json_build_array(
      json_build_object('solved', t0.solved, 'guesses', cardinality(t0.guesses), 'points', t0.points, 'forfeited', t0.forfeited,
        'pick', t0.guesses[cardinality(t0.guesses)], 'km', t0.km, 'pin', case when t0.pin_lat is null then null else json_build_object('lat', t0.pin_lat, 'lon', t0.pin_lon) end),
      json_build_object('solved', t1.solved, 'guesses', cardinality(t1.guesses), 'points', t1.points, 'forfeited', t1.forfeited,
        'pick', t1.guesses[cardinality(t1.guesses)], 'km', t1.km, 'pin', case when t1.pin_lat is null then null else json_build_object('lat', t1.pin_lat, 'lon', t1.pin_lon) end)));
end $$;

-- Answer list for the end screen (finished games only)
create or replace function public.game_answers(p_game uuid) returns text[]
language plpgsql security definer set search_path = public as $$
declare g games;
begin
  select * into g from games where id = p_game;
  if _me_in(g) is null then raise exception 'Not your game.'; end if;
  if g.status <> 'finished' then raise exception 'Game is not finished.'; end if;
  return array(select case when g.kind = 'pin' then gr.answer else c.name end
    from game_rounds gr left join countries c on c.code = gr.answer where gr.game_id = p_game order by gr.round);
end $$;

-- ---------------------------------------------------------------------
-- Feed: text only, filtered on the server, reports and blocks
-- ---------------------------------------------------------------------
create table if not exists public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now(),
  hidden boolean not null default false     -- set by moderation or auto-hide
);
create index if not exists feed_posts_recent on public.feed_posts(created_at desc);
create table if not exists public.feed_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now(),
  hidden boolean not null default false
);
create table if not exists public.feed_likes (
  post_id uuid not null references public.feed_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (post_id, user_id)
);
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references public.profiles(id) on delete cascade,
  post_id uuid references public.feed_posts(id) on delete cascade,
  comment_id uuid references public.feed_comments(id) on delete cascade,
  reason text not null check (reason in ('spam','harassment','hate','inappropriate','other')),
  status text not null default 'open' check (status in ('open','removed','dismissed')),
  created_at timestamptz not null default now(),
  unique nulls not distinct (reporter, post_id, comment_id)   -- one report per person per item
);

-- Server-side bad-word filter (mirrors src/lib/moderation.ts). Returns masked text.
create table if not exists public.bad_words (word text primary key, strong boolean not null default false);
insert into public.bad_words(word, strong) values
 ('fuck',true),('shit',true),('cunt',true),('bitch',true),('nigger',true),('nigga',true),('faggot',true),('motherfucker',true),
 ('whore',true),('asshole',true),('bullshit',true),('slut',true),('pussy',true),('wank',true),('twat',true),
 ('dick',false),('cock',false),('bastard',false),('prick',false),('dumbass',false),('jackass',false),('retard',false),('fag',false),
 ('chink',false),('spic',false),('kike',false),('tranny',false),('dyke',false),('paki',false),('raghead',false),('wetback',false),
 ('gook',false),('coon',false),('cracker',false),('beaner',false),('kys',false)
on conflict do nothing;
create or replace function public.clean_text(p text) returns table(cleaned text, filtered int)
language plpgsql stable set search_path = public as $$
declare tok text; n text; acc text := ''; cnt int := 0; bad boolean; m text[];
begin
  for m in select regexp_matches(p, '([[:alnum:]@$!+.*_-]+|[^[:alnum:]@$!+.*_-]+)', 'g') loop
    tok := m[1];
    if tok ~ '[[:alnum:]]' then
      n := lower(translate(tok, '01!3@45$7+89', 'oiieaasstbbg'));
      n := regexp_replace(n, '[^a-z]', '', 'g');
      n := regexp_replace(n, '(.)\1{2,}', '\1\1', 'g');
      select exists (select 1 from bad_words w where (w.strong and position(w.word in n) > 0)
        or (not w.strong and n ~ ('^' || w.word || '(s|es|ed|er|ers|ing|in|y|ie|ies|head|face|hole|bag)?$'))) into bad;
      if bad and n not in ('pakistan','pakistani','cocktail','scunthorpe','hitchcock','dickinson','cockpit','peacock','dickens','spice','spicy','crackers','raccoon','cocoon','tycoon') then
        cnt := cnt + 1; tok := left(tok, 1) || repeat('*', greatest(2, char_length(tok) - 1));
      end if;
    end if;
    acc := acc || tok;
  end loop;
  return query select acc, cnt;
end $$;

create or replace function public._check_text(p text, maxlen int) returns text language plpgsql as $$
declare t text := btrim(regexp_replace(p, '\n{3,}', E'\n\n', 'g'));
begin
  if t = '' then raise exception 'Write something first.'; end if;
  if char_length(t) > maxlen then raise exception 'Keep it under % characters.', maxlen; end if;
  if t ~* '(https?://|www\.|\.(com|net|org|io)\M)' then raise exception 'Links are not allowed in posts.'; end if;
  if t ~* '(data:image|<img|\.(png|jpe?g|gif|webp)\M)' then raise exception 'Photos are not allowed in the feed.'; end if;
  return t;
end $$;

create or replace function public.post_feed(p_body text) returns json
language plpgsql security definer set search_path = public as $$
declare c record; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if exists (select 1 from feed_posts where author = auth.uid() and created_at > now() - interval '15 seconds') then
    raise exception 'Slow down a little. Try again in a few seconds.';
  end if;
  select * into c from clean_text(_check_text(p_body, 280));
  insert into feed_posts(author, body) values (auth.uid(), c.cleaned) returning feed_posts.id into new_id;
  return json_build_object('id', new_id, 'filtered', c.filtered);
end $$;

create or replace function public.comment_feed(p_post uuid, p_body text) returns json
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if not exists (select 1 from feed_posts where id = p_post and not hidden) then raise exception 'That post was removed.'; end if;
  select * into c from clean_text(_check_text(p_body, 200));
  insert into feed_comments(post_id, author, body) values (p_post, auth.uid(), c.cleaned);
  return json_build_object('filtered', c.filtered);
end $$;

create or replace function public.report_content(p_post uuid, p_reason text, p_comment uuid default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  insert into reports(reporter, post_id, comment_id, reason) values (auth.uid(), p_post, p_comment, p_reason) on conflict do nothing;
  -- Auto-hide for everyone at 3 distinct reports, pending review
  if p_comment is null then
    update feed_posts set hidden = true where id = p_post
      and (select count(distinct reporter) from reports where post_id = p_post and comment_id is null) >= 3;
  else
    update feed_comments set hidden = true where id = p_comment
      and (select count(distinct reporter) from reports where comment_id = p_comment) >= 3;
  end if;
end $$;

-- What a user sees: hides blocked people (both ways), hidden posts, and things they reported
create or replace view public.feed_view with (security_invoker = true) as
  select p.id, p.body, p.created_at, pr.handle, pr.first_name, pr.color, pr.avatar_url, pr.home,
    (select count(*) from feed_likes l where l.post_id = p.id) as likes,
    exists (select 1 from feed_likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked,
    (select count(*) from feed_comments c where c.post_id = p.id and not c.hidden) as comments,
    public.is_friend(auth.uid(), p.author) as is_friend,
    p.author = auth.uid() as mine
  from feed_posts p join profiles pr on pr.id = p.author
  where (not p.hidden or p.author = auth.uid())
    and not exists (select 1 from blocks b where (b.blocker = auth.uid() and b.blocked = p.author) or (b.blocker = p.author and b.blocked = auth.uid()))
    and not exists (select 1 from reports r where r.reporter = auth.uid() and r.post_id = p.id and r.comment_id is null);

-- ---------------------------------------------------------------------
-- Delete account (Apple / Google requirement). Profile rows cascade.
-- The auth user itself is removed by the delete-account Edge Function.
-- ---------------------------------------------------------------------
create or replace function public.delete_my_data() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  delete from games where player0 = auth.uid() or player1 = auth.uid();
  delete from profiles where id = auth.uid();   -- cascades places, trips, landmarks, friends, blocks, posts, comments, likes, reports
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.countries enable row level security;
alter table public.capitals enable row level security;
alter table public.landmarks enable row level security;
alter table public.pin_cities enable row level security;
alter table public.bad_words enable row level security;
alter table public.profiles enable row level security;
alter table public.places enable row level security;
alter table public.trips enable row level security;
alter table public.landmarks_seen enable row level security;
alter table public.friendships enable row level security;
alter table public.blocks enable row level security;
alter table public.games enable row level security;
alter table public.game_rounds enable row level security;    -- no policies = no client access at all
alter table public.game_turns enable row level security;
alter table public.feed_posts enable row level security;
alter table public.feed_comments enable row level security;
alter table public.feed_likes enable row level security;
alter table public.reports enable row level security;

-- Reference data: anyone signed in can read
create policy "read countries" on public.countries for select to authenticated using (true);
create policy "read capitals" on public.capitals for select to authenticated using (true);
create policy "read landmarks" on public.landmarks for select to authenticated using (true);
-- pin_cities and bad_words: no client policy (server functions only; pin answers stay secret)

-- Profiles: read yourself, friends, and people who appear in the feed (first name/color only via feed_view); edit yourself
create policy "read profiles" on public.profiles for select to authenticated using (true);
create policy "update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Your own travel data; friends can read your visited list for comparisons
create policy "own places" on public.places for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "friends read places" on public.places for select to authenticated using (public.is_friend(auth.uid(), user_id));
create policy "own trips" on public.trips for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own landmarks" on public.landmarks_seen for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Friends and blocks
create policy "see my friendships" on public.friendships for select to authenticated using (auth.uid() in (requester, addressee));
create policy "remove my friendships" on public.friendships for delete to authenticated using (auth.uid() in (requester, addressee));
create policy "accept requests to me" on public.friendships for update to authenticated using (addressee = auth.uid()) with check (addressee = auth.uid() and status = 'accepted');
create policy "own blocks" on public.blocks for all to authenticated using (blocker = auth.uid()) with check (blocker = auth.uid());

-- Games: players can read the game row and only their OWN turns. Writes go through functions.
create policy "players read games" on public.games for select to authenticated using (auth.uid() in (player0, player1));
create policy "read own turns" on public.game_turns for select to authenticated using (
  exists (select 1 from public.games g where g.id = game_id and
    ((g.player0 = auth.uid() and player = 0) or (g.player1 = auth.uid() and player = 1))));

-- Feed: read via feed_view; likes are yours; posts/comments created via functions; delete your own
create policy "read posts" on public.feed_posts for select to authenticated using (not hidden or author = auth.uid());
create policy "delete own posts" on public.feed_posts for delete to authenticated using (author = auth.uid());
create policy "read comments" on public.feed_comments for select to authenticated using (
  (not hidden or author = auth.uid())
  and not exists (select 1 from public.blocks b where (b.blocker = auth.uid() and b.blocked = author) or (b.blocker = author and b.blocked = auth.uid()))
  and not exists (select 1 from public.reports r where r.reporter = auth.uid() and r.comment_id = feed_comments.id));
create policy "delete own comments" on public.feed_comments for delete to authenticated using (author = auth.uid());
create policy "own likes" on public.feed_likes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "read likes" on public.feed_likes for select to authenticated using (true);
create policy "see my reports" on public.reports for select to authenticated using (reporter = auth.uid());

-- Only these functions may be called from the app
revoke all on function public._close_turn(uuid, int, int, int, boolean) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.create_game(text, text, int, text, text) to authenticated;
grant execute on function public.open_turn(uuid, int) to authenticated;
grant execute on function public.guess(uuid, int, text) to authenticated;
grant execute on function public.drop_pin(uuid, int, double precision, double precision) to authenticated;
grant execute on function public.forfeit_turn(uuid, int) to authenticated;
grant execute on function public.reveal_round(uuid, int) to authenticated;
grant execute on function public.game_answers(uuid) to authenticated;
grant execute on function public.add_friend(text) to authenticated;
grant execute on function public.set_landmark(text, boolean) to authenticated;
grant execute on function public.post_feed(text) to authenticated;
grant execute on function public.comment_feed(uuid, text) to authenticated;
grant execute on function public.report_content(uuid, text, uuid) to authenticated;
grant execute on function public.delete_my_data() to authenticated;

-- Live updates for "your turn" and new feed posts
alter publication supabase_realtime add table public.game_turns, public.games, public.feed_posts;
