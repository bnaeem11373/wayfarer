-- Safarpolis, Saap Seedhi and Imposter share one login server, so a person has one login for all three.
-- Each app deletes only its own account. The login goes with the last of them.

-- Remembers when a login deleted its Safarpolis account, while another game still needs the login.
-- Without this, a second phone that is still signed in would save the deleted map again.
create table public.safarpolis_deletions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  deleted_at timestamptz not null default now()
);
alter table public.safarpolis_deletions enable row level security;
revoke all on public.safarpolis_deletions from public, anon, authenticated;

-- True when the caller signed in before they deleted their Safarpolis account. Signing in again starts a new one.
create function public.safarpolis_session_ended() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.safarpolis_deletions d
    where d.user_id = (select auth.uid())
      and not exists (
        select 1 from auth.sessions s
        where s.id = nullif((select auth.jwt()) ->> 'session_id', '')::uuid and s.created_at > d.deleted_at
      )
  );
$$;
revoke all on function public.safarpolis_session_ended() from public, anon;
grant execute on function public.safarpolis_session_ended() to authenticated;

create function public.safarpolis_refuse_ended_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.safarpolis_session_ended() then raise exception 'safarpolis_deleted'; end if;
  return new;
end;
$$;
revoke all on function public.safarpolis_refuse_ended_session() from public, anon, authenticated;

create trigger refuse_ended_session before insert or update on public.atlases for each row execute function public.safarpolis_refuse_ended_session();
create trigger refuse_ended_session before insert or update on public.profiles for each row execute function public.safarpolis_refuse_ended_session();
create trigger refuse_ended_session before insert on public.friendships for each row execute function public.safarpolis_refuse_ended_session();
create trigger refuse_ended_session before insert on public.card_likes for each row execute function public.safarpolis_refuse_ended_session();
create trigger refuse_ended_session before insert on public.matches for each row execute function public.safarpolis_refuse_ended_session();

create policy "no photos after deleting the account" on storage.objects
  as restrictive for insert to authenticated
  with check (bucket_id <> 'trip-photos' or not (select public.safarpolis_session_ended()));

-- Deletes a login that no app uses. Add every new app on this login server to the list.
create function public.drop_login_if_unused(login uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  -- The lock makes an account that is being created right now wait, or be seen here.
  perform 1 from auth.users where id = login for update;
  if not found then return false; end if;
  if exists (select 1 from public.profiles where user_id = login)
    or exists (select 1 from public.atlases where user_id = login)
    or exists (select 1 from public.friendships where login in (requester, addressee))
    or exists (select 1 from public.card_likes where login in (owner, liker))
    or exists (select 1 from public.matches where login in (host_id, guest_id))
    or exists (select 1 from storage.objects where bucket_id = 'trip-photos' and name like login::text || '/%')
    or exists (select 1 from public.saap_profiles where user_id = login)
    or exists (select 1 from public.imposter_profiles where user_id = login)
  then return false; end if;
  -- Only Safarpolis has email logins. Keep one unless its Safarpolis account was deleted.
  if exists (select 1 from auth.identities where user_id = login and provider <> 'google')
    and not exists (select 1 from public.safarpolis_deletions where user_id = login)
  then return false; end if;
  delete from auth.users where id = login;
  return true;
end;
$$;
revoke all on function public.drop_login_if_unused(uuid) from public, anon, authenticated, service_role;

-- Called by the delete-account function, after it has checked who is asking and removed their photos.
-- Returns whether the login went too.
create function public.safarpolis_delete_account(login uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  nobody constant uuid := '00000000-0000-0000-0000-000000000000';
begin
  perform 1 from auth.users where id = login for update;
  if not found then return false; end if;
  delete from public.card_likes where login in (owner, liker);
  delete from public.friendships where login in (requester, addressee);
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
revoke all on function public.safarpolis_delete_account(uuid) from public, anon, authenticated;
grant execute on function public.safarpolis_delete_account(uuid) to service_role;

-- Saap Seedhi and Imposter: when people delete their own account there, a login nobody needs goes too.
-- Rows removed by hand in the dashboard do not touch the login.
create function public.drop_login_after_game_account() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.user_id is not null and old.user_id = (select auth.uid()) then
    perform public.drop_login_if_unused(old.user_id);
  end if;
  return null;
end;
$$;
revoke all on function public.drop_login_after_game_account() from public, anon, authenticated;

create trigger drop_unused_login after delete on public.saap_profiles for each row execute function public.drop_login_after_game_account();
create trigger drop_unused_login after delete on public.imposter_profiles for each row execute function public.drop_login_after_game_account();
