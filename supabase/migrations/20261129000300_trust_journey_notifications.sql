-- =====================================================================
-- Trust score transparency (section 5), travel journey: stats, map and
-- bucket list (section 4), and notifications for the main events (5.6).
-- Safe to re-run.
-- =====================================================================

-- ---------- 5.1 / 5.2  trust_summary() ------------------------------
-- The facts behind each person's Trust Score, for profile breakdowns and
-- listing cards. `score` is NULL for people with no published reviews
-- (shown as "New traveller") unless an admin has frozen a manual score.
create or replace function public.trust_summary(p_user_ids uuid[])
returns table (
  user_id uuid,
  score numeric,
  review_count int,
  avg_rating numeric,
  trips_organized_completed int,
  trips_joined_completed int,
  organizer_cancellations int
)
language sql stable security definer set search_path = public as $$
  select
    u.id,
    case when coalesce(r.cnt, 0) > 0 or coalesce(ts.is_frozen, false) then ts.score else null end,
    coalesce(r.cnt, 0)::int,
    r.avg_rating,
    (select count(*) from public.trips t
      where t.organizer_id = u.id and t.status = 'completed')::int,
    (select count(*) from public.trip_members m join public.trips t on t.id = m.trip_id
      where m.user_id = u.id and m.status = 'accepted' and t.status = 'completed' and t.organizer_id <> u.id)::int,
    (select count(*) from public.trips t
      where t.organizer_id = u.id and t.status = 'cancelled' and t.cancelled_by_role = 'organizer')::int
  from (select distinct unnest(p_user_ids[1:200]) as id) ids
  join public.users u on u.id = ids.id and u.deleted_at is null
  left join public.trust_scores ts on ts.user_id = u.id
  left join lateral (
    select count(*) as cnt, round(avg(rv.rating)::numeric, 2) as avg_rating
    from public.reviews rv where rv.reviewee_id = u.id and rv.visibility = 'published'
  ) r on true
$$;
grant execute on function public.trust_summary(uuid[]) to anon, authenticated;

-- ---------- 4.1  destination geography ------------------------------
alter table public.destinations add column if not exists state text;
alter table public.destinations add column if not exists kinds text[] not null default '{}';
alter table public.destinations add column if not exists latitude numeric;
alter table public.destinations add column if not exists longitude numeric;

do $$ begin
  alter table public.destinations add constraint destinations_kinds_ok
    check (kinds <@ array['mountain','beach','city','heritage','spiritual','lake','desert','forest','island','valley','hill_station']::text[]);
exception when duplicate_object then null; end $$;

