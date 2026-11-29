-- =====================================================================
-- Find Travel Partners (work list section 3)
--
--   travel_plans           "I want to go to X around these dates"
--   travel_plan_interests  "I'm interested" on someone's plan
--   user_blocks            block a user (hides plans, stops direct messages)
--   browse_travel_plans()  public search with age/gender filters (exposes
--                          only age in years + gender, never date of birth)
--   my_plan_matches()      other open plans that overlap mine
--   notifications          plan_interest / plan_match
--   rate limits            plan posts, interests, chat messages
--
-- Safe to re-run: every object is created IF NOT EXISTS / OR REPLACE.
-- =====================================================================

-- ---------- notification types --------------------------------------
alter type public.notification_type add value if not exists 'plan_interest';
alter type public.notification_type add value if not exists 'plan_match';

-- ---------- travel_plans --------------------------------------------
create table if not exists public.travel_plans (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.users(id) on delete cascade,
  destination_id   uuid references public.destinations(id) on delete set null,
  destination_name text not null check (char_length(btrim(destination_name)) between 2 and 80),
  start_date       date not null,
  end_date         date not null,
  flexible_days    smallint not null default 0 check (flexible_days between 0 and 14),
  budget_min       integer check (budget_min is null or budget_min between 0 and 1000000),
  budget_max       integer check (budget_max is null or budget_max between 0 and 1000000),
  travel_styles    text[] not null default '{}'
                   check (travel_styles <@ array['backpacker','comfort','adventure','chill','party','spiritual','photography','foodie','road_trip','trekking']::text[]),
  group_size_wanted smallint check (group_size_wanted is null or group_size_wanted between 1 and 20),
  women_only       boolean not null default false,
  note             text check (note is null or char_length(note) <= 500),
  status           text not null default 'open' check (status in ('open','closed','hidden')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint travel_plans_dates_ok check (end_date >= start_date and end_date - start_date <= 60),
  constraint travel_plans_budget_ok check (budget_min is null or budget_max is null or budget_max >= budget_min)
);

create index if not exists travel_plans_open_dates_idx on public.travel_plans (start_date, end_date) where status = 'open';
create index if not exists travel_plans_user_idx on public.travel_plans (user_id);
create index if not exists travel_plans_destination_idx on public.travel_plans (destination_id);
create index if not exists travel_plans_destination_name_idx on public.travel_plans (lower(destination_name));

alter table public.travel_plans enable row level security;

drop policy if exists travel_plans_select on public.travel_plans;
create policy travel_plans_select on public.travel_plans for select
  using (status = 'open' or user_id = auth.uid() or public.is_staff());

drop policy if exists travel_plans_insert on public.travel_plans;
create policy travel_plans_insert on public.travel_plans for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.users u
      where u.id = auth.uid() and u.account_status = 'active' and u.deleted_at is null
    )
  );

drop policy if exists travel_plans_update on public.travel_plans;
create policy travel_plans_update on public.travel_plans for update to authenticated
  using (user_id = auth.uid() or public.is_staff())
  with check (user_id = auth.uid() or public.is_staff());

drop policy if exists travel_plans_delete on public.travel_plans;
create policy travel_plans_delete on public.travel_plans for delete to authenticated
  using (user_id = auth.uid() or public.is_staff());

grant select on public.travel_plans to anon, authenticated;
grant insert, update, delete on public.travel_plans to authenticated;

-- Guard rails on insert/update: dates not in the past, women-only plans
-- only from women, at most 5 open plans per person, 10 new plans / day.
create or replace function public.travel_plans_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_gender text;
begin
  if tg_op = 'INSERT' then
    if new.end_date < current_date then
      raise exception 'Your plan''s dates are in the past.' using errcode = 'check_violation';
    end if;
    if (select count(*) from public.travel_plans
        where user_id = new.user_id and created_at > now() - interval '1 day') >= 10 then
      raise exception 'You''ve posted a lot of plans today. Please try again tomorrow.' using errcode = 'P0001';
    end if;
  end if;

  if new.status = 'open' and (tg_op = 'INSERT' or old.status <> 'open') then
    if (select count(*) from public.travel_plans
        where user_id = new.user_id and status = 'open' and end_date >= current_date
          and id <> new.id) >= 5 then
      raise exception 'You can have up to 5 open plans. Close one first.' using errcode = 'P0001';
    end if;
  end if;

  if new.women_only then
    select gender into v_gender from public.users where id = new.user_id;
    if coalesce(v_gender, '') <> 'female' then
      raise exception 'Only women can post women-only plans.' using errcode = 'check_violation';
    end if;
  end if;

  new.destination_name := btrim(new.destination_name);
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists travel_plans_guard on public.travel_plans;
create trigger travel_plans_guard before insert or update on public.travel_plans
  for each row execute function public.travel_plans_guard();

-- ---------- user_blocks ---------------------------------------------
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.users(id) on delete cascade,
  blocked_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
alter table public.user_blocks enable row level security;

drop policy if exists user_blocks_select on public.user_blocks;
create policy user_blocks_select on public.user_blocks for select to authenticated
  using (blocker_id = auth.uid() or public.is_staff());
