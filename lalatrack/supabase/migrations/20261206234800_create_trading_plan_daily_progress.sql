create table public.trading_plan_daily_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  session_date date not null,
  achieved boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, session_date)
);

alter table public.trading_plan_daily_progress enable row level security;

create policy "Users can manage their own daily execution progress"
on public.trading_plan_daily_progress
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant select, insert, update
on public.trading_plan_daily_progress
to authenticated;
