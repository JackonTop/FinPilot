begin;

alter table public.transactions
  add column forecast_frequency text check (forecast_frequency in ('monthly', 'oneOff')),
  add column is_opening_balance boolean not null default false,
  add constraint transactions_opening_balance_shape check (
    not is_opening_balance or (direction = 'income' and category = 'other_income' and forecast_frequency is null)
  );

create unique index transactions_one_opening_balance_per_owner
  on public.transactions (user_id) where is_opening_balance;

grant insert (forecast_frequency, is_opening_balance) on table public.transactions to authenticated;
grant update (forecast_frequency, is_opening_balance) on table public.transactions to authenticated;

commit;
