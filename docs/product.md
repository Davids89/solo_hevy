# Legs Tomorrow: product vision

## What it is
A personal gym logbook for one person, used on the iPhone at the gym and in a
desktop browser at home. You save your routines, log
your workouts from them, and look back at what you lifted. What it does is inspired by the
core of Hevy, without its free-plan limits (4 routines, 7 custom exercises,
3 months of history). Its name and look are its own: a powerlifting meet with gym humour
(`docs/designs/identity-v3-spec.md`). It was called "Solo Hevy" before; the repo, the URL and the
internal identifiers keep that name, because the owner's data depends on them.

## Who
One user: the owner. There are no other users, no sharing and no coaches. The
account exists only so the owner's own devices share the same data.

## Platform
An installable PWA (web app added to the iPhone home screen from Safari) that is
also usable in any desktop browser, with a responsive layout (sidebar, wider
content, sheets as dialogs on large screens). There is no App Store.

Data lives on each device in IndexedDB (local-first) and syncs in the background
to a Supabase backend (Postgres + Auth + Storage, free tier) once the owner signs
in with email. Each row is protected per user by row-level security. The workout
in progress stays on the device that started it and is never synced. Units are
kg only.

## Principles
- **No limits.** Routines, custom exercises and history are unlimited.
- **Offline-first.** Everything works with no network. The device copy is the
  working copy; sync never blocks logging a set. Signing in is optional: without
  an account the app works exactly as before, on one device.
- **Sync, not a server app.** Changes upload and download in the background when
  there is network. Conflicts: the last edit wins. Deletes sync too.
- **Your data is yours.** You can export a full JSON backup and import it again
  at any time, signed in or not. The cloud copy is a second safety net, not a
  replacement for the backup.
- **One person, one account.** The account holds only the owner's data. Public
  sign-up is closed; there is no profile, sharing or social layer.
- **No money, no tracking.** Free tier only, no ads, no analytics, no
  subscriptions, no third-party scripts beyond the Supabase client.
- **Fast at the gym.** You can log a set in a few taps with one hand.

## MVP (core loop)
1. Exercise library with custom exercises.
2. Routines: create, edit, reorder and delete them, with no limit. Exercises can be
   grouped in blocks (supersets, circuits or any other grouping) with a name, a
   description, a rest between exercises, a rest between rounds, and either a
   number of rounds or a total time in minutes. Blocks have no fixed types.
3. Log a workout from a routine (sets x reps x weight), or start an empty one.
4. Workout history.
5. JSON backup export and import (includes my own photos), with a reminder to back up.
6. My own photo for any exercise (camera or library). Every place that lists an exercise shows a small avatar: my photo, else the bundled image, else the exercise's initial.

## Dashboard (after the MVP)
A tab that sums up finished workouts: weeks in a row, heaviest set, a few curious facts
of the last 3 months, a weekly summary (kcal and km) and the last 14 days. Its charts fill
in when it opens. Definitions are in `docs/tasks.md`, "Dashboard (T45-T47)".
- **Honest numbers.** Anything estimated shows "≈", and missing data is shown as missing,
  not as zero.
- **kcal** are estimated from duration and body weight; a value typed from the watch wins.
  A web app cannot read Apple Health.
- **km** is one optional total per workout.
- **Body weight** is one number in Settings. It stays on the device and in the backup; it
  does not sync.

## Risks
- **iOS can delete the app's data.** Safari may clear website storage for sites
  that have not been used for a while. Mitigations: the app must be installed to
  the home screen, it asks for persistent storage, and it reminds the user to
  export a backup regularly.
- **Data loss in general.** Without signing in, one device and no cloud means the
  JSON backup is the only safety net. Signed in, a sync bug could spread a bad
  edit or delete to every device, so the backup stays.
- **Sync conflicts.** "Last edit wins" uses each device's clock; editing the same
  routine on two devices offline keeps only the later edit. Accepted for one user.
- **Free tier limits.** Supabase Free: 500 MB database, 1 GB file storage, and the
  project pauses after 1 week of inactivity (source: supabase.com/pricing,
  checked 2026-12). A GitHub Action pings the project every 3 days so it does
  not pause. If it pauses anyway, only sync is delayed: the app is local-first, so
  logging and every screen keep working, and changes upload once the owner
  resumes the project in the Supabase dashboard.
- **Sign-in inside the installed iPhone app.** Email links open in Safari, not in
  the home-screen app, so sign-in uses a 6-digit code typed into the app.

## Not now (maybe later)
Progress charts per exercise, estimated 1RM and records per exercise, training goals, choosing a date range,
distance per exercise, rest timer (a block shows its rests and
its time as text; nothing counts down or alerts), reusable blocks shared between routines, lb units,
set types, RPE, exercise and workout notes, plate calculator, body measurements (other than one body weight for the kcal estimate), live real-time sync
(sync is on open, on reconnect and after edits), syncing the workout in progress,
Google sign-in, smartwatch, exercise videos or GIFs, workout programs or folders, importing
past workouts from a Hevy CSV export (dropped from the MVP).

## Exercise images
Built-in exercises show a bundled image (most from wger.de, CC-BY-SA, resized) that also
works offline. Credits live in `CREDITS.md` and in Settings, "Image credits".

My own photo: any exercise (built-in or custom) can get a photo from the Exercises
screen. It replaces the bundled image; "Remove photo" brings the bundled one back.
It is resized to 800 px (JPEG, <= 200 KB), stored on the device and, when signed
in, uploaded to Supabase Storage so other devices get it. The backup
(schemaVersion 2) contains these photos, never the bundled images; v1 backups still import.

## Never
Monetization, multiple users, public sharing, ads or analytics.
