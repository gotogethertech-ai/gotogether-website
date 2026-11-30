-- =====================================================================
-- Trip photos & video (work list 2.14)
--
--   trip_media     up to 12 photos + 1 video per trip, uploaded by the
--                  organiser (or staff), shown as the trip page gallery
--   trip-media     public storage bucket. Paths:
--                    {user_id}/{trip_id}/{file}      organiser uploads
--                    destinations/{slug}/{file}      staff uploads (covers)
-- =====================================================================

create table if not exists public.trip_media (
  id            uuid primary key default gen_random_uuid(),
  trip_id       uuid not null references public.trips(id) on delete cascade,
  uploaded_by   uuid not null references public.users(id) on delete cascade,
  media_type    text not null default 'image' check (media_type in ('image','video')),
  url           text not null check (url ~ '^https://'),
  storage_path  text,
  caption       text check (caption is null or char_length(caption) <= 140),
  display_order smallint not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists trip_media_trip_idx on public.trip_media (trip_id, display_order);

alter table public.trip_media enable row level security;

create or replace function public.can_manage_trip_media(p_trip_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() or exists (
    select 1 from public.trips t where t.id = p_trip_id and t.organizer_id = auth.uid()
  )
$$;
grant execute on function public.can_manage_trip_media(uuid) to authenticated;

drop policy if exists trip_media_select on public.trip_media;
create policy trip_media_select on public.trip_media for select
  using (
    exists (select 1 from public.trips t where t.id = trip_id and t.status in ('live','in_progress','completed'))
    or public.can_manage_trip_media(trip_id)
  );
drop policy if exists trip_media_insert on public.trip_media;
create policy trip_media_insert on public.trip_media for insert to authenticated
  with check (uploaded_by = auth.uid() and public.can_manage_trip_media(trip_id));
drop policy if exists trip_media_update on public.trip_media;
create policy trip_media_update on public.trip_media for update to authenticated
  using (public.can_manage_trip_media(trip_id)) with check (public.can_manage_trip_media(trip_id));
drop policy if exists trip_media_delete on public.trip_media;
create policy trip_media_delete on public.trip_media for delete to authenticated
  using (public.can_manage_trip_media(trip_id));

grant select on public.trip_media to anon, authenticated;
grant insert, update, delete on public.trip_media to authenticated;

create or replace function public.trip_media_limits()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.media_type = 'image' and (select count(*) from public.trip_media
      where trip_id = new.trip_id and media_type = 'image') >= 12 then
    raise exception 'A trip can have up to 12 photos.' using errcode = 'P0001';
  end if;
  if new.media_type = 'video' and exists (select 1 from public.trip_media
      where trip_id = new.trip_id and media_type = 'video') then
    raise exception 'A trip can have one video. Remove the current one first.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists trip_media_limits on public.trip_media;
create trigger trip_media_limits before insert on public.trip_media
  for each row execute function public.trip_media_limits();

-- ---------- storage bucket ------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'trip-media', 'trip-media', true, 31457280, -- 30 MB (videos); images are compressed client-side
  array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "trip-media read" on storage.objects;
create policy "trip-media read" on storage.objects for select
  using (bucket_id = 'trip-media');

drop policy if exists "trip-media upload own folder" on storage.objects;
create policy "trip-media upload own folder" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'trip-media'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or ((storage.foldername(name))[1] = 'destinations' and public.is_staff())
    )
  );

drop policy if exists "trip-media delete own" on storage.objects;
create policy "trip-media delete own" on storage.objects for delete to authenticated
  using (
    bucket_id = 'trip-media'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff())
  );
