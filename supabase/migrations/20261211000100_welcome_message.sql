-- =====================================================================
-- Welcome message from the official GoTogether account
--
-- Every new member gets a direct message from the account the admin set
-- as "official" (Admin → Settings): a welcome, how to use the site and
-- Messages, and a question about where they want to go. Existing members
-- can be welcomed once with send_welcome_to_existing(). Nobody is
-- welcomed twice (welcome_messages_sent).
--
-- Settings live in site_settings:
--   official_account_id   uuid of the GoTogether account (public.users)
--   welcome_message       text; {first_name} is replaced per member
-- Safe to re-run.
-- =====================================================================

create table if not exists public.welcome_messages_sent (
  user_id  uuid primary key references public.users(id) on delete cascade,
  room_id  uuid references public.chat_rooms(id) on delete set null,
  sent_at  timestamptz not null default now()
);
alter table public.welcome_messages_sent enable row level security;
drop policy if exists wms_staff on public.welcome_messages_sent;
create policy wms_staff on public.welcome_messages_sent for select to authenticated using (public.is_staff());
grant select on public.welcome_messages_sent to authenticated;

create or replace function public.default_welcome_message()
returns text language sql immutable as $$
  select E'Hi {first_name}! 👋 Welcome to GoTogether — so glad you''re here.\n\n'
      || E'Here''s how it works:\n'
      || E'1️⃣ Explore trips, or open "Find Partners" to see groups already forming by place and month.\n'
      || E'2️⃣ Join a group — or plan your own trip in 2 minutes (just pick a place and a month).\n'
      || E'3️⃣ Once you''re in, chat with your group, vote on dates and budget, and confirm you''re going.\n\n'
      || E'💬 About Messages: your trip group chats and direct chats are listed on the left — tap one to open it. You can reply to this message anytime.\n\n'
      || E'So tell me — where do you want to travel next, and roughly when? Reply here and we''ll help you find people heading the same way! 🏔️🏖️'
$$;