-- Seed geography for the launch destinations (only fills blanks).
with seed(pattern, state, kinds, lat, lng) as (values
  ('%ladakh%',      'Ladakh',           array['mountain','lake','desert'], 34.1526, 77.5771),
  ('%leh%',         'Ladakh',           array['mountain','lake'],          34.1526, 77.5771),
  ('%spiti%',       'Himachal Pradesh', array['mountain','valley'],        32.2461, 78.0349),
  ('%manali%',      'Himachal Pradesh', array['mountain','hill_station'],  32.2432, 77.1892),
  ('%kullu%',       'Himachal Pradesh', array['mountain','valley'],        31.9579, 77.1095),
  ('%kasol%',       'Himachal Pradesh', array['mountain','valley'],        32.0099, 77.3149),
  ('%bir%',         'Himachal Pradesh', array['mountain'],                 32.0444, 76.7194),
  ('%mcleod%',      'Himachal Pradesh', array['mountain','spiritual'],     32.2426, 76.3213),
  ('%dharamshala%', 'Himachal Pradesh', array['mountain','spiritual'],     32.2190, 76.3234),
  ('%shimla%',      'Himachal Pradesh', array['mountain','hill_station'],  31.1048, 77.1734),
  ('%rishikesh%',   'Uttarakhand',      array['spiritual','mountain'],     30.0869, 78.2676),
  ('%mussoorie%',   'Uttarakhand',      array['mountain','hill_station'],  30.4598, 78.0644),
  ('%nainital%',    'Uttarakhand',      array['mountain','lake','hill_station'], 29.3919, 79.4542),
  ('%chopta%',      'Uttarakhand',      array['mountain'],                 30.4864, 79.2154),
  ('%auli%',        'Uttarakhand',      array['mountain'],                 30.5287, 79.5689),
  ('%kedarnath%',   'Uttarakhand',      array['mountain','spiritual'],     30.7352, 79.0669),
  ('%goa%',         'Goa',              array['beach'],                    15.2993, 74.1240),
  ('%gokarna%',     'Karnataka',        array['beach','spiritual'],        14.5479, 74.3188),
  ('%jaipur%',      'Rajasthan',        array['city','heritage'],          26.9124, 75.7873),
  ('%udaipur%',     'Rajasthan',        array['city','heritage','lake'],   24.5854, 73.7125),
  ('%jaisalmer%',   'Rajasthan',        array['desert','heritage'],        26.9157, 70.9083),
  ('%jodhpur%',     'Rajasthan',        array['city','heritage'],          26.2389, 73.0243),
  ('%kashmir%',     'Jammu and Kashmir',array['mountain','lake','valley'], 34.0837, 74.7973),
  ('%srinagar%',    'Jammu and Kashmir',array['lake','city'],              34.0837, 74.7973),
  ('%gulmarg%',     'Jammu and Kashmir',array['mountain'],                 34.0484, 74.3805),
  ('%varanasi%',    'Uttar Pradesh',    array['spiritual','heritage','city'], 25.3176, 82.9739),
  ('%agra%',        'Uttar Pradesh',    array['heritage','city'],          27.1767, 78.0081),
  ('%andaman%',     'Andaman and Nicobar Islands', array['beach','island'], 11.6234, 92.7265),
  ('%meghalaya%',   'Meghalaya',        array['mountain','forest'],        25.4670, 91.3662),
  ('%darjeeling%',  'West Bengal',      array['mountain','hill_station'],  27.0410, 88.2663),
  ('%munnar%',      'Kerala',           array['mountain','hill_station'],  10.0889, 77.0595),
  ('%kerala%',      'Kerala',           array['beach','forest'],           10.8505, 76.2711),
  ('%pondicherry%', 'Puducherry',       array['beach','heritage'],         11.9416, 79.8083),
  ('%hampi%',       'Karnataka',        array['heritage'],                 15.3350, 76.4600)
)
update public.destinations d
set state = coalesce(d.state, s.state),
    kinds = case when cardinality(d.kinds) = 0 then s.kinds else d.kinds end,
    latitude = coalesce(d.latitude, s.lat),
    longitude = coalesce(d.longitude, s.lng)
from seed s
where (lower(d.slug) like s.pattern or lower(d.name) like s.pattern)
  and (d.state is null or d.latitude is null or cardinality(d.kinds) = 0);

-- Staff editor for the new columns (admin destinations form).
create or replace function public.admin_set_destination_geo(
  p_destination_id uuid, p_state text, p_kinds text[], p_latitude numeric, p_longitude numeric
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_latitude is not null and (p_latitude < -90 or p_latitude > 90) then raise exception 'Invalid latitude'; end if;
  if p_longitude is not null and (p_longitude < -180 or p_longitude > 180) then raise exception 'Invalid longitude'; end if;
  update public.destinations
  set state = nullif(btrim(p_state), ''), kinds = coalesce(p_kinds, '{}'), latitude = p_latitude, longitude = p_longitude, updated_at = now()
  where id = p_destination_id;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, new_value)
  values (auth.uid(), 'destination_geo_updated', 'destination', p_destination_id,
          jsonb_build_object('state', p_state, 'kinds', p_kinds, 'latitude', p_latitude, 'longitude', p_longitude));
end $$;
grant execute on function public.admin_set_destination_geo(uuid, text, text[], numeric, numeric) to authenticated;

-- ---------- 4.2  visited_places (self-reported) ---------------------
create table if not exists public.visited_places (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users(id) on delete cascade,
  destination_id uuid references public.destinations(id) on delete set null,
  place_name     text not null check (char_length(btrim(place_name)) between 2 and 80),
  state          text check (state is null or char_length(state) <= 60),
  kinds          text[] not null default '{}'
                 check (kinds <@ array['mountain','beach','city','heritage','spiritual','lake','desert','forest','island','valley','hill_station']::text[]),
  latitude       numeric check (latitude is null or latitude between -90 and 90),
  longitude      numeric check (longitude is null or longitude between -180 and 180),
  visited_on     date check (visited_on is null or visited_on <= current_date + 1),
  note           text check (note is null or char_length(note) <= 200),
  created_at     timestamptz not null default now()
);
create unique index if not exists visited_places_unique on public.visited_places (user_id, lower(place_name));
alter table public.visited_places enable row level security;
drop policy if exists visited_places_select on public.visited_places;
create policy visited_places_select on public.visited_places for select using (true);
drop policy if exists visited_places_write on public.visited_places;
create policy visited_places_write on public.visited_places for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.visited_places to anon, authenticated;
grant insert, update, delete on public.visited_places to authenticated;

