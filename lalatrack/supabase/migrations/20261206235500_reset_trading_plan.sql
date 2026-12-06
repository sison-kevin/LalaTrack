create or replace function public.reset_trading_plan()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  authenticated_user_id uuid := auth.uid();
begin
  if authenticated_user_id is null then
    raise exception 'Authentication required';
  end if;

  delete from public.trading_plan_daily_progress
  where user_id = authenticated_user_id;

  delete from public.trading_plans
  where user_id = authenticated_user_id;
end;
$$;

revoke all on function public.reset_trading_plan() from public;
revoke all on function public.reset_trading_plan() from anon;
grant execute on function public.reset_trading_plan() to authenticated;

notify pgrst, 'reload schema';
