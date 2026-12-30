-- A exécuter une fois dans le SQL Editor de chaque projet Supabase.
create table if not exists public.keep_alive (id int primary key);
insert into public.keep_alive (id) values (1) on conflict do nothing;

alter table public.keep_alive enable row level security;
grant select on public.keep_alive to anon;

drop policy if exists "lecture keep_alive" on public.keep_alive;
create policy "lecture keep_alive" on public.keep_alive
  for select to anon using (true);
