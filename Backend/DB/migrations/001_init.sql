-- =====================================================================
-- Cleaning Plan Manager - initial schema (Supabase / PostgreSQL)
-- Run once (SQL Editor, `npm run migrate`, or `supabase db push`).
-- =====================================================================

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------- enums ----------------------------------------------------
do $$ begin create type public.user_role as enum ('admin', 'staff');
exception when duplicate_object then null; end $$;
do $$ begin create type public.user_status as enum ('online', 'offline');
exception when duplicate_object then null; end $$;
do $$ begin create type public.schedule_frequency as enum ('daily', 'weekdays', 'weekly');
exception when duplicate_object then null; end $$;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- profiles (extends auth.users) ----------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  email       text not null,
  role        public.user_role not null default 'staff',
  status      public.user_status not null default 'offline',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index if not exists profiles_email_key on public.profiles (lower(email));
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create the profile for every new auth user. The role comes ONLY from
-- app_metadata (writable by the service role, never by a signing-up user),
-- and is mirrored back into app_metadata so it is present as a JWT claim.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_role public.user_role := 'staff';
begin
  if new.raw_app_meta_data ->> 'role' = 'admin' then
    v_role := 'admin';
  end if;

  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(coalesce(new.email, 'user'), '@', 1)), 100),
    coalesce(new.email, ''),
    v_role
  );

  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', v_role::text)
   where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_email_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ---------- rooms ----------------------------------------------------
create table if not exists public.rooms (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 100),
  floor       integer not null check (floor between -5 and 200),
  qr_token    text not null unique,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint rooms_name_floor_key unique (name, floor)
);
drop trigger if exists rooms_updated_at on public.rooms;
create trigger rooms_updated_at before update on public.rooms
  for each row execute function public.set_updated_at();

-- ---------- cleaning_schedules ---------------------------------------
create table if not exists public.cleaning_schedules (
  id            uuid primary key default gen_random_uuid(),
  room_id       uuid not null references public.rooms (id) on delete cascade,
  assigned_to   uuid not null references public.profiles (id) on delete restrict,
  frequency     public.schedule_frequency not null default 'daily',
  days_of_week  smallint[],                 -- 0 = Sunday ... 6 = Saturday (weekly only)
  window_start  time not null,
  window_end    time not null,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint schedules_window_order check (window_end > window_start),
  constraint schedules_days_valid check (
    days_of_week is null or days_of_week <@ array[0,1,2,3,4,5,6]::smallint[]
  ),
  constraint schedules_weekly_days check (
    (frequency = 'weekly' and days_of_week is not null and cardinality(days_of_week) between 1 and 7)
    or (frequency <> 'weekly' and days_of_week is null)
  )
);
create index if not exists schedules_room_idx on public.cleaning_schedules (room_id);
create index if not exists schedules_assignee_idx on public.cleaning_schedules (assigned_to) where is_active;
drop trigger if exists schedules_updated_at on public.cleaning_schedules;
create trigger schedules_updated_at before update on public.cleaning_schedules
  for each row execute function public.set_updated_at();

-- ---------- scans (id = client scan_id => idempotency key) -----------
create table if not exists public.scans (
  id          uuid primary key,
  room_id     uuid not null references public.rooms (id) on delete restrict,
  user_id     uuid not null references public.profiles (id) on delete restrict,
  scanned_at  timestamptz not null,
  synced_at   timestamptz not null default now(),
  checklist   jsonb,
  photo_url   text                          -- storage object path (private bucket)
);
create index if not exists scans_room_time_idx on public.scans (room_id, scanned_at desc);
create index if not exists scans_user_time_idx on public.scans (user_id, scanned_at desc);
create index if not exists scans_time_idx on public.scans (scanned_at desc);

-- Scans are proof: immutable, except attaching a photo exactly once.
create or replace function public.scans_guard() returns trigger
language plpgsql as $$
begin
  if tg_op in ('DELETE', 'TRUNCATE') then
    raise exception 'scans are immutable' using errcode = '42501';
  end if;
  if new.id <> old.id or new.room_id <> old.room_id or new.user_id <> old.user_id
     or new.scanned_at <> old.scanned_at or new.synced_at <> old.synced_at
     or new.checklist is distinct from old.checklist then
    raise exception 'scans are immutable (only photo_url can be attached)' using errcode = '42501';
  end if;
  if old.photo_url is not null and new.photo_url is distinct from old.photo_url then
    raise exception 'scan photo is already attached' using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists scans_no_change on public.scans;
