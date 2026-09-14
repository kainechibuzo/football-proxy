-- Findr: user profiles + per-account premium trial
--
-- Run with: supabase db push   (or paste into the SQL editor of your project)
--
-- Design notes
-- * profiles is keyed by auth.users.id so a Google identity and a phone identity that
--   belong to the same Supabase user share one row (and therefore one trial).
-- * trial_started_at is written exactly once by the start_trial() RPC below. Row Level
--   Security lets clients READ their own row but never UPDATE trial_started_at directly,
--   so reinstalling / switching devices cannot reset it.

create table if not exists public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  first_name        text,
  referral_source   text check (referral_source in ('app-store', 'friend', 'social', 'other')),
  onboarded_at      timestamptz,
  trial_started_at  timestamptz,
  trial_ends_at     timestamptz generated always as (trial_started_at + interval '5 days') stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Create the profile row automatically for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Keep updated_at fresh.
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute procedure public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- RLS: users see and edit only their own profile, but the trial column is
-- protected: the UPDATE policy's WITH CHECK refuses any row whose
-- trial_started_at differs from the stored value.
-- ---------------------------------------------------------------------------
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles: update own (not trial)" on public.profiles;
create policy "profiles: update own (not trial)"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and trial_started_at is not distinct from (
      select p.trial_started_at from public.profiles p where p.id = auth.uid()
    )
  );

-- INSERT is allowed only for the user's own row and never with a trial pre-filled, so the
-- client can upsert its onboarding answers even for accounts created before this migration.
-- No DELETE policy: rows are deleted with the auth user.
drop policy if exists "profiles: insert own (no trial)" on public.profiles;
create policy "profiles: insert own (no trial)"
  on public.profiles for insert
  with check (auth.uid() = id and trial_started_at is null);

-- ---------------------------------------------------------------------------
-- start_trial(): idempotent, one trial per account, ever.
-- Returns the (possibly pre-existing) trial window so the client can render it.
-- ---------------------------------------------------------------------------
create or replace function public.start_trial()
returns table (trial_started_at timestamptz, trial_ends_at timestamptz, started_now boolean)
language plpgsql
security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  existing timestamptz;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  -- Make sure the row exists even if the trigger somehow did not fire.
  insert into public.profiles (id) values (uid) on conflict (id) do nothing;

  select p.trial_started_at into existing
    from public.profiles p where p.id = uid for update;

  if existing is null then
    update public.profiles set trial_started_at = now() where id = uid;
    return query
      select p.trial_started_at, p.trial_ends_at, true from public.profiles p where p.id = uid;
  else
    return query
      select p.trial_started_at, p.trial_ends_at, false from public.profiles p where p.id = uid;
  end if;
end;
$$;

revoke all on function public.start_trial() from public;
grant execute on function public.start_trial() to authenticated;

-- ---------------------------------------------------------------------------
-- Optional: a view the client can use for a cheap "entitlement" read.
-- ---------------------------------------------------------------------------
create or replace view public.my_entitlement
with (security_invoker = true) as
  select
    p.id,
    p.trial_started_at,
    p.trial_ends_at,
    (p.trial_started_at is not null and p.trial_ends_at > now()) as trial_active,
    (p.trial_started_at is not null) as trial_used
  from public.profiles p
  where p.id = auth.uid();

grant select on public.my_entitlement to authenticated;
