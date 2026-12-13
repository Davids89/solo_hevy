# Solo Hevy: product vision

## What it is
A personal gym logbook for one person on one iPhone. You save your routines, log
your workouts from them, and look back at what you lifted. It is inspired by the
core of Hevy, without its free-plan limits (4 routines, 7 custom exercises,
3 months of history).

## Who
One user: the owner. There are no other users, no sharing and no coaches.

## Platform
An installable PWA (web app added to the iPhone home screen from Safari). There is
no App Store, no backend and no account. Data stays on the phone only, with no
sync. Units are kg only.

## Principles
- **No limits.** Routines, custom exercises and history are unlimited.
- **Offline-first.** Everything works with no network. Data lives on the device.
- **Your data is yours.** You can export a full JSON backup and import it again
  (on a new phone, after a reinstall). This is the only protection against losing
  data, so it is part of the MVP.
- **No accounts, no server, no money.** No login, no ads, no analytics, no
  subscriptions.
- **Fast at the gym.** You can log a set in a few taps with one hand.

## MVP (core loop)
1. Exercise library with custom exercises.
2. Routines: create, edit, reorder and delete them, with no limit.
3. Log a workout from a routine (sets x reps x weight), or start an empty one.
4. Workout history.
5. JSON backup export and import (includes my own photos), with a reminder to back up.
6. My own photo for any exercise (camera or library). Every place that lists an exercise shows a small avatar: my photo, else the bundled image, else the exercise's initial.

## Risks
- **iOS can delete the app's data.** Safari may clear website storage for sites
  that have not been used for a while. Mitigations: the app must be installed to
  the home screen, it asks for persistent storage, and it reminds the user to
  export a backup regularly.
- **Data loss in general.** One device and no cloud means the JSON backup is the
  only safety net.

## Not now (maybe later)
Charts and progress graphs, personal records, rest timer, supersets, lb units,
set types, RPE, notes, plate calculator, body measurements, cloud backup or sync,
smartwatch, exercise videos or GIFs, workout programs or folders, importing
past workouts from a Hevy CSV export (dropped from the MVP).

## Exercise images
Built-in exercises show a bundled image (from wger.de, CC-BY-SA, resized) that also
works offline. Credits live in `CREDITS.md` and in Settings, "Image credits".

My own photo: any exercise (built-in or custom) can get a photo from the Exercises
screen. It replaces the bundled image; "Remove photo" brings the bundled one back.
It is resized to 800 px (JPEG, <= 200 KB) and stored on the device. The backup
(schemaVersion 2) contains these photos, never the bundled images; v1 backups still import.

## Never
Monetization, multiple users, public sharing.