-- Find (or create) the 1:1 direct room between two users.
create or replace function public.ensure_direct_room(p_a uuid, p_b uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_room uuid;
begin
  select r.id into v_room
  from public.chat_rooms r
  where r.is_direct
    and exists (select 1 from public.chat_participants p where p.room_id = r.id and p.user_id = p_a)
    and exists (select 1 from public.chat_participants p where p.room_id = r.id and p.user_id = p_b)
    and (select count(*) from public.chat_participants p where p.room_id = r.id) = 2
  limit 1;
  if v_room is null then
    insert into public.chat_rooms (is_direct) values (true) returning id into v_room;
    insert into public.chat_participants (room_id, user_id) values (v_room, p_a), (v_room, p_b);
  end if;
  return v_room;
end $$;
revoke all on function public.ensure_direct_room(uuid, uuid) from public, anon, authenticated;

-- Send the welcome DM to one member (no-op if already sent, if no
-- official account is set, or if the member IS the official account).
create or replace function public.send_welcome_dm(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_official uuid;
  v_text text;
  v_name text;
  v_room uuid;
begin
  select nullif(btrim(value), '')::uuid into v_official from public.site_settings where key = 'official_account_id';
  if v_official is null or v_official = p_user_id then return false; end if;
  if not exists (select 1 from public.users where id = v_official and deleted_at is null) then return false; end if;
  if exists (select 1 from public.welcome_messages_sent where user_id = p_user_id) then return false; end if;
  select split_part(coalesce(nullif(btrim(name), ''), 'there'), ' ', 1) into v_name
  from public.users where id = p_user_id and deleted_at is null;
  if not found then return false; end if;

  select coalesce(nullif(btrim(value), ''), public.default_welcome_message()) into v_text
  from public.site_settings where key = 'welcome_message';
  v_text := replace(coalesce(v_text, public.default_welcome_message()), '{first_name}', v_name);

  v_room := public.ensure_direct_room(v_official, p_user_id);
  insert into public.messages (room_id, sender_id, body) values (v_room, v_official, v_text);
  insert into public.welcome_messages_sent (user_id, room_id) values (p_user_id, v_room)
  on conflict (user_id) do nothing;
  return true;
exception when others then
  -- A welcome message must never break sign-up.
  raise warning 'send_welcome_dm(%) failed: %', p_user_id, sqlerrm;
  return false;
end $$;
revoke all on function public.send_welcome_dm(uuid) from public, anon, authenticated;

-- New members: welcome right after their profile row is created.
create or replace function public.welcome_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.send_welcome_dm(new.id);
  return new;
end $$;
drop trigger if exists welcome_new_user on public.users;
create trigger welcome_new_user after insert on public.users
  for each row execute function public.welcome_new_user();

-- Existing members: admin-only, one click from Admin → Settings.
create or replace function public.send_welcome_to_existing()
returns int language plpgsql security definer set search_path = public as $$
declare
  v_count int := 0;
  r record;
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Only admins can do this.' using errcode = '42501';
  end if;
  for r in
    select u.id from public.users u
    where u.deleted_at is null
      and not exists (select 1 from public.welcome_messages_sent w where w.user_id = u.id)
    order by u.created_at
  loop
    if public.send_welcome_dm(r.id) then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end $$;
grant execute on function public.send_welcome_to_existing() to authenticated;

-- Admin saves the official account + message.
create or replace function public.admin_set_welcome_settings(p_account_id uuid, p_message text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.users where id = auth.uid() and role = 'admin') then
    raise exception 'Only admins can change this.' using errcode = '42501';
  end if;
  if p_account_id is not null and not exists (select 1 from public.users where id = p_account_id and deleted_at is null) then
    raise exception 'That account doesn''t exist.' using errcode = 'P0001';
  end if;
  if p_message is not null and char_length(p_message) > 2000 then
    raise exception 'Keep the message under 2000 characters.' using errcode = 'P0001';
  end if;
  insert into public.site_settings (key, value, updated_by, updated_at)
  values ('official_account_id', p_account_id::text, auth.uid(), now()),
         ('welcome_message', nullif(btrim(coalesce(p_message, '')), ''), auth.uid(), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, new_value)
  values (auth.uid(), 'welcome_settings_updated', 'site_setting', p_account_id,
          jsonb_build_object('official_account_id', p_account_id));
end $$;
grant execute on function public.admin_set_welcome_settings(uuid, text) to authenticated;

-- Admin reads current settings + how many members were welcomed.
create or replace function public.admin_welcome_status()
returns table (official_account_id uuid, official_name text, welcome_message text, default_message text, welcomed int, members int)
language sql stable security definer set search_path = public as $$
  select
    (select nullif(btrim(value), '')::uuid from public.site_settings where key = 'official_account_id'),
    (select u.name from public.users u where u.id = (select nullif(btrim(value), '')::uuid from public.site_settings where key = 'official_account_id')),
    (select value from public.site_settings where key = 'welcome_message'),
    public.default_welcome_message(),
    (select count(*)::int from public.welcome_messages_sent),
    (select count(*)::int from public.users where deleted_at is null)
  where public.is_staff()
$$;
grant execute on function public.admin_welcome_status() to authenticated;

-- The official account may message many members at once (backfill), so
-- exempt it from the per-sender chat rate limit; everything else in the
-- message guard (blocked users) still applies to everyone.
create or replace function public.messages_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_is_direct boolean;
  v_official uuid;
begin
  select is_direct into v_is_direct from public.chat_rooms where id = new.room_id;
  if coalesce(v_is_direct, false) and exists (
    select 1 from public.chat_participants cp
    where cp.room_id = new.room_id and cp.user_id <> new.sender_id
      and public.is_blocked_between(cp.user_id, new.sender_id)
  ) then
    raise exception 'You can''t message this traveller.' using errcode = 'P0001';
  end if;

  select nullif(btrim(value), '')::uuid into v_official from public.site_settings where key = 'official_account_id';
  if new.sender_id is distinct from v_official and (select count(*) from public.messages
      where sender_id = new.sender_id and created_at > now() - interval '1 hour') >= 150 then
    raise exception 'You''re sending messages too quickly. Please wait a bit.' using errcode = 'P0001';
  end if;
  return new;
end $$;
