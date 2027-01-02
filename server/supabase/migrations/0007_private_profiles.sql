-- Run this after the apps that use 0006 are live. Before, every signed-in person could list all names and
-- handles, and a friend could read a whole atlas, settings and wish list included.
drop policy "read profiles" on public.profiles;
create policy "read your own and your friends' profiles" on public.profiles for select to authenticated using (
  user_id = (select auth.uid())
  or exists (select 1 from public.friendships f
    where (f.requester = (select auth.uid()) and f.addressee = profiles.user_id)
       or (f.addressee = (select auth.uid()) and f.requester = profiles.user_id))
);
drop policy "friends read atlas" on public.atlases;
