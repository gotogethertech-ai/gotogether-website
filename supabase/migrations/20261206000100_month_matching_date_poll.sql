-- =====================================================================
-- Month-based matching + group date poll
--
-- 1. Existing open community trips: exact dates removed, month kept.
--    Each trip's window becomes the whole month (from today if it's the
--    current month), and its length snaps to a standard bucket
--    (weekend 2–3 / short 4–5 / week 6–8 / longer 9–14 days), so trips
--    in the same area + month now match. Originals are backed up in
--    trip_dates_backup (restore query at the bottom).
--    Verified-partner trips keep their fixed departure dates.
-- 2. Date poll: the organiser proposes date options inside the trip's
--    month, members vote, the organiser confirms → the trip gets exact
--    dates. Members are notified at each step.
-- Safe to re-run.
-- =====================================================================

alter type public.notification_type add value if not exists 'date_poll_opened';
alter type public.notification_type add value if not exists 'trip_dates_confirmed';

-- ---------- 2. date poll --------------------------------------------
create table if not exists public.trip_date_options (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references public.trips(id) on delete cascade,
  start_date   date not null,
  end_date     date not null,
  created_by   uuid not null references public.users(id) on delete cascade,
  confirmed_at timestamptz,
  created_at   timestamptz not null default now(),
  constraint trip_date_options_ok check (end_date >= start_date and end_date - start_date <= 30),
  unique (trip_id, start_date, end_date)
);
create index if not exists trip_date_options_trip_idx on public.trip_date_options (trip_id);

create table if not exists public.trip_date_votes (
  option_id  uuid not null references public.trip_date_options(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (option_id, user_id)
);

-- Organiser, or an accepted member, of a trip.
create or replace function public.is_trip_participant(p_trip_id uuid, p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips t where t.id = p_trip_id and t.organizer_id = p_user_id)
      or exists (select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = p_user_id and m.status = 'accepted')
$$;
grant execute on function public.is_trip_participant(uuid, uuid) to authenticated;

alter table public.trip_date_options enable row level security;
drop policy if exists tdo_select on public.trip_date_options;
create policy tdo_select on public.trip_date_options for select using (true);
drop policy if exists tdo_insert on public.trip_date_options;
create policy tdo_insert on public.trip_date_options for insert to authenticated
  with check (created_by = auth.uid()
              and exists (select 1 from public.trips t where t.id = trip_id and t.organizer_id = auth.uid()));
drop policy if exists tdo_delete on public.trip_date_options;
create policy tdo_delete on public.trip_date_options for delete to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.organizer_id = auth.uid()) and confirmed_at is null);
grant select on public.trip_date_options to anon, authenticated;
grant insert, delete on public.trip_date_options to authenticated;

alter table public.trip_date_votes enable row level security;
drop policy if exists tdv_select on public.trip_date_votes;
create policy tdv_select on public.trip_date_votes for select to authenticated
  using (exists (select 1 from public.trip_date_options o where o.id = option_id and public.is_trip_participant(o.trip_id)));
drop policy if exists tdv_insert on public.trip_date_votes;
create policy tdv_insert on public.trip_date_votes for insert to authenticated
  with check (user_id = auth.uid()
              and exists (select 1 from public.trip_date_options o where o.id = option_id and public.is_trip_participant(o.trip_id)));
drop policy if exists tdv_delete on public.trip_date_votes;
create policy tdv_delete on public.trip_date_votes for delete to authenticated using (user_id = auth.uid());
grant select, insert, delete on public.trip_date_votes to authenticated;

-- Options must start inside the trip's month window; max 4 open options.
create or replace function public.trip_date_options_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_trip record;
begin
  select title, availability_start, availability_end, kind into v_trip from public.trips where id = new.trip_id;
  if v_trip.kind <> 'community' then
    raise exception 'Partner trips already have fixed dates.' using errcode = 'P0001';
  end if;
  if new.start_date < current_date then
    raise exception 'Pick dates in the future.' using errcode = 'check_violation';
  end if;
  if v_trip.availability_start is not null and v_trip.availability_end is not null
     and (new.start_date < date_trunc('month', v_trip.availability_start)::date or new.start_date > v_trip.availability_end) then
    raise exception 'Date options must start within the trip''s month.' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.trip_date_options where trip_id = new.trip_id and confirmed_at is null) >= 4 then
    raise exception 'Up to 4 date options at a time — remove one first.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists trip_date_options_guard on public.trip_date_options;
create trigger trip_date_options_guard before insert on public.trip_date_options
  for each row execute function public.trip_date_options_guard();

