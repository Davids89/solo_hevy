-- Solo Hevy: Supabase schema. Paste the whole file in Dashboard > SQL Editor > Run.
-- Safe to run again: every statement is idempotent.
--
-- MANUAL DASHBOARD STEPS (SQL cannot do these; details in supabase/README.md)
--   [ ] Project created (EU region recommended), Free plan.
--   [ ] Authentication > Emails > Templates > "Magic Link": body contains {{ .Token }} (6-digit code).
--   [ ] Authentication > Sign In / Providers > Email enabled, OTP length 6.
--   [ ] Authentication > Users > Add user (your email, Auto Confirm), THEN turn off "Allow new users to sign up".
--   [ ] Copy Project URL + publishable key into the GitHub variables VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.
--
-- One row per app record. `data` is the same object the app keeps in IndexedDB
-- (photos: metadata only, the Storage path, never the image).
--   id               the app's record id (text: built-in exercises use slugs, others UUIDs)
--   updated_at       ms since epoch, set by the CLIENT clock
--   deleted          tombstone: deletes sync as an update with deleted = true
--   server_updated_at  set by the database on every insert/update; devices pull "since last sync" with it
-- Sync rule: for the same id the strictly higher updated_at wins; on a tie the cloud copy stays.
-- Enforced by a trigger below: an upsert with updated_at <= stored is silently ignored.
-- Not synced: the workout in progress ("active") and meta.

create or replace function public.sync_row_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at <= old.updated_at then
    return null;  -- skip this update (equal or older loses)
  end if;
  new.server_updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['exercises', 'routines', 'workouts', 'photos'] loop
    execute format(
      'create table if not exists public.%I (
         user_id           uuid        not null default auth.uid() references auth.users (id) on delete cascade,
         id                text        not null,
         data              jsonb       not null,
         updated_at        bigint      not null,
         deleted           boolean     not null default false,
         server_updated_at timestamptz not null default now(),
         primary key (user_id, id))', t);
    execute format('create index if not exists %I on public.%I (user_id, server_updated_at)', t || '_sync_idx', t);

    execute format('drop trigger if exists sync_row_guard on public.%I', t);
    execute format(
      'create trigger sync_row_guard before insert or update on public.%I
         for each row execute function public.sync_row_guard()', t);

    -- RLS: select / insert / update / delete only on my own rows; anon (no session) gets nothing.
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Photos: private Storage bucket, one JPEG per exercise at <user id>/<exercise id>.jpg
-- (<= 200 KB, 800 px). The `photos` table row holds the path in data; removing a photo
-- tombstones the row and deletes the object.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 524288, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 524288, allowed_mime_types = array['image/jpeg'];

drop policy if exists "own photos" on storage.objects;
create policy "own photos" on storage.objects for all to authenticated
  using      (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Grants: this project does not auto-grant table access to the API roles, so without these
-- every request fails with 42501 "permission denied". RLS above still limits rows to the owner.
-- anon may only SELECT exercises (RLS returns 0 rows): the keep-alive workflow gets 200 [].
-- Nothing else needs a grant: no sequences (ids are text), the trigger function runs as part of
-- the table write (no EXECUTE check for the caller), auth.uid() is already executable by both roles.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.exercises, public.routines, public.workouts, public.photos to authenticated;
grant select on public.exercises to anon;
