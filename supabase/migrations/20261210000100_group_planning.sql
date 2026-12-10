-- =====================================================================
-- Group planning for community trips
--
--   trip_polls / trip_poll_options / trip_poll_votes
--        group polls: "budget" (applying the winner updates the trip's
--        budget) and "custom" (any question). One vote per person per poll.
--   trip_participation   each member: in / maybe / out (+ note)
--   trip_itinerary_items shared, day-by-day group itinerary
--   trip_planning        organiser milestones (budget agreed, travel &
--                        stay booked)
--   trip_planning_signals(trip)  everything needed to work out the
--        planning stage automatically (members, chat activity, dates,
--        budget, confirmations, itinerary, bookings)
--   my_trip_ids_for_planning()  my active trips (home page)
--
-- Everything here is visible only to the trip's organiser and accepted
-- members. Safe to re-run.
-- =====================================================================

alter type public.notification_type add value if not exists 'trip_poll_opened';

-- Organiser, or an accepted member, of a trip (also defined by the
-- date-poll migration; repeated so this file stands on its own).
create or replace function public.is_trip_participant(p_trip_id uuid, p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips t where t.id = p_trip_id and t.organizer_id = p_user_id)
      or exists (select 1 from public.trip_members m where m.trip_id = p_trip_id and m.user_id = p_user_id and m.status = 'accepted')
$$;
grant execute on function public.is_trip_participant(uuid, uuid) to authenticated;

create or replace function public.is_trip_organizer(p_trip_id uuid, p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.trips t where t.id = p_trip_id and t.organizer_id = p_user_id)
$$;
grant execute on function public.is_trip_organizer(uuid, uuid) to authenticated;

-- ---------- polls ---------------------------------------------------
create table if not exists public.trip_polls (
  id                 uuid primary key default gen_random_uuid(),
  trip_id            uuid not null references public.trips(id) on delete cascade,
  kind               text not null default 'custom' check (kind in ('budget', 'custom')),
  question           text not null check (char_length(btrim(question)) between 3 and 140),
  status             text not null default 'open' check (status in ('open', 'closed')),
  applied_option_id  uuid,
  created_by         uuid not null references public.users(id) on delete cascade,
  created_at         timestamptz not null default now()
);
create index if not exists trip_polls_trip_idx on public.trip_polls (trip_id);

create table if not exists public.trip_poll_options (
  id          uuid primary key default gen_random_uuid(),
  poll_id     uuid not null references public.trip_polls(id) on delete cascade,
  label       text not null check (char_length(btrim(label)) between 1 and 80),
  budget_min  int check (budget_min is null or budget_min between 0 and 1000000),
  budget_max  int check (budget_max is null or budget_max between 0 and 1000000),
  created_by  uuid not null references public.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint trip_poll_options_budget_ok check (budget_min is null or budget_max is null or budget_max >= budget_min)
);
create index if not exists trip_poll_options_poll_idx on public.trip_poll_options (poll_id);

create table if not exists public.trip_poll_votes (
  poll_id    uuid not null references public.trip_polls(id) on delete cascade,
  option_id  uuid not null references public.trip_poll_options(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

alter table public.trip_polls enable row level security;
alter table public.trip_poll_options enable row level security;
alter table public.trip_poll_votes enable row level security;

drop policy if exists tp_select on public.trip_polls;
create policy tp_select on public.trip_polls for select to authenticated using (public.is_trip_participant(trip_id));
drop policy if exists tp_insert on public.trip_polls;
create policy tp_insert on public.trip_polls for insert to authenticated
  with check (created_by = auth.uid() and public.is_trip_participant(trip_id)
              and (kind = 'custom' or public.is_trip_organizer(trip_id)));
drop policy if exists tp_update on public.trip_polls;
create policy tp_update on public.trip_polls for update to authenticated
  using (created_by = auth.uid() or public.is_trip_organizer(trip_id))
  with check (created_by = auth.uid() or public.is_trip_organizer(trip_id));
drop policy if exists tp_delete on public.trip_polls;
create policy tp_delete on public.trip_polls for delete to authenticated
  using (created_by = auth.uid() or public.is_trip_organizer(trip_id));

drop policy if exists tpo_select on public.trip_poll_options;
create policy tpo_select on public.trip_poll_options for select to authenticated
  using (exists (select 1 from public.trip_polls p where p.id = poll_id and public.is_trip_participant(p.trip_id)));
drop policy if exists tpo_insert on public.trip_poll_options;
create policy tpo_insert on public.trip_poll_options for insert to authenticated
  with check (created_by = auth.uid() and exists (
    select 1 from public.trip_polls p where p.id = poll_id and p.status = 'open' and public.is_trip_participant(p.trip_id)));
drop policy if exists tpo_delete on public.trip_poll_options;
create policy tpo_delete on public.trip_poll_options for delete to authenticated
  using (created_by = auth.uid() or exists (select 1 from public.trip_polls p where p.id = poll_id and public.is_trip_organizer(p.trip_id)));

drop policy if exists tpv_select on public.trip_poll_votes;
create policy tpv_select on public.trip_poll_votes for select to authenticated
  using (exists (select 1 from public.trip_polls p where p.id = poll_id and public.is_trip_participant(p.trip_id)));
drop policy if exists tpv_insert on public.trip_poll_votes;
create policy tpv_insert on public.trip_poll_votes for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.trip_polls p join public.trip_poll_options o on o.poll_id = p.id
    where p.id = poll_id and o.id = option_id and p.status = 'open' and public.is_trip_participant(p.trip_id)));