-- Tell members when date options are proposed (at most once a day per
-- trip, so adding several options doesn't spam them).
create or replace function public.notify_date_poll_opened()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_title text;
begin
  select title into v_title from public.trips where id = new.trip_id;
  perform public.notify_user(m.user_id, 'date_poll_opened', 'Vote on dates for ' || v_title,
    'Your organiser proposed dates. Pick the ones that work for you.', new.trip_id, interval '1 day')
  from public.trip_members m where m.trip_id = new.trip_id and m.status = 'accepted';
  return new;
end $$;
drop trigger if exists notify_date_poll_opened on public.trip_date_options;
create trigger notify_date_poll_opened after insert on public.trip_date_options
  for each row execute function public.notify_date_poll_opened();

-- Poll with counts (public: anyone viewing the trip sees which dates are
-- being discussed; voter identities stay private to participants).
create or replace function public.trip_date_poll(p_trip_id uuid)
returns table (option_id uuid, start_date date, end_date date, votes int, viewer_voted boolean, confirmed boolean)
language sql stable security definer set search_path = public as $$
  select o.id, o.start_date, o.end_date,
         (select count(*)::int from public.trip_date_votes v where v.option_id = o.id),
         exists (select 1 from public.trip_date_votes v where v.option_id = o.id and v.user_id = auth.uid()),
         o.confirmed_at is not null
  from public.trip_date_options o
  where o.trip_id = p_trip_id
  order by o.confirmed_at is null, o.start_date
$$;
grant execute on function public.trip_date_poll(uuid) to anon, authenticated;

-- Organiser confirms an option: the trip gets exact dates (joining closes
-- on the start date), other options are cleared, members are notified.
create or replace function public.confirm_trip_dates(p_option_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_opt public.trip_date_options%rowtype;
  v_trip record;
  v_days int;
begin
  select * into v_opt from public.trip_date_options where id = p_option_id;
  if not found then raise exception 'Option not found'; end if;
  select id, title, organizer_id into v_trip from public.trips where id = v_opt.trip_id;
  if v_trip.organizer_id is distinct from auth.uid() then
    raise exception 'Only the organiser can confirm dates.' using errcode = '42501';
  end if;
  v_days := (v_opt.end_date - v_opt.start_date) + 1;
  update public.trips
  set start_date = v_opt.start_date, end_date = v_opt.end_date,
      availability_start = v_opt.start_date, availability_end = v_opt.start_date,
      duration_min = v_days, duration_max = v_days, updated_at = now()
  where id = v_trip.id;
  delete from public.trip_date_options where trip_id = v_trip.id and id <> p_option_id;
  update public.trip_date_options set confirmed_at = now() where id = p_option_id;
  perform public.notify_user(m.user_id, 'trip_dates_confirmed', 'Dates confirmed for ' || v_trip.title,
    to_char(v_opt.start_date, 'DD Mon') || ' – ' || to_char(v_opt.end_date, 'DD Mon YYYY') || '. Time to book tickets!', v_trip.id)
  from public.trip_members m where m.trip_id = v_trip.id and m.status = 'accepted';
end $$;
grant execute on function public.confirm_trip_dates(uuid) to authenticated;

-- ---------- 1. backfill existing trips to month windows -------------
create table if not exists public.trip_dates_backup (
  trip_id            uuid primary key references public.trips(id) on delete cascade,
  availability_start date,
  availability_end   date,
  duration_min       int,
  duration_max       int,
  backed_up_at       timestamptz not null default now()
);

insert into public.trip_dates_backup (trip_id, availability_start, availability_end, duration_min, duration_max)
select id, availability_start, availability_end, duration_min, duration_max
from public.trips
where kind = 'community'
  and status in ('draft', 'live')
  and availability_start is not null
  and coalesce(availability_end, availability_start) >= current_date
on conflict (trip_id) do nothing;

with base as (
  select t.id,
         date_trunc('month', greatest(t.availability_start, current_date))::date as month_start,
         coalesce(t.duration_min, t.duration_max) as len
  from public.trips t
  join public.trip_dates_backup b on b.trip_id = t.id
  where t.kind = 'community' and t.status in ('draft', 'live')
)
update public.trips t
set availability_start = greatest(b.month_start, current_date),
    availability_end   = (b.month_start + interval '1 month - 1 day')::date,
    duration_min = case when b.len is null then t.duration_min when b.len <= 3 then 2 when b.len <= 5 then 4 when b.len <= 8 then 6 else 9 end,
    duration_max = case when b.len is null then t.duration_max when b.len <= 3 then 3 when b.len <= 5 then 5 when b.len <= 8 then 8 else 14 end,
    updated_at = now()
from base b
where t.id = b.id
  and not exists (select 1 from public.trip_date_options o where o.trip_id = t.id and o.confirmed_at is not null);
-- (the NOT EXISTS keeps re-runs from undoing dates a group already confirmed)

-- ---------- restore (only if you ever need to undo step 1) ----------
-- update public.trips t set availability_start = b.availability_start, availability_end = b.availability_end,
--   duration_min = b.duration_min, duration_max = b.duration_max
-- from public.trip_dates_backup b where b.trip_id = t.id;
