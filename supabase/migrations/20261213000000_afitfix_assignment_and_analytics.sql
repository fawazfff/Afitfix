-- 1) Who is handling a report (staff name or team). Only admins can change it (existing update policy).
alter table public.complaints add column if not exists assigned_to text
  check (assigned_to is null or char_length(assigned_to) <= 120);

-- 2) Admin analytics computed in the database, so the browser no longer downloads thousands of rows.
create or replace function public.admin_report_analytics()
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare result jsonb;
begin
  if not private.is_admin() then
    raise exception 'Only admins can view report analytics';
  end if;

  select jsonb_build_object(
    'days', coalesce((
      select jsonb_agg(jsonb_build_object('key', to_char(d, 'YYYY-MM-DD'), 'count', coalesce(c.n, 0)) order by d)
      from generate_series(((now() at time zone 'utc')::date - 13)::timestamp, (now() at time zone 'utc')::date::timestamp, interval '1 day') as g(d)
      left join (
        select (created_at at time zone 'utc')::date as day, count(*) as n
        from public.complaints
        where created_at >= ((now() at time zone 'utc')::date - 13)
        group by 1
      ) c on c.day = g.d::date
    ), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('label', category, 'count', n) order by n desc)
      from (select category, count(*) as n from public.complaints group by category) t
    ), '[]'::jsonb),
    'locations', coalesce((
      select jsonb_agg(jsonb_build_object('label', loc, 'count', n) order by n desc)
      from (
        select btrim(location) as loc, count(*) as n from public.complaints
        where btrim(location) <> '' group by 1 order by n desc, loc limit 5
      ) t
    ), '[]'::jsonb),
    'statuses', coalesce((
      select jsonb_agg(jsonb_build_object('status', status::text, 'count', n))
      from (select status, count(*) as n from public.complaints group by status) t
    ), '[]'::jsonb),
    'avg_resolution_hours', (
      select avg(extract(epoch from (r.first_resolved - c.created_at)) / 3600.0)
      from public.complaints c
      join (
        select complaint_id, min(created_at) as first_resolved
        from public.complaint_status_history where new_status = 'resolved' group by complaint_id
      ) r on r.complaint_id = c.id
      where r.first_resolved >= c.created_at
    ),
    'resolution_count', (
      select count(*)
      from public.complaints c
      join (
        select complaint_id, min(created_at) as first_resolved
        from public.complaint_status_history where new_status = 'resolved' group by complaint_id
      ) r on r.complaint_id = c.id
      where r.first_resolved >= c.created_at
    )
  ) into result;
  return result;
end;
$$;

revoke all on function public.admin_report_analytics() from public, anon;
grant execute on function public.admin_report_analytics() to authenticated;
