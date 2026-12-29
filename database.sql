create table if not exists public.days (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date    date not null,
  sales   numeric not null check (sales >= 0),
  cost    numeric not null check (cost >= 0),
  exp     numeric not null check (exp >= 0),
  primary key (user_id, date)
);
alter table public.days enable row level security;
create policy "own rows" on public.days for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.days to authenticated;