drop policy if exists user_blocks_insert on public.user_blocks;
create policy user_blocks_insert on public.user_blocks for insert to authenticated
  with check (blocker_id = auth.uid());
drop policy if exists user_blocks_delete on public.user_blocks;
create policy user_blocks_delete on public.user_blocks for delete to authenticated
  using (blocker_id = auth.uid());
grant select, insert, delete on public.user_blocks to authenticated;

-- True when either user has blocked the other.
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
  )
$$;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- ---------- travel_plan_interests -----------------------------------
create table if not exists public.travel_plan_interests (
  plan_id    uuid not null references public.travel_plans(id) on delete cascade,
  user_id    uuid not null references public.users(id) on delete cascade,
  message    text check (message is null or char_length(message) <= 300),
  created_at timestamptz not null default now(),
  primary key (plan_id, user_id)
);
create index if not exists travel_plan_interests_user_idx on public.travel_plan_interests (user_id);
alter table public.travel_plan_interests enable row level security;

drop policy if exists tpi_select on public.travel_plan_interests;
create policy tpi_select on public.travel_plan_interests for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.travel_plans p where p.id = plan_id and p.user_id = auth.uid())
    or public.is_staff()
  );
drop policy if exists tpi_insert on public.travel_plan_interests;
create policy tpi_insert on public.travel_plan_interests for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists tpi_delete on public.travel_plan_interests;
create policy tpi_delete on public.travel_plan_interests for delete to authenticated
  using (user_id = auth.uid());
grant select, insert, delete on public.travel_plan_interests to authenticated;

create or replace function public.travel_plan_interests_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_plan public.travel_plans%rowtype;
  v_gender text;
  v_name text;