create trigger scans_no_change before update or delete on public.scans
  for each row execute function public.scans_guard();
drop trigger if exists scans_no_truncate on public.scans;
create trigger scans_no_truncate before truncate on public.scans
  for each statement execute function public.scans_guard();

-- ---------- audit_log (append-only hash chain) -----------------------
create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  scan_id     uuid references public.scans (id) on delete restrict,
  actor_id    uuid references public.profiles (id) on delete restrict,
  action      text not null,
  created_at  timestamptz not null,
  prev_hash   text not null,
  hash        text not null unique
);
create index if not exists audit_scan_idx on public.audit_log (scan_id);
create index if not exists audit_actor_idx on public.audit_log (actor_id);

create or replace function public.audit_forbid_mutation() returns trigger
language plpgsql as $$
begin
  raise exception 'audit_log is append-only' using errcode = '42501';
end $$;
drop trigger if exists audit_no_change on public.audit_log;
create trigger audit_no_change before update or delete on public.audit_log
  for each row execute function public.audit_forbid_mutation();
drop trigger if exists audit_no_truncate on public.audit_log;
create trigger audit_no_truncate before truncate on public.audit_log
  for each statement execute function public.audit_forbid_mutation();

-- hash = sha256(prev_hash | scan_id | actor_id | action | created_at(UTC ISO, microseconds))
create or replace function public.audit_hash(
  p_prev text, p_scan uuid, p_actor uuid, p_action text, p_ts timestamptz
) returns text language sql immutable set search_path = public, extensions as $$
  select encode(
    digest(
      convert_to(
        p_prev || '|' || coalesce(p_scan::text, '') || '|' || coalesce(p_actor::text, '') || '|' || p_action || '|' ||
        to_char(p_ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
        'UTF8'),
      'sha256'),
    'hex')
$$;

create or replace function public.append_audit(p_scan uuid, p_actor uuid, p_action text)
returns public.audit_log
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_prev text;
  v_ts   timestamptz := clock_timestamp();
  v_row  public.audit_log;
begin
  -- serialise writers so the chain has a single, gap-free order
  perform pg_advisory_xact_lock(hashtextextended('cleaning_plan_audit_chain', 0));
  select hash into v_prev from public.audit_log order by id desc limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));

  insert into public.audit_log (scan_id, actor_id, action, created_at, prev_hash, hash)
  values (p_scan, p_actor, p_action, v_ts, v_prev, public.audit_hash(v_prev, p_scan, p_actor, p_action, v_ts))
  returning * into v_row;
  return v_row;
end $$;

create or replace function public.verify_audit_chain()
returns table (valid boolean, checked bigint, broken_at_id bigint, reason text, head_hash text)
language plpgsql security definer stable set search_path = public, extensions as $$
declare
  r          record;
  v_prev     text := repeat('0', 64);
  v_count    bigint := 0;
begin
  for r in select * from public.audit_log order by id loop
    if r.prev_hash <> v_prev then
      return query select false, v_count, r.id, 'prev_hash does not match the previous entry (entry removed or reordered)'::text, v_prev;
      return;
    end if;
    if r.hash <> public.audit_hash(r.prev_hash, r.scan_id, r.actor_id, r.action, r.created_at) then
      return query select false, v_count, r.id, 'hash mismatch (entry was altered)'::text, v_prev;
      return;
    end if;
    v_prev := r.hash;
    v_count := v_count + 1;
  end loop;
  return query select true, v_count, null::bigint, null::text, v_prev;
end $$;

-- ---------- transactional write helpers (called by the API) ----------
-- Idempotent on the client scan_id: the scan row and its audit entry are
-- written in ONE transaction; replays return the existing row.
create or replace function public.create_scan(
  p_scan_id uuid, p_room_id uuid, p_user_id uuid, p_scanned_at timestamptz, p_checklist jsonb
) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_row public.scans;
begin
  insert into public.scans (id, room_id, user_id, scanned_at, synced_at, checklist)
  values (p_scan_id, p_room_id, p_user_id, p_scanned_at, now(), p_checklist)
  on conflict (id) do nothing
  returning * into v_row;

  if found then
    perform public.append_audit(v_row.id, p_user_id, 'scan.created');
    return jsonb_build_object('created', true, 'scan', to_jsonb(v_row));
  end if;

  select * into v_row from public.scans where id = p_scan_id;
  return jsonb_build_object('created', false, 'scan', to_jsonb(v_row));
