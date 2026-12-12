-- Aggregate in the database instead of downloading rows to the browser.
-- Both functions run as the caller (security invoker), so Row Level Security still applies.

-- Vote totals per report, plus whether the signed-in user voted. Not capped at 1,000 rows.
create or replace function public.report_vote_summary(p_ids uuid[])
returns table (complaint_id uuid, vote_count bigint, voted boolean)
language sql stable security invoker set search_path = ''
as $$
  select v.complaint_id, count(*)::bigint, coalesce(bool_or(v.user_id = (select auth.uid())), false)
  from public.complaint_votes v
  where v.complaint_id = any(p_ids)
  group by v.complaint_id;
$$;

-- Report totals for the admin overview in one round trip instead of three.
create or replace function public.report_status_counts()
returns table (total bigint, resolved bigint, open_count bigint)
language sql stable security invoker set search_path = ''
as $$
  select count(*)::bigint,
         (count(*) filter (where status = 'resolved'))::bigint,
         (count(*) filter (where status <> 'resolved'))::bigint
  from public.complaints;
$$;

revoke all on function public.report_vote_summary(uuid[]) from public, anon;
revoke all on function public.report_status_counts() from public, anon;
grant execute on function public.report_vote_summary(uuid[]) to authenticated;
grant execute on function public.report_status_counts() to authenticated;
