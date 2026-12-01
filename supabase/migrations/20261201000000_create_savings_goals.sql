begin;
create table public.savings_goals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 120 and name ~ '[^[:space:]]'),
 target_vnd bigint not null check (target_vnd between 1 and 1000000000000),
 saved_vnd bigint not null check (saved_vnd between 0 and 1000000000000),
 target_date date not null check (target_date between date '1900-01-01' and date '9999-12-31')
);
create index savings_goals_owner_idx on public.savings_goals(user_id,id);
alter table public.savings_goals enable row level security;
revoke all on public.savings_goals from public, anon, authenticated;
grant select, delete on public.savings_goals to authenticated;
grant insert (name,target_vnd,saved_vnd,target_date), update (name,target_vnd,saved_vnd,target_date)
 on public.savings_goals to authenticated;
create policy savings_goals_own on public.savings_goals for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
commit;