-- ---------- 4.4  bucket_list ----------------------------------------
create table if not exists public.bucket_list (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users(id) on delete cascade,
  destination_id uuid references public.destinations(id) on delete set null,
  place_name     text not null check (char_length(btrim(place_name)) between 2 and 80),
  state          text check (state is null or char_length(state) <= 60),
  latitude       numeric check (latitude is null or latitude between -90 and 90),
  longitude      numeric check (longitude is null or longitude between -180 and 180),
  note           text check (note is null or char_length(note) <= 200),
  created_at     timestamptz not null default now()
);
create unique index if not exists bucket_list_unique on public.bucket_list (user_id, lower(place_name));
alter table public.bucket_list enable row level security;
drop policy if exists bucket_list_select on public.bucket_list;
create policy bucket_list_select on public.bucket_list for select using (true);
drop policy if exists bucket_list_write on public.bucket_list;
create policy bucket_list_write on public.bucket_list for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select on public.bucket_list to anon, authenticated;
grant insert, update, delete on public.bucket_list to authenticated;

create or replace function public.journey_row_limits()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_max int := case tg_table_name when 'visited_places' then 500 else 200 end;
  v_count int;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into v_count using new.user_id;
  if v_count >= v_max then
    raise exception 'You''ve reached the limit of % places.', v_max using errcode = 'P0001';
  end if;
  new.place_name := btrim(new.place_name);
  return new;
end $$;
drop trigger if exists visited_places_limits on public.visited_places;
create trigger visited_places_limits before insert on public.visited_places
  for each row execute function public.journey_row_limits();
drop trigger if exists bucket_list_limits on public.bucket_list;
create trigger bucket_list_limits before insert on public.bucket_list
  for each row execute function public.journey_row_limits();

-- ---------- 4.1 / 4.5  travel_journey() -----------------------------
-- Every place a person has been: completed GoTogether trips (as organiser
-- or accepted member) plus self-reported visits. Public, like a profile.
create or replace function public.travel_journey(p_user_id uuid)
returns table (
  source text,
  trip_id uuid,
  trip_title text,
  role text,
  place_name text,
  destination_slug text,
  state text,
  kinds text[],
  latitude numeric,
  longitude numeric,
  visited_on date
)
language sql stable security definer set search_path = public as $$
  select 'trip'::text as source, t.id as trip_id, t.title as trip_title,
         case when t.organizer_id = p_user_id then 'organizer' else 'member' end as role,
         coalesce(d.name, t.title) as place_name, d.slug as destination_slug, d.state as state,
         coalesce(d.kinds, '{}') as kinds, d.latitude as latitude, d.longitude as longitude,
         coalesce(t.end_date, t.fixed_end_date, t.availability_end, t.start_date, t.updated_at::date) as visited_on
  from public.trips t
  left join public.destinations d on d.id = t.destination_id
  where t.status = 'completed'
    and (t.organizer_id = p_user_id
         or exists (select 1 from public.trip_members m
                    where m.trip_id = t.id and m.user_id = p_user_id and m.status = 'accepted'))
    and exists (select 1 from public.users u where u.id = p_user_id and u.deleted_at is null)
  union all
  select 'self', null, null, null, v.place_name, d.slug, coalesce(v.state, d.state),
         case when cardinality(v.kinds) > 0 then v.kinds else coalesce(d.kinds, '{}') end,
         coalesce(v.latitude, d.latitude), coalesce(v.longitude, d.longitude), v.visited_on
  from public.visited_places v
  left join public.destinations d on d.id = v.destination_id
  where v.user_id = p_user_id
    and exists (select 1 from public.users u where u.id = p_user_id and u.deleted_at is null)
  order by visited_on desc nulls last
$$;
grant execute on function public.travel_journey(uuid) to anon, authenticated;