drop policy if exists tpv_delete on public.trip_poll_votes;
create policy tpv_delete on public.trip_poll_votes for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.trip_polls, public.trip_poll_options to authenticated;
grant select, insert, delete on public.trip_poll_votes to authenticated;

create or replace function public.trip_polls_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_title text;
begin
  if (select count(*) from public.trip_polls where trip_id = new.trip_id and status = 'open') >= 6 then
    raise exception 'Up to 6 open polls per trip — close one first.' using errcode = 'P0001';
  end if;
  new.question := btrim(new.question);
  select title into v_title from public.trips where id = new.trip_id;
  perform public.notify_user(m.user_id, 'trip_poll_opened', 'New poll in ' || v_title, new.question, new.trip_id, interval '1 hour')
  from (
    select user_id from public.trip_members where trip_id = new.trip_id and status = 'accepted'
    union select organizer_id from public.trips where id = new.trip_id
  ) m
  where m.user_id <> new.created_by;
  return new;
end $$;
drop trigger if exists trip_polls_guard on public.trip_polls;
create trigger trip_polls_guard before insert on public.trip_polls
  for each row execute function public.trip_polls_guard();

create or replace function public.trip_poll_options_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.trip_poll_options where poll_id = new.poll_id) >= 8 then
    raise exception 'Up to 8 options per poll.' using errcode = 'P0001';
  end if;
  new.label := btrim(new.label);
  return new;
end $$;
drop trigger if exists trip_poll_options_guard on public.trip_poll_options;
create trigger trip_poll_options_guard before insert on public.trip_poll_options
  for each row execute function public.trip_poll_options_guard();