begin
  select * into v_plan from public.travel_plans where id = new.plan_id;
  if not found or v_plan.status <> 'open' then
    raise exception 'This plan is no longer open.' using errcode = 'P0001';
  end if;
  if v_plan.user_id = new.user_id then
    raise exception 'That''s your own plan.' using errcode = 'check_violation';
  end if;
  if public.is_blocked_between(v_plan.user_id, new.user_id) then
    raise exception 'You can''t interact with this traveller.' using errcode = 'P0001';
  end if;
  select gender, name into v_gender, v_name from public.users where id = new.user_id;
  if v_plan.women_only and coalesce(v_gender, '') <> 'female' then
    raise exception 'This plan is open to women only.' using errcode = 'check_violation';
  end if;
  if (select count(*) from public.travel_plan_interests
      where user_id = new.user_id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Slow down a little — try again in a while.' using errcode = 'P0001';
  end if;

  insert into public.notifications (user_id, type, title, body)
  values (
    v_plan.user_id, 'plan_interest',
    coalesce(split_part(v_name, ' ', 1), 'Someone') || ' is interested in your ' || v_plan.destination_name || ' plan',
    coalesce(nullif(btrim(new.message), ''), 'Open Travel Partners to view their profile and say hi.')
  );
  return new;
end $$;

drop trigger if exists travel_plan_interests_guard on public.travel_plan_interests;
create trigger travel_plan_interests_guard before insert on public.travel_plan_interests
  for each row execute function public.travel_plan_interests_guard();

-- ---------- match notifications -------------------------------------
-- When a plan is posted, tell owners of other open plans to the same
-- place with overlapping dates (±flexibility). Capped at 25 per post.
create or replace function public.travel_plans_notify_matches()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  if new.status <> 'open' then return new; end if;
  select name into v_name from public.users where id = new.user_id;

  insert into public.notifications (user_id, type, title, body)
  select distinct on (p.user_id)
    p.user_id, 'plan_match',
    'New travel partner match for ' || p.destination_name,
    coalesce(split_part(v_name, ' ', 1), 'A traveller') || ' is also going around '
      || to_char(new.start_date, 'DD Mon') || ' – ' || to_char(new.end_date, 'DD Mon') || '.'
  from public.travel_plans p
  join public.users u on u.id = p.user_id
  where p.id <> new.id
    and p.user_id <> new.user_id
    and p.status = 'open'
    and p.end_date >= current_date
    and u.deleted_at is null
    and (
      (new.destination_id is not null and p.destination_id = new.destination_id)
      or lower(p.destination_name) = lower(new.destination_name)
    )
    and p.start_date - (p.flexible_days + new.flexible_days) <= new.end_date
    and p.end_date + (p.flexible_days + new.flexible_days) >= new.start_date
    and not public.is_blocked_between(p.user_id, new.user_id)
    and (not new.women_only or u.gender = 'female')
    and (not p.women_only or (select gender from public.users where id = new.user_id) = 'female')
  order by p.user_id, p.created_at desc
  limit 25;
  return new;
end $$;

drop trigger if exists travel_plans_notify_matches on public.travel_plans;
create trigger travel_plans_notify_matches after insert on public.travel_plans
  for each row execute function public.travel_plans_notify_matches();

-- ---------- browse_travel_plans() -----------------------------------
-- Public search. Returns only what a plan card needs: first name, avatar,
-- verification badge, age in years, gender, trust score (null when the
-- person has no reviewed trips yet), and the plan fields.
create or replace function public.browse_travel_plans(
  p_destination text default null,
  p_from date default null,
  p_to date default null,
  p_styles text[] default null,
  p_min_age int default null,
  p_max_age int default null,
  p_gender text default null,
  p_verified_only boolean default false,
  p_women_only boolean default false,
  p_limit int default 24,
  p_offset int default 0
)
returns table (
  id uuid,
  user_id uuid,
  first_name text,
  avatar_url text,
  verification_status public.verification_status,
  age int,
  gender text,
  trust_score numeric,
  destination_id uuid,
  destination_name text,
  start_date date,
  end_date date,
  flexible_days smallint,
  budget_min int,
  budget_max int,
  travel_styles text[],
  group_size_wanted smallint,
  women_only boolean,
  note text,
  interest_count int,
  viewer_interested boolean,
  created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select
    p.id, p.user_id,
    split_part(u.name, ' ', 1) as first_name,
    u.avatar_url,
    u.verification_status,
    case when u.date_of_birth is null then null
         else date_part('year', age(u.date_of_birth))::int end as age,
    u.gender,
    case when exists (
      select 1 from public.reviews r where r.reviewee_id = u.id and r.visibility = 'published'
    ) then ts.score else null end as trust_score,
    p.destination_id, p.destination_name, p.start_date, p.end_date, p.flexible_days,
    p.budget_min, p.budget_max, p.travel_styles, p.group_size_wanted, p.women_only, p.note,
    (select count(*)::int from public.travel_plan_interests i where i.plan_id = p.id) as interest_count,
    exists (select 1 from public.travel_plan_interests i where i.plan_id = p.id and i.user_id = auth.uid()) as viewer_interested,
    p.created_at
  from public.travel_plans p
  join public.users u on u.id = p.user_id
  left join public.trust_scores ts on ts.user_id = u.id
  where p.status = 'open'
    and p.end_date >= current_date
    and u.deleted_at is null
    and u.account_status <> 'suspended'
    and (auth.uid() is null or not public.is_blocked_between(auth.uid(), p.user_id))
    and (p_destination is null or btrim(p_destination) = ''
         or lower(p.destination_name) like '%' || lower(btrim(p_destination)) || '%')
    and (p_from is null or p.end_date + p.flexible_days >= p_from)
    and (p_to is null or p.start_date - p.flexible_days <= p_to)
    and (p_styles is null or cardinality(p_styles) = 0 or p.travel_styles && p_styles)
    and (p_min_age is null or date_part('year', age(u.date_of_birth)) >= p_min_age)
    and (p_max_age is null or date_part('year', age(u.date_of_birth)) <= p_max_age)
    and (p_gender is null or p_gender = '' or u.gender = p_gender)
    and (not p_verified_only or u.verification_status = 'id_verified')
    and (not p_women_only or p.women_only)
  order by p.start_date asc, p.created_at desc
  limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0)
$$;
grant execute on function public.browse_travel_plans(text, date, date, text[], int, int, text, boolean, boolean, int, int) to anon, authenticated;

-- Other open plans overlapping one of MY open plans (same place, dates ±flex).
create or replace function public.my_plan_matches()
returns table (my_plan_id uuid, plan_id uuid)
language sql stable security definer set search_path = public as $$
  select mine.id, other.id
  from public.travel_plans mine
  join public.travel_plans other
    on other.id <> mine.id
   and other.user_id <> mine.user_id
   and other.status = 'open'
   and other.end_date >= current_date
   and ((mine.destination_id is not null and other.destination_id = mine.destination_id)
        or lower(other.destination_name) = lower(mine.destination_name))
   and other.start_date - (other.flexible_days + mine.flexible_days) <= mine.end_date
   and other.end_date + (other.flexible_days + mine.flexible_days) >= mine.start_date
  join public.users u on u.id = other.user_id and u.deleted_at is null
  where mine.user_id = auth.uid()
    and mine.status = 'open'
    and not public.is_blocked_between(mine.user_id, other.user_id)
    and (not other.women_only or (select gender from public.users where id = mine.user_id) = 'female')
$$;
grant execute on function public.my_plan_matches() to authenticated;

-- ---------- chat: blocks + message rate limit -----------------------
create or replace function public.messages_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_is_direct boolean;
begin
  select is_direct into v_is_direct from public.chat_rooms where id = new.room_id;
  if coalesce(v_is_direct, false) and exists (
    select 1 from public.chat_participants cp
    where cp.room_id = new.room_id and cp.user_id <> new.sender_id
      and public.is_blocked_between(cp.user_id, new.sender_id)
  ) then
    raise exception 'You can''t message this traveller.' using errcode = 'P0001';
  end if;

  if (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 hour') >= 150 then
    raise exception 'You''re sending messages too quickly. Please wait a bit.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists messages_guard on public.messages;
create trigger messages_guard before insert on public.messages
  for each row execute function public.messages_guard();
