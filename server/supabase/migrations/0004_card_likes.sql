-- Hearts on the postcards in the Social tab. Only accepted friends can give one, and only friends can see how many there are.
create table public.card_likes (
  owner uuid not null references auth.users (id) on delete cascade,
  card text not null check (card ~ '^[a-z]{2,3}:[0-9]{4}-(0[1-9]|1[0-2])$'),
  liker uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner, card, liker),
  check (owner <> liker)
);
create index card_likes_liker on public.card_likes (liker);
alter table public.card_likes enable row level security;
revoke all on public.card_likes from anon, authenticated;
grant select, delete on public.card_likes to authenticated;
grant insert (owner, card, liker) on public.card_likes to authenticated;

create policy "see your likes" on public.card_likes for select to authenticated
using ((select auth.uid()) in (owner, liker));
create policy "like a friend's card" on public.card_likes for insert to authenticated
with check (
  liker = (select auth.uid())
  and exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = (select auth.uid()) and f.addressee = owner) or (f.addressee = (select auth.uid()) and f.requester = owner))
  )
);
create policy "take your like back" on public.card_likes for delete to authenticated
using (liker = (select auth.uid()));

-- Gives a heart or takes it back. Runs with the rights of the caller, so the policies above decide.
create function public.like_card(owner_handle text, card_id text, liked boolean) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  friend uuid := (select p.user_id from public.profiles p where p.handle = owner_handle);
begin
  if auth.uid() is null then raise exception 'Log in first.'; end if;
  if friend is null then raise exception 'This friend has no account any more.'; end if;
  if liked then
    insert into public.card_likes (owner, card, liker) values (friend, card_id, auth.uid()) on conflict do nothing;
  else
    delete from public.card_likes l where l.owner = friend and l.card = card_id and l.liker = auth.uid();
  end if;
end $$;

-- How many hearts your cards and your friends' cards have. Who gave them is only shown for your own.
create function public.card_likes_near_me() returns table (handle text, card text, likes int, mine boolean, names text[])
language sql stable security definer set search_path = '' as $$
  with friends as (
    select case when f.requester = auth.uid() then f.addressee else f.requester end as id
    from public.friendships f
    where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee)
  )
  select o.handle, l.card, count(*)::int, bool_or(l.liker = auth.uid()),
    case when l.owner = auth.uid() then array_agg(w.name order by l.created_at) end
  from public.card_likes l
  join public.profiles o on o.user_id = l.owner
  join public.profiles w on w.user_id = l.liker
  where auth.uid() is not null
    and (l.owner = auth.uid() or l.owner in (select id from friends))
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted' and ((f.requester = l.owner and f.addressee = l.liker) or (f.addressee = l.owner and f.requester = l.liker))
    )
  group by l.owner, o.handle, l.card
$$;
revoke execute on function public.like_card(text, text, boolean), public.card_likes_near_me() from public, anon;
grant execute on function public.like_card(text, text, boolean), public.card_likes_near_me() to authenticated;
