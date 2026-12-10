-- Supports the admin analytics query that reads "resolved" status history in time order,
-- and the registered-students list ordered by signup time.
create index if not exists status_history_new_status_created_idx
  on public.complaint_status_history(new_status, created_at);
create index if not exists profiles_created_at_idx
  on public.profiles(created_at desc);
