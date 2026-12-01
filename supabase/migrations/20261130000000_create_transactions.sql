begin;

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  direction text not null check (direction in ('income', 'expense')),
  amount_vnd bigint not null check (amount_vnd between 1 and 1000000000000),
  occurred_on date not null check (occurred_on between date '1900-01-01' and date '9999-12-31'),
  category text not null,
  description text not null default '' check (char_length(description) <= 240),
  created_at timestamptz not null default now(),
  constraint transactions_direction_category check (
    (direction = 'income' and category in ('salary', 'freelance', 'support', 'other_income'))
    or (direction = 'expense' and category in ('food', 'housing', 'transport', 'education', 'shopping', 'entertainment', 'health', 'bills', 'other_expense'))
  )
);

create index transactions_user_id_id_idx on public.transactions (user_id, id);

alter table public.transactions enable row level security;
revoke all on table public.transactions from public, anon, authenticated;
grant select, delete on table public.transactions to authenticated;
grant insert (direction, amount_vnd, occurred_on, category, description)
  on table public.transactions to authenticated;
grant update (direction, amount_vnd, occurred_on, category, description)
  on table public.transactions to authenticated;

create policy transactions_select_own on public.transactions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy transactions_insert_own on public.transactions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy transactions_update_own on public.transactions
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy transactions_delete_own on public.transactions
  for delete to authenticated using ((select auth.uid()) = user_id);

commit;
