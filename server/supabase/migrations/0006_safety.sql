-- Reports for all three apps, blocking in Safarpolis, and friends reading only what the app shows them.
-- Adds things only, so older copies of the apps keep working. 0007 then closes the old ways in.

-- 1. Reports from Safarpolis, Saap Seedhi and Imposter. Read them in the Supabase table editor.
create table public.safety_reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  app text not null check (app in ('safarpolis', 'saap', 'imposter')),
  reason text not null check (reason in ('abuse', 'sexual', 'hate', 'threat', 'child', 'name', 'cheating', 'other')),
  reported_name text check (char_length(reported_name) <= 60),
  reported_handle text check (char_length(reported_handle) <= 30),
  room text check (char_length(room) <= 12),
  details text check (char_length(details) <= 500),
  handled boolean not null default false
);
create index safety_reports_created on public.safety_reports (created_at);

-- Counts reports per sender and day. The sender is a mix of their address and a secret that is thrown
-- away the next day, so it can't be turned back into an address.
create table public.safety_report_use (
  day date not null default current_date,
  caller text not null,
  reports integer not null default 1,
  primary key (day, caller)
);
create table public.safety_salt (day date primary key default current_date, salt text not null);

alter table public.safety_reports enable row level security;
alter table public.safety_report_use enable row level security;
alter table public.safety_salt enable row level security;
revoke all on public.safety_reports, public.safety_report_use, public.safety_salt from public, anon, authenticated;

-- Players don't need an account to report somebody, and a report doesn't say who sent it. Kept for six months.
create function public.report_player(
  from_app text, why text, their_name text default null, their_handle text default null,
  in_room text default null, more text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  address text := coalesce(headers ->> 'cf-connecting-ip', headers ->> 'x-forwarded-for', 'unknown');
  today text;
  mine integer;
  everyone integer;
begin
  delete from public.safety_report_use where day < current_date;
  delete from public.safety_salt where day < current_date;
  delete from public.safety_reports where created_at < now() - interval '6 months';
  insert into public.safety_salt (salt) values (gen_random_uuid()::text || gen_random_uuid()::text) on conflict do nothing;
  select salt into today from public.safety_salt where day = current_date;
  insert into public.safety_report_use as u (caller)
    values (encode(sha256(convert_to(today || address, 'UTF8')), 'hex'))
    on conflict (day, caller) do update set reports = u.reports + 1 returning u.reports into mine;
  if mine > 20 then raise exception 'too_many'; end if;
  insert into public.safety_report_use as u (caller) values ('*')
    on conflict (day, caller) do update set reports = u.reports + 1 returning u.reports into everyone;
  if everyone > 2000 then raise exception 'too_many'; end if;
  insert into public.safety_reports (app, reason, reported_name, reported_handle, room, details)
  values (from_app, why, left(nullif(btrim(their_name), ''), 60), left(nullif(btrim(their_handle), ''), 30),
    left(nullif(btrim(in_room), ''), 12), left(nullif(btrim(more), ''), 500));
end $$;
revoke execute on function public.report_player(text, text, text, text, text, text) from public;
grant execute on function public.report_player(text, text, text, text, text, text) to anon, authenticated;

-- 2. Blocking in Safarpolis. Saap Seedhi and Imposter have their own in their own repositories.
create table public.safarpolis_blocks (
  blocker uuid not null references auth.users (id) on delete cascade,
  blocked uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index safarpolis_blocks_blocked on public.safarpolis_blocks (blocked);
alter table public.safarpolis_blocks enable row level security;
revoke all on public.safarpolis_blocks from public, anon, authenticated;

-- Ends the friendship, the hearts and any match that is still going.
create function public.safarpolis_block(their_handle text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  them uuid := (select user_id from public.profiles where handle = lower(ltrim(btrim(their_handle), '@')));
begin
  if me is null then raise exception 'Log in first.'; end if;
  if them is null or them = me then return; end if;
  insert into public.safarpolis_blocks (blocker, blocked) values (me, them) on conflict do nothing;
  delete from public.friendships where (requester = me and addressee = them) or (requester = them and addressee = me);
  delete from public.card_likes where (owner = me and liker = them) or (owner = them and liker = me);
  delete from public.matches where status = 'active' and ((host_id = me and guest_id = them) or (host_id = them and guest_id = me));
end $$;

create function public.safarpolis_unblock(their_handle text) returns void
language sql security definer set search_path = '' as $$
  delete from public.safarpolis_blocks b using public.profiles p
  where b.blocker = auth.uid() and b.blocked = p.user_id and p.handle = their_handle;
$$;

create function public.safarpolis_blocked() returns table (handle text, name text)
language sql stable security definer set search_path = '' as $$
  select p.handle, p.name from public.safarpolis_blocks b join public.profiles p on p.user_id = b.blocked
  where b.blocker = auth.uid() order by b.created_at;
$$;

create function public.safarpolis_refuse_blocked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.safarpolis_blocks where blocker = new.requester and blocked = new.addressee) then
    raise exception 'You blocked this person. Unblock them in Settings first.';
  end if;
  if exists (select 1 from public.safarpolis_blocks where blocker = new.addressee and blocked = new.requester) then
    raise exception 'This request could not be sent.';
  end if;
  return new;
end $$;
create trigger refuse_blocked before insert or update on public.friendships
  for each row execute function public.safarpolis_refuse_blocked();

-- 3. Finding somebody takes their exact handle. Someone who blocked you can't be found.
create function public.safarpolis_find(their_handle text) returns table (user_id uuid, handle text, name text)
language sql stable security definer set search_path = '' as $$
  select p.user_id, p.handle, p.name from public.profiles p
  where auth.uid() is not null and p.handle = lower(ltrim(btrim(their_handle), '@'))
    and not exists (select 1 from public.safarpolis_blocks b where b.blocker = p.user_id and b.blocked = auth.uid());
$$;

-- 4. What friends can read of an atlas: what the app shows them. Not the wish list, settings, or the
-- nicknames you gave your other friends.
create function public.safarpolis_friend_atlases() returns table (user_id uuid, data jsonb)
language sql stable security definer set search_path = '' as $$
  select a.user_id, jsonb_build_object(
    'visited', a.data -> 'visited', 'visitedAt', a.data -> 'visitedAt', 'stampOrder', a.data -> 'stampOrder',
    'trips', a.data -> 'trips', 'landmarks', a.data -> 'landmarks', 'photos', a.data -> 'photos',
    'profile', (a.data -> 'profile') - 'homeAdded')
  from public.atlases a
  where exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = auth.uid() and f.addressee = a.user_id) or (f.addressee = auth.uid() and f.requester = a.user_id)));