-- ---------- 5.6  notifications for the main events ------------------
-- One helper with de-duplication, so if another trigger (or a retry)
-- already wrote the same notification moments ago we don't double up.
create or replace function public.notify_user(
  p_user_id uuid, p_type public.notification_type, p_title text, p_body text,
  p_trip_id uuid default null, p_dedupe interval default interval '2 minutes'
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user_id is null then return; end if;
  if exists (
    select 1 from public.notifications n
    where n.user_id = p_user_id and n.type = p_type and n.title = p_title
      and n.related_trip_id is not distinct from p_trip_id
      and n.created_at > now() - p_dedupe
      and (p_type <> 'new_message' or n.read_at is null)
  ) then
    return;
  end if;
  insert into public.notifications (user_id, type, title, body, related_trip_id)
  values (p_user_id, p_type, left(p_title, 200), left(p_body, 500), p_trip_id);
end $$;
revoke all on function public.notify_user(uuid, public.notification_type, text, text, uuid, interval) from public, anon, authenticated;

create or replace function public.notify_join_request_events()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_trip record;
  v_name text;
begin
  select id, title, organizer_id into v_trip from public.trips where id = new.trip_id;
  if not found then return new; end if;
  select split_part(name, ' ', 1) into v_name from public.users where id = new.user_id;

  if tg_op = 'INSERT' and new.status = 'pending' then
    perform public.notify_user(v_trip.organizer_id, 'join_request_received',
      coalesce(v_name, 'Someone') || ' wants to join ' || v_trip.title,
      coalesce(nullif(btrim(new.message), ''), 'Review their profile and accept or decline.'), v_trip.id);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'accepted' and old.status = 'waitlisted' then
      perform public.notify_user(new.user_id, 'waitlist_promoted',
        'A spot opened up — you''re in!', 'You''ve been moved from the waitlist to ' || v_trip.title || '. Say hi in the group chat.', v_trip.id);
    elsif new.status = 'accepted' then
      perform public.notify_user(new.user_id, 'join_request_accepted',
        'You''re in! Request accepted for ' || v_trip.title, 'Open the trip to meet the group and start planning in the chat.', v_trip.id);
    elsif new.status = 'rejected' then
      perform public.notify_user(new.user_id, 'join_request_rejected',
        'Update on ' || v_trip.title, 'The organiser couldn''t take your request this time. There are plenty more trips to explore.', v_trip.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists notify_join_request_events on public.join_requests;
create trigger notify_join_request_events after insert or update of status on public.join_requests
  for each row execute function public.notify_join_request_events();

create or replace function public.notify_trip_cancelled()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    perform public.notify_user(m.user_id, 'trip_cancelled', new.title || ' has been cancelled',
      coalesce('Reason: ' || nullif(btrim(new.cancellation_reason), ''), 'The organiser cancelled this trip.') ,
      new.id)
    from public.trip_members m
    where m.trip_id = new.id and m.status = 'accepted' and m.user_id <> new.organizer_id;
  end if;
  return new;
end $$;
drop trigger if exists notify_trip_cancelled on public.trips;
create trigger notify_trip_cancelled after update of status on public.trips
  for each row execute function public.notify_trip_cancelled();

-- New chat message: at most one unread "new message" notification per
-- conversation per recipient every 30 minutes.
create or replace function public.notify_new_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_room record;
  v_sender text;
  v_title text;
begin
  select r.id, r.is_direct, r.trip_id, t.title as trip_title
    into v_room
  from public.chat_rooms r left join public.trips t on t.id = r.trip_id
  where r.id = new.room_id;
  select split_part(name, ' ', 1) into v_sender from public.users where id = new.sender_id;
  v_title := case when v_room.trip_id is not null and not coalesce(v_room.is_direct, false)
                  then 'New messages in ' || coalesce(v_room.trip_title, 'your trip chat')
                  else 'New message from ' || coalesce(v_sender, 'a traveller') end;
  perform public.notify_user(cp.user_id, 'new_message', v_title, left(new.body, 140),
    case when coalesce(v_room.is_direct, false) then null else v_room.trip_id end, interval '30 minutes')
  from public.chat_participants cp
  where cp.room_id = new.room_id and cp.user_id <> new.sender_id;
  return new;
end $$;
drop trigger if exists notify_new_message on public.messages;
create trigger notify_new_message after insert on public.messages
  for each row execute function public.notify_new_message();

create or replace function public.notify_verification_decided()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status in ('approved','rejected') then
    perform public.notify_user(new.user_id, 'verification_decided',
      case when new.status = 'approved' then 'You''re ID verified ✓' else 'ID verification needs another look' end,
      case when new.status = 'approved' then 'Your profile now shows the ID-verified badge.'
           else 'Open Settings → Verification to see why and resubmit.' end);
  end if;
  return new;
end $$;
drop trigger if exists notify_verification_decided on public.verifications;
create trigger notify_verification_decided after update of status on public.verifications
  for each row execute function public.notify_verification_decided();