end $$;

create or replace function public.attach_scan_photo(p_scan_id uuid, p_actor uuid, p_path text)
returns public.scans
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_row public.scans;
begin
  update public.scans set photo_url = p_path
   where id = p_scan_id and photo_url is null
  returning * into v_row;

  if found then
    perform public.append_audit(p_scan_id, p_actor, 'scan.photo_attached');
    return v_row;
  end if;

  select * into v_row from public.scans where id = p_scan_id;
  return v_row;
end $$;

create or replace function public.get_proof_rows(
  p_room_id uuid, p_from timestamptz, p_to timestamptz, p_limit integer default 5001
) returns table (
  scan_id uuid, room_id uuid, room_name text, room_floor integer,
  staff_id uuid, staff_name text, scanned_at timestamptz, synced_at timestamptz,
  checklist jsonb, has_photo boolean, audit_hash text
)
language sql stable security definer set search_path = public as $$
  select s.id, r.id, r.name, r.floor, p.id, p.name, s.scanned_at, s.synced_at,
         s.checklist, s.photo_url is not null, a.hash
    from public.scans s
    join public.rooms r on r.id = s.room_id
    join public.profiles p on p.id = s.user_id
    left join lateral (
      select al.hash from public.audit_log al
       where al.scan_id = s.id and al.action = 'scan.created'
       order by al.id limit 1
    ) a on true
   where (p_room_id is null or s.room_id = p_room_id)
     and s.scanned_at >= p_from and s.scanned_at < p_to
   order by s.scanned_at, s.id
   limit p_limit
$$;

-- ---------- password reset throttling --------------------------------
create table if not exists public.password_reset_requests (
  id            bigint generated always as identity primary key,
  email         text not null,
  requested_at  timestamptz not null default now()
);
create index if not exists password_reset_email_time_idx
  on public.password_reset_requests (email, requested_at desc);

-- ---------- Row Level Security ---------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
$$;

alter table public.profiles                enable row level security;
alter table public.rooms                   enable row level security;
alter table public.cleaning_schedules      enable row level security;
alter table public.scans                   enable row level security;
alter table public.audit_log               enable row level security;
alter table public.password_reset_requests enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_admin());

-- rooms expose qr_token => admin only (staff receive rooms through the API without the token)
drop policy if exists rooms_admin_all on public.rooms;
create policy rooms_admin_all on public.rooms for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists schedules_select on public.cleaning_schedules;
create policy schedules_select on public.cleaning_schedules for select to authenticated
  using (assigned_to = (select auth.uid()) or public.is_admin());
drop policy if exists schedules_admin_write on public.cleaning_schedules;
create policy schedules_admin_write on public.cleaning_schedules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- scans are only ever INSERTed through public.create_scan (keeps the audit chain intact)
drop policy if exists scans_select on public.scans;
create policy scans_select on public.scans for select to authenticated
  using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists audit_select_admin on public.audit_log;
create policy audit_select_admin on public.audit_log for select to authenticated
  using (public.is_admin());

-- privileges: audit_log can only be appended through append_audit()
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated, service_role;
revoke update, delete, truncate on public.scans from anon, authenticated;
revoke insert on public.scans from anon, authenticated;
revoke all on public.password_reset_requests from anon, authenticated;

revoke all on function public.append_audit(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.verify_audit_chain() from public, anon, authenticated;
revoke all on function public.create_scan(uuid, uuid, uuid, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.attach_scan_photo(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.get_proof_rows(uuid, timestamptz, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.append_audit(uuid, uuid, text) to service_role;
grant execute on function public.verify_audit_chain() to service_role;
grant execute on function public.create_scan(uuid, uuid, uuid, timestamptz, jsonb) to service_role;
grant execute on function public.attach_scan_photo(uuid, uuid, text) to service_role;
grant execute on function public.get_proof_rows(uuid, timestamptz, timestamptz, integer) to service_role;

-- ---------- Realtime: live scan feed for the admin dashboard ---------
do $$ begin
  alter publication supabase_realtime add table public.scans;
exception when others then null;
end $$;