-- Organiser applies the winning budget option: the trip's budget becomes
-- that range and the poll closes.
create or replace function public.apply_budget_poll(p_option_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v record;
begin
  select o.id, o.budget_min, o.budget_max, p.id as poll_id, p.trip_id, p.kind
    into v
  from public.trip_poll_options o join public.trip_polls p on p.id = o.poll_id
  where o.id = p_option_id;
  if not found then raise exception 'Option not found'; end if;
  if not public.is_trip_organizer(v.trip_id) then
    raise exception 'Only the organiser can apply the budget.' using errcode = '42501';
  end if;
  if v.kind <> 'budget' or (v.budget_min is null and v.budget_max is null) then
    raise exception 'This option has no budget range.' using errcode = 'P0001';
  end if;
  update public.trips set budget_min = coalesce(v.budget_min, v.budget_max), budget_max = coalesce(v.budget_max, v.budget_min), updated_at = now()
  where id = v.trip_id;
  update public.trip_polls set status = 'closed', applied_option_id = v.id where id = v.poll_id;
  insert into public.trip_planning (trip_id, budget_agreed) values (v.trip_id, true)
  on conflict (trip_id) do update set budget_agreed = true, updated_at = now();
end $$;
grant execute on function public.apply_budget_poll(uuid) to authenticated;

-- ---------- participation -------------------------------------------
create table if not exists public.trip_participation (
  trip_id    uuid not null references public.trips(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  status     text not null check (status in ('in', 'maybe', 'out')),
  note       text check (note is null or char_length(note) <= 140),
  updated_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
alter table public.trip_participation enable row level security;
drop policy if exists tpart_select on public.trip_participation;
create policy tpart_select on public.trip_participation for select to authenticated using (public.is_trip_participant(trip_id));
drop policy if exists tpart_write on public.trip_participation;
create policy tpart_write on public.trip_participation for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_trip_participant(trip_id));
grant select, insert, update, delete on public.trip_participation to authenticated;

-- ---------- shared itinerary ----------------------------------------
create table if not exists public.trip_itinerary_items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  day         smallint not null check (day between 1 and 30),
  time_label  text check (time_label is null or char_length(time_label) <= 20),
  title       text not null check (char_length(btrim(title)) between 2 and 120),
  details     text check (details is null or char_length(details) <= 500),
  link        text check (link is null or link ~ '^https://'),
  created_by  uuid not null references public.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists trip_itinerary_items_trip_idx on public.trip_itinerary_items (trip_id, day);
alter table public.trip_itinerary_items enable row level security;
drop policy if exists tii_select on public.trip_itinerary_items;
create policy tii_select on public.trip_itinerary_items for select to authenticated using (public.is_trip_participant(trip_id));
drop policy if exists tii_insert on public.trip_itinerary_items;
create policy tii_insert on public.trip_itinerary_items for insert to authenticated
  with check (created_by = auth.uid() and public.is_trip_participant(trip_id));
drop policy if exists tii_modify on public.trip_itinerary_items;
create policy tii_modify on public.trip_itinerary_items for update to authenticated
  using (created_by = auth.uid() or public.is_trip_organizer(trip_id))
  with check (created_by = auth.uid() or public.is_trip_organizer(trip_id));
drop policy if exists tii_delete on public.trip_itinerary_items;
create policy tii_delete on public.trip_itinerary_items for delete to authenticated
  using (created_by = auth.uid() or public.is_trip_organizer(trip_id));
grant select, insert, update, delete on public.trip_itinerary_items to authenticated;

create or replace function public.trip_itinerary_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.trip_itinerary_items where trip_id = new.trip_id) >= 150 then
    raise exception 'The itinerary is full (150 items).' using errcode = 'P0001';
  end if;
  new.title := btrim(new.title);
  return new;
end $$;
drop trigger if exists trip_itinerary_guard on public.trip_itinerary_items;
create trigger trip_itinerary_guard before insert on public.trip_itinerary_items
  for each row execute function public.trip_itinerary_guard();

-- ---------- organiser milestones ------------------------------------
create table if not exists public.trip_planning (
  trip_id         uuid primary key references public.trips(id) on delete cascade,
  budget_agreed   boolean not null default false,
  transport_booked boolean not null default false,
  stay_booked     boolean not null default false,
  updated_at      timestamptz not null default now()
);
alter table public.trip_planning enable row level security;
drop policy if exists tpl_select on public.trip_planning;
create policy tpl_select on public.trip_planning for select to authenticated using (public.is_trip_participant(trip_id));
drop policy if exists tpl_write on public.trip_planning;
create policy tpl_write on public.trip_planning for all to authenticated
  using (public.is_trip_organizer(trip_id)) with check (public.is_trip_organizer(trip_id));
grant select, insert, update on public.trip_planning to authenticated;

-- ---------- planning signals (auto status) --------------------------
create or replace function public.trip_planning_signals_for(p_trip_ids uuid[])
returns table (
  trip_id uuid,
  title text,
  destination text,
  trip_status public.trip_status,
  organizer_id uuid,
  people int,
  message_count int,
  last_message_at timestamptz,
  dates_confirmed boolean,
  start_date date,
  end_date date,
  window_start date,
  window_end date,
  budget_agreed boolean,
  confirmed_in int,
  maybe int,
  out_count int,
  itinerary_items int,
  transport_booked boolean,
  stay_booked boolean,
  open_polls int
)
language sql stable security definer set search_path = public as $$
  select
    t.id, t.title, d.name, t.status, t.organizer_id,
    1 + (select count(*)::int from public.trip_members m where m.trip_id = t.id and m.status = 'accepted' and m.user_id <> t.organizer_id),
    (select count(*)::int from public.messages ms join public.chat_rooms r on r.id = ms.room_id where r.trip_id = t.id),
    (select max(ms.created_at) from public.messages ms join public.chat_rooms r on r.id = ms.room_id where r.trip_id = t.id),
    (t.availability_start is not null and t.availability_start = t.availability_end and t.start_date is not null),
    t.start_date, t.end_date, t.availability_start, t.availability_end,
    coalesce(pl.budget_agreed, false),
    (select count(*)::int from public.trip_participation p where p.trip_id = t.id and p.status = 'in'),
    (select count(*)::int from public.trip_participation p where p.trip_id = t.id and p.status = 'maybe'),
    (select count(*)::int from public.trip_participation p where p.trip_id = t.id and p.status = 'out'),
    (select count(*)::int from public.trip_itinerary_items i where i.trip_id = t.id)
      + case when jsonb_typeof(t.itinerary_days) = 'array' then jsonb_array_length(t.itinerary_days) else 0 end,
    coalesce(pl.transport_booked, false),
    coalesce(pl.stay_booked, false),
    (select count(*)::int from public.trip_polls p where p.trip_id = t.id and p.status = 'open')
  from public.trips t
  left join public.destinations d on d.id = t.destination_id
  left join public.trip_planning pl on pl.trip_id = t.id
  where t.id = any(p_trip_ids[1:50])
    and t.kind = 'community'
    and public.is_trip_participant(t.id)
$$;
grant execute on function public.trip_planning_signals_for(uuid[]) to authenticated;

-- Every active trip I'm organising or going on (home page).
create or replace function public.my_trip_ids_for_planning()
returns table (trip_id uuid)
language sql stable security definer set search_path = public as $$
  select t.id from public.trips t
  where t.kind = 'community'
    and (t.status in ('live', 'in_progress') or (t.status = 'completed' and t.updated_at > now() - interval '21 days'))
    and (t.organizer_id = auth.uid()
         or exists (select 1 from public.trip_members m where m.trip_id = t.id and m.user_id = auth.uid() and m.status = 'accepted'))
  order by t.updated_at desc
  limit 20
$$;
grant execute on function public.my_trip_ids_for_planning() to authenticated;