$$;

revoke execute on function public.safarpolis_block(text), public.safarpolis_unblock(text), public.safarpolis_blocked(),
  public.safarpolis_refuse_blocked(), public.safarpolis_find(text), public.safarpolis_friend_atlases() from public, anon, authenticated;
grant execute on function public.safarpolis_block(text), public.safarpolis_unblock(text), public.safarpolis_blocked(),
  public.safarpolis_find(text), public.safarpolis_friend_atlases() to authenticated;

-- 5. Deleting the account also deletes its blocks. Everything else is as in 0005.
create or replace function public.safarpolis_delete_account(login uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  nobody constant uuid := '00000000-0000-0000-0000-000000000000';
begin
  perform 1 from auth.users where id = login for update;
  if not found then return false; end if;
  delete from public.card_likes where login in (owner, liker);
  delete from public.friendships where login in (requester, addressee);
  delete from public.safarpolis_blocks where login in (blocker, blocked);
  -- Unfinished matches go, the same as quitting. Finished ones stay for the opponent, without this user's id.
  delete from public.matches where login in (host_id, guest_id) and status = 'active';
  update public.matches set host_id = nobody where host_id = login;
  update public.matches set guest_id = nobody where guest_id = login;
  delete from public.atlases where user_id = login;
  delete from public.profiles where user_id = login;
  insert into public.safarpolis_deletions (user_id, deleted_at) values (login, clock_timestamp())
    on conflict (user_id) do update set deleted_at = excluded.deleted_at;
  update auth.users set raw_user_meta_data = raw_user_meta_data - 'handle' where id = login;
  return public.drop_login_if_unused(login);
end;
$$;
