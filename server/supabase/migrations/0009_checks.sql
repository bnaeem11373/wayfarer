-- The app already keeps to these rules. Now the server does too, so a changed copy of the app can't take
-- "Bob" next to "bob", use look-alike letters, or fill the database.
alter table public.profiles
  add constraint profiles_handle_check check (handle ~ '^[a-z0-9._]{1,20}$'),
  add constraint profiles_name_check check (char_length(name) <= 200);
alter table public.friendships add constraint friendships_check check (requester <> addressee);
-- The largest log today is under 50 kB.
alter table public.atlases add constraint atlases_data_check check (octet_length(data::text) <= 5000000);

create index if not exists friendships_addressee on public.friendships (addressee);
alter function public._pin_km(jsonb, text) set search_path = '';
alter function public._score_turn(jsonb, text, numeric) set search_path = '';
-- The apps never use these, and row level security does not cover emptying a table.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
