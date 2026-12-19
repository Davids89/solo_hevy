# Redesign spec

Source: 8 screenshots in `docs/designs/`. They are screenshots of the Hevy app itself (Hevy logo
in the status bar, PRO badge, social feed), so they are a **style and layout reference**, not a
finished design for Solo Hevy. Anything social, paid or sensor-based is dropped (see section 6).

## 1. What the mockups show

| File | What I see |
|---|---|
| `main.jpg` | "Home" tab, black bg. Title "Home" with a chevron (dropdown), search + bell pill at top right. A feed post: round avatar, username, "5 days ago"; workout title "Espaldas"; stat row (Time 1h 10min, Volume 4.311 kg, Records 1, Avg bpm 94 + watch icon); first 3 exercises as round white thumbnail + "1 set Warm Up"; "See 3 more exercises"; like / comment / share icons. Below a grey divider: "Suggested Athletes" cards with "Invite a friend". Floating pill tab bar: Home (active, blue), Workout, Profile. |
| `main_menu.jpg` | Same, with the title dropdown open: "Home (Following)" (checked) and "Discover". |
| `workout_tab.jpg` | "Workout" tab, title with chevron, yellow PRO badge. Full-width dark button "+ Start Empty Workout". Section "Routines" with a new-folder icon. Two half-width buttons: "New Routine" (clipboard icon) and "Explore" (search icon). Collapsible "My Routines (1)". Routine card: bold name, "..." menu, grey one-line list of exercise names (truncated with an ellipsis), full-width blue "Start Routine" button. |
| `start_workout.jpg` | Active workout, empty. Top bar: round chevron (minimise), "Log Workout", round timer icon, blue pill "Finish". Stats strip: Duration 6s (blue), Volume 0 kg, Sets 0, muscle-map figure. Empty state: dumbbell icon, "Get started", "Add an exercise to start your workout". Blue "+ Add Exercise"; below two buttons: "Settings" and red "Discard Workout". |
| `create_routine.jpg` | Full-screen sheet. Top: "Cancel" (blue, pill), title "Create Routine", "Save" (grey = disabled until valid). Big "Routine title" field with underline. Empty state: dumbbell icon, "Get started by adding an exercise to your routine.", blue "+ Add exercise". |
| `profile.jpg` | "Profile" tab: username as title; pill with edit / share / settings icons. Avatar + counters (Workouts 3, Followers 1, Following 1). "Your profile is 80% finished" banner. "0 hours this week" + "Last 3 months" dropdown, a bar chart by week, chips Duration / Volume / Reps. "Dashboard" with tiles Statistics, Exercises, Measures, Calendar. A floating mini-bar above the tab bar: green dot, "Workout 22s", "No exercise", chevron up (expand) and red trash (discard). |
| `add_workout_exercise.jpg` | Sheet "Add Exercise": Cancel / Create (blue pills). Search field (focused, keyboard open). Two filter buttons "All Equipment" / "All Muscles". "Recent Exercises" list: round white thumbnail, name, muscle in grey, an (i) info button. iOS keyboard visible. |
| `add_routine_exercises.jpg` | Despite the name, it is the **active workout with exercises** (title "Log Workout", Duration 4s). Exercise block: thumbnail, blue bold exercise name, "..." menu; chips "Rest: OFF" and "Note"; set table with columns SET / PREVIOUS / REPS / check; focused reps input with blue border; "+ Add Set" full-width button. A custom numeric keypad (1-9, 0, +, -, backspace, green confirm, hide-keyboard key) replaces the system keyboard. The workout is for "Walking Lunge" with **only a reps column** (a bodyweight exercise; no KG column). |

Note: the last two file names are swapped in meaning. `add_workout_exercise.jpg` is the picker and
`add_routine_exercises.jpg` is the workout logging screen.

## 2. Design system (extracted)

I measured the screenshots (590 px wide, about 1.5x of an iPhone 390 pt layout; values below are in CSS px at 390 wide).

### Colour
Keep the current dark theme (`color-scheme: dark`) and move to true black with elevated greys.

| Token | Now | New | Use |
|---|---|---|---|
| `--bg` | `#111` | `#000` | App background |
| `--card` | `#1d1d1f` | `#1c1c1e` | Cards, buttons, inputs, chips |
| `--card-2` (new) | - | `#2c2c2e` | Round icon buttons, pressed state, keypad keys |
| `--line` | `#333` | `#2a2a2c` | Hairlines between list rows and under the title field |
| `--fg` | `#f2f2f2` | `#fff` | Primary text |
| `--dim` | `#999` | `#8e8e93` | Secondary text (contrast on `#000` is 6.2:1, passes AA) |
| `--acc` | `#3b82f6` | `#0a84ff` | Primary buttons, links, active tab, exercise names in workout |
| `--bad` | `#ef4444` | `#ff453a` | Discard, delete |
| `--ok` (new) | - | `#30d158` | Keypad confirm, "workout in progress" dot, completed set |
| `--thumb-bg` | `#fff` | `#fff` | Exercise avatar background (the bundled wger images have a white bg) |

Contrast: white on `#0a84ff` is 3.9:1. That fails AA for normal text but passes for large/bold (>= 18.66 px bold or 24 px). Button labels must be 17 px semibold or bigger. To be safe for small blue text on black (links, 14 px) use `#409cff` (7.0:1). Decision for the developer: `--acc` for fills, `--acc-text:#409cff` for text.

### Typography
System font stack (as now; the screenshots use a rounded geometric font, which we do not copy: no web fonts, offline-first).
- Screen title: 28 px / 700 (now 22 px).
- Section title ("Routines", "Dashboard"): 20 px / 600.
- Card title, exercise name: 17 px / 600.
- Body and buttons: 17 px / 500.
- Secondary / stat label: 13-14 px / 400, `--dim`.
- Stat value: 20 px / 600.
- Respect Dynamic Type as far as possible: use `rem`, do not fix heights on text containers.

### Spacing, shape, size
- Page side padding 16 px (now 12 px). Vertical rhythm 8 / 12 / 16 / 24.
- Radius: cards and buttons 12 px (now 8), pills and round buttons fully round, thumbnails round (50%) instead of the current 6 px square.
- Minimum touch target 44 x 44 px; main actions 48-52 px high.
- List rows separated by a 1 px hairline, not by cards (picker, history exercises). Routine cards keep a card.
- Avatar: 56 px in the feed-style exercise list, 44 px in pickers, 40 px in the workout header.

### Components
Reuse names where they exist.

| Component | Spec | Replaces / new |
|---|---|---|
| `Button` primary | `--acc` fill, 12 px radius, 50 px high, full width by default | `button.pri` |
| `Button` secondary | `--card` fill, white text | `button` |
| `Button` danger | `--card` fill, `--bad` text | `button.bad` |
| `RoundButton` | 44 px circle, `--card-2`, icon only, needs `aria-label` | new |
| `PillAction` | Rounded text button in the header ("Cancel", "Save", "Finish"). Disabled = grey fill and grey text, not hidden | new |
| `Header` | Large title row (tab screens) or 3-slot row left / title / right (sheets and active workout) | replaces `h1` |
| `Chip` | `--card`, 36 px high, full round; selected = `--acc` fill | new (stat selector, filters) |
| `StatBlock` | label 13 px dim above value 20 px | new |
| `ExerciseAvatar` | The existing `Thumb`, but round and size prop | restyle `Thumb` |
| `EmptyState` | Outline dumbbell icon 40 px (inline SVG), title, dim text, primary button | new |
| `TabBar` | Floating pill, see section 3 | restyle `nav` |
| `Sheet` | Full-screen modal for pickers and the routine editor | new wrapper |
| `ActiveWorkoutBar` | Mini bar above the tab bar, see section 3 | replaces yellow banner |

Icons: inline SVG, `currentColor`, 24 px, stroke 1.75. No icon font and no external lib. Needed: home, dumbbell, person, plus, search, gear, chevron-down, chevron-up, clock, trash, check, more (3 dots), clipboard.

### Motion and accessibility (applies to all)
- Only 150-200 ms fades or slides (sheet up, dropdown). Under `prefers-reduced-motion: reduce` remove transforms and use no transition.
- Visible focus ring: 2 px `--acc-text` outline with 2 px offset on every interactive element (the mockups do not show one; needed for keyboard and switch users).
- Every icon-only control has `aria-label`. Active tab has `aria-current="page"`.
- Text sizes above must keep AA (4.5:1) on `--bg` and `--card`.
- Safe areas: use `env(safe-area-inset-*)` for the top bar and floating tab bar (iPhone home indicator).

## 3. Navigation

Now: 4 bottom tabs (History, Routines, Exercises, Settings), plus a yellow banner when a workout is open and a Picker that expands inline.

Mockups: **3 floating tabs** Home, Workout, Profile.

Proposed mapping (hash routes in brackets):

| New tab | Contains | Old |
|---|---|---|
| Home `#/history` | Workout history list (own workouts only), detail `#/history/:id` | History |
| Workout `#/routines` | Start empty, New routine, routine list, editor `#/routines/:id` | Routines |
| Profile `#/profile` | Summary, Dashboard tiles: **Exercises** `#/exercises`, **Backup / Settings** `#/settings`; gear icon in header also opens Settings | Exercises + Settings |

- Keep the existing routes so deep links and the `#/workout` auto-reopen keep working. Add `#/profile`.
- Floating tab bar: pill, 3 equal items (icon over 12 px label), margin 16 px from the sides and `max(16px, safe-area-bottom)` from the bottom, bg `--card` with 1 px border, active item has `--acc-text` colour and a `--card-2` rounded highlight. No blur (cost and contrast); the screenshots use a translucent glass effect, optional.
- Hide the tab bar on the active workout screen, and in sheets (Create/Edit routine, Add Exercise). The mockups hide it there too.
- `ActiveWorkoutBar`: while a workout exists and the user is **not** on `#/workout`, show a pill above the tab bar: green dot, "Workout", live elapsed time, "N exercises" (or "No exercise"), chevron-up (tap anywhere = back to `#/workout`) and a red trash button (opens the existing discard confirm). This replaces the yellow "Workout in progress" banner, so the add-to-home-screen and update banners are the only banners left. Add bottom padding to `main` equal to bar heights so nothing is hidden.
- Title dropdown (chevron next to "Home" / "Workout"): see Questions; not in the first version.
- Active workout: "minimise" chevron (top left) goes to Home keeping the workout open (the old app had no way to leave without finishing or discarding other than using the tabs, which stays possible).

## 4. Screen by screen

### 4.1 Home (`main.jpg`, `main_menu.jpg`) -> `History` `List` in `history.tsx`
Current: plain list rows "title / date · minutes · N exercises", a "Start empty workout" button, a backup-due banner.

Change:
- Header: large title "Home" (28 px). Right side: no bell. Search icon only if history search is approved (new feature, see Questions).
- Each workout becomes a **feed-style card** (no username, since there is one user):
  - Line 1: title (20 px bold) and date ("5 days ago" relative for < 7 days, else date) in dim.
  - Stat row with `StatBlock`s: **Time** (`1h 10min`), **Volume** (total kg of done sets, `4.311 kg` with thousands separator; use a locale-aware formatter), **Sets**.
  - First 3 exercises: `ExerciseAvatar` 56 px (round) + "4 sets Bent Over Row (Barbell)"; if more, a dim "See N more exercises" line.
  - Tap anywhere on the card = `Detail` (existing). The "See more" line can just be part of the tap target (no inline expand in v1).
  - Skip: like / comment / share icons, Records, Avg bpm + watch icon.
- Remove "Start empty workout" from here (it moves to the Workout tab, as in the mockup). Is it OK to lose the one-tap start from the first screen? See Questions.
- Backup-due notice stays, restyled as a card on top of the list, with "Export now" (link to settings) and "Dismiss". It is a data-safety feature in `product.md`, do not drop it.
- "Suggested Athletes", "Invite a friend", Discover: **not built**.
- Empty state: `EmptyState` "No workouts yet" + "Start a workout from the Workout tab" + button to `#/routines`.
- Loading: the current paged load (50 per page). Keep "Load more" as a full-width secondary button.
- `Detail` (history item): restyle only: `Header` with back chevron, title, kebab or trash for delete; exercise blocks like the workout screen but static values. Keeps editable kg/reps and "Save changes" (functionality unchanged; mockups do not cover it).

### 4.2 Workout tab (`workout_tab.jpg`) -> `Routines` `List` in `routines.tsx`
Current: h1 "Routines", buttons "New routine" and "Empty workout", rows with Edit and Start buttons and "N exercises".

Change:
- Large title "Workout" (no PRO badge, no dropdown).
- Full-width secondary button "+ Start Empty Workout" (`startWorkout()`).
- Section "Routines"; two half-width buttons: "New Routine" (clipboard icon, `#/routines/new`). The second one ("Explore") has no equivalent: leave the row as a single full-width "New Routine" button (Questions).
- Section heading "My Routines (N)", with a collapse triangle (optional; collapsible state kept in memory only).
- Routine card: name (17 px bold, may wrap to 2 lines), kebab "..." (44 px) which opens a small menu with **Edit** and **Delete** (today: Edit button, delete only inside the editor), then the exercise names line: names joined by ", " on one line with ellipsis (`text-overflow`), dim; then full-width primary "Start Routine".
  - Needs the exercise names in the list (it currently only counts them): read from `useExercises()`, same as the editor does.
- Reorder: the current app lets you reorder exercises in a routine, not routines themselves (MVP says "reorder"). Keep as is.
- Empty state: `EmptyState` "No routines yet" + "New Routine" button.
- Folders icon: **not built** (product.md: no folders).

### 4.3 Active workout (`start_workout.jpg`, `add_routine_exercises.jpg`) -> `Workout` in `workout.tsx`
Current: h1 with title, a card per exercise (thumb, name, remove), set rows (kg, reps, check, minus), "+ Set", "+ Add exercise" (inline picker), Finish and Discard at the bottom.

Change:
- Sticky top bar: RoundButton chevron-down (minimise, `aria-label="Minimise workout"`), the workout title (routine name or "Log Workout"), PillAction "Finish" (blue). The round clock icon = rest timer, **not built** (not in MVP): omit.
- Stats strip under the bar (sticky): **Duration** (live, blue, ticks every second: `6s`, `12m`, `1h 05m`), **Volume** (kg of ticked sets), **Sets** (ticked count). Omit the muscle-map figure.
- Empty state exactly as the mockup: icon, "Get started", "Add an exercise to start your workout", primary "+ Add Exercise", and below it two buttons side by side: "Discard Workout" (red). The "Settings" button next to it does not map to anything in the workout (there are no workout settings); omit and let Discard be full width.
- Exercise block: `ExerciseAvatar` 40 px, name in `--acc-text` 17 px bold (tap = nothing in v1; in Hevy it opens exercise info), kebab menu with "Remove exercise" (replaces the red x).
  - Chips "Rest: OFF" and "Note": **not built** (rest timer and notes are in "Not now").
- Set table with header row SET / PREVIOUS / KG / REPS / check:
  - Columns: set number in a 44 px rounded box, PREVIOUS (dim text `20 x 8`, see below), KG input, REPS input, check button (44 px, `--card-2`; done = `--ok` fill and the row tinted). The mockup shows only REPS because the exercise is bodyweight; here KG stays for every exercise (the data model has `kg` always), see Questions.
  - Delete set: today a `−` button on each row. Replace by swipe-left or keep a small kebab? Recommendation: keep the visible 44 px `−` icon only on a focused/editing row is too fiddly; keep it simple and put "Remove last set" in the exercise kebab menu. Needs a decision (Questions).
  - Focused input: 2 px `--acc` border.
- "+ Add Set" full-width secondary button (same behaviour: copies the previous set).
- Bottom: "+ Add Exercise" primary full-width after the exercise blocks; "Discard Workout" danger below; Finish is only in the top bar (today: bottom). On error (no ticked sets) show the existing message in an `--bad` toast/inline under the stats strip.
- Add Exercise opens the **Sheet** (4.5), no more inline expansion.
- Numeric keypad: the mockup uses a custom keypad (1-9, 0, +, -, backspace, confirm, hide). The app today uses `inputMode` decimal/numeric (system keypad). Build in v1: **no custom keypad**; rely on the iOS number pad. Plus/minus steppers are new functionality (see Questions).
- PREVIOUS column is new functionality (see section 6). `collectLast` already finds the last workout for the exercise when starting from a routine, so the data exists.
- Every edit is saved to IndexedDB at once (unchanged).

### 4.4 Create / Edit routine (`create_routine.jpg`) -> `Editor` in `routines.tsx`
Current: inline page with h1 "New routine" / "Edit routine", name input, cards with set rows, "+ Add exercise", Save / Cancel / Delete at the bottom.

Change:
- Full-screen `Sheet` over the tabs (tab bar hidden). Header: PillAction "Cancel" (left, blue text), title "Create Routine" / "Edit Routine", PillAction "Save" (right). Save is **disabled (grey) while the name is empty**, replacing the "Name is required" error. Cancel with unsaved changes: confirm "Discard changes?" (today Cancel discards silently; small addition).
- Big title input: "Routine title", 24 px, underline only, no box, autofocus when new.
- Empty state as the mockup (icon, "Get started by adding an exercise to your routine.", primary "+ Add exercise").
- With exercises: same blocks as the workout screen (avatar, name, kebab) with columns SET / KG / REPS and "+ Add Set". Move up / down buttons: keep as arrows inside the exercise kebab ("Move up", "Move down", "Remove") so the row stays clean. (Hevy uses drag and drop; not built, an accessibility win to keep buttons.)
- Delete routine: in the header kebab (edit mode only) instead of a button at the bottom.

### 4.5 Add exercise sheet (`add_workout_exercise.jpg`) -> `Picker` in `exercises.tsx`
Current: inline card with search + Close, flat list of all exercises (avatar, name, muscle).

Change:
- Full-screen `Sheet`: PillAction "Cancel" (left), title "Add Exercise", PillAction "Create" (right; opens the existing new-exercise form from `Exercises`; after saving, the new exercise is selected and the sheet closes).
- Search input with magnifier icon, 44 px. Autofocus is optional: autofocus opens the keyboard and hides half the list, so **do not autofocus** (the mockup does, which is a Hevy choice).
- Filter buttons "All Equipment" and "All Muscles": **Muscles** = filter by the existing `muscle` field (select / action sheet using the `MUSCLES` list). **Equipment** does not exist in the data model: omit in v1 (see Questions).
- "Recent Exercises" section heading: the most recently used (by workouts), then "All Exercises" A-Z. Needs a "recent" query (new but small, from workouts; no schema change).
- Row: round `ExerciseAvatar` 56 px, name 17 px, muscle dim; the (i) info button has nothing to show (we have no exercise detail screen): **omit**. Tapping the avatar still zooms (current Lightbox) and the rest of the row picks the exercise.
- Selecting: today one tap adds the exercise and closes. Hevy supports multi-select with an "Add (n)" button. Keep one-tap (fast at the gym). Question below.
- Empty search result: "No exercises match 'xxx'" + a "Create exercise" button.

### 4.6 Profile (`profile.jpg`) -> new view (`Exercises` and `Settings` moved under it)
Current: no equivalent. Exercises and Settings are tabs.

Change, v1 (no charts, per `product.md`):
- Title "Profile" (no username, there are no accounts) and a gear RoundButton in the header (-> Settings).
- Summary card: total workouts (count), workouts this week, total time or volume this week. Plain `StatBlock`s, no chart.
- Dashboard tiles (2 columns, `--card`, icon + label, 56 px high): **Exercises** (-> `Exercises` screen with all current features: photos, create, edit, delete), **Backup** (-> Settings, with last-backup date as dim subtext and a warning colour when overdue).
- Not built: Statistics, Measures, Calendar, followers, "profile 80% finished", avatar, bar chart, Duration / Volume / Reps chips, "Last 3 months" selector. See section 6.
- `Exercises` and `Settings` get the same `Header` with a back chevron (`#/profile`). The Exercises screen layout (search + New + per-row buttons) should move per-row actions into a kebab menu (Photo / Remove photo / Edit / Delete), since 4 buttons per row do not fit with the bigger avatars.

## 5. Which files change (for the developer; no code here)
`src/style.css` (tokens, components), `src/main.tsx` (tabs, routes, `ActiveWorkoutBar`, banners), `history.tsx`, `routines.tsx`, `workout.tsx`, `exercises.tsx` (Picker as Sheet, row menu, round Thumb), new `profile.tsx`, `src/logic.ts` (volume / duration formatters, "recent exercises", with tests in `logic.test.ts`). No schema change is needed in v1 (so no backup version bump).

## 6. Differences that are new functionality or do not fit

### New functionality implied by the mockups
| Item | In MVP / product.md? | Effort | Recommendation |
|---|---|---|---|
| Volume and Sets stats (workout, feed card, summary) | Not listed, derived from existing data | small, pure function | Build |
| Live duration in the workout | derived (`startedAt`) | small | Build |
| PREVIOUS column in the workout | Not listed; not in "Not now" either | small (`collectLast` exists, but only for routine starts, so exercises added mid-workout need a lookup) | Build, ask |
| Recent exercises in the picker | no | small | Build |
| Muscle filter in the picker | muscle field exists | small | Build |
| Equipment filter | no field | needs schema + seed data for ~100 exercises, backup version bump | Do not build |
| Records (trophy) | "personal records" in Not now | medium | Do not build |
| Rest timer (clock icon, "Rest: OFF") | Not now | medium | Do not build |
| Notes ("Note" chip) | Not now | schema change | Do not build |
| Statistics, bar chart, Calendar, Measures | charts, body measurements in Not now | large | Do not build; Profile is a summary only |
| Routine folders (folder-plus icon) | "workout programs or folders" in Not now | large | Do not build |
| Explore routines | not in vision (needs content or network) | large | Do not build |
| Custom numeric keypad with +/- | no | medium, fragile on iOS | Do not build in v1 |
| Search in Home | no | small | Optional |
| Per-routine kebab menu with Delete | delete exists in the editor | small | Build |
| Minimise active workout / mini-bar | no (banner exists) | small | Build |
| Unsaved-changes confirm in the routine sheet | no | small | Build |

### Social, paid or sensor features: removed
Following / Discover dropdown, Suggested Athletes, Invite a friend, likes / comments / share, followers and following counters, notifications bell, PRO badge, "profile is 80% finished", avatar photo, Avg bpm, watch icon, Hevy logo. These conflict with `product.md` ("One user", "Never: multiple users, public sharing, monetization").

### Ambiguities and mismatches
1. The screenshots are another company's product (Hevy name, logo, athlete photos, exercise art). Take layout and tokens only. Use no Hevy logo, no usernames, no photos. The exercise images are already the app's own wger set.
2. File names `add_workout_exercise.jpg` and `add_routine_exercises.jpg` do not match their content (see section 1).
3. The workout mockup shows a reps-only exercise (no KG). Our data model always has kg and reps, and the current UI shows both.
4. "Settings" on the empty workout screen has no target.
5. "Workout" tab has a dropdown chevron (Hevy: switch between workout and other views); no content for it here.
6. Keyboard-forward flows (autofocus search, custom keypad) hide most of the screen on a phone; deviation proposed above.
7. Light theme: not shown, stays dark only (as now).

## 7. UI acceptance criteria
- [ ] Given the app is open, when I look at the bottom, then there are exactly 3 tabs (Home, Workout, Profile) in a floating pill with the active one highlighted and `aria-current="page"`.
- [ ] Given I open the app with saved workouts, when Home loads, then each workout is a card with title, relative date, Time, Volume and Sets, and the first 3 exercises with round avatars and "N sets Name"; "See N more exercises" appears only with more than 3.
- [ ] Given a workout card, when I tap it, then the workout detail opens and I can still edit kg / reps and save.
- [ ] Given no workouts, when Home loads, then I see the empty state with a button to the Workout tab.
- [ ] Given a backup is overdue (7 days), when Home loads, then the backup notice is shown with "Export now" and "Dismiss".
- [ ] Given the Workout tab, when it loads, then I see "Start Empty Workout", "New Routine" and each routine as a card with name, one-line exercise names (ellipsis if long) and "Start Routine".
- [ ] Given a routine card, when I open its menu, then I can Edit or Delete it (Delete asks for confirmation).
- [ ] Given I start an empty workout, when the screen opens, then I see the top bar (minimise, title, Finish), the Duration / Volume / Sets strip with Duration counting up, and the "Get started" empty state with "+ Add Exercise".
- [ ] Given a workout in progress with 0 ticked sets, when I tap Finish, then the existing message is shown and nothing is saved.
- [ ] Given a workout in progress, when I tick a set, then Volume and Sets update at once and the data is saved to IndexedDB.
- [ ] Given a workout in progress, when I switch to another tab, then the mini-bar (green dot, elapsed time, exercise count) shows above the tab bar; tapping it returns to the workout; the trash asks to confirm before discarding.
- [ ] Given I reopen the app after closing it mid-workout, when it starts, then the workout screen opens as before.
- [ ] Given "Create Routine" is open and the title is empty, when I look at "Save", then it is disabled; when I type a title it becomes enabled and saves.
- [ ] Given the routine sheet has unsaved changes, when I tap Cancel, then I am asked to confirm.
- [ ] Given I tap "+ Add Exercise" (workout or routine), when the sheet opens, then I see Cancel / title / Create, a search field, a muscle filter, "Recent Exercises" and then the A-Z list; the keyboard is not opened automatically.
- [ ] Given I type in search with no match, when the list is empty, then I see "No exercises match" and a Create button.
- [ ] Given a custom exercise is created from the picker, when I save it, then it is added to the workout / routine and the sheet closes.
- [ ] Given Profile, when it opens, then I see the summary numbers and tiles for Exercises and Backup; the gear opens Settings; nothing from the social / paid list is shown.
- [ ] Given every screen, when I tab through with an external keyboard, then each control has a visible focus ring and every icon-only button has an accessible name.
- [ ] Given every text / background pair, when measured, then contrast is at least 4.5:1 (3:1 for 18 px bold and larger).
- [ ] Given `prefers-reduced-motion: reduce`, when I open a sheet or menu, then there is no slide or fade animation.
- [ ] Given an iPhone with a home indicator, when the floating tab bar and the mini-bar show, then neither overlaps the last list item nor the safe area.
- [ ] Given a 320 px wide screen and the largest text size, when I view each screen, then nothing is cut off and the set rows are still usable (inputs at least 44 px).
- [ ] Given a very long exercise or routine name, when it shows in a card or row, then it wraps or ends with an ellipsis and does not push buttons out.
- [ ] Given a backup made before the redesign, when I import it, then everything still loads (no data model change).

## Questions for the user

1. **Branding**: these are Hevy screenshots. OK to use only layout, colours and structure and drop all Hevy and social elements, as in this spec? (Recommended: yes.)
2. **Tabs**: Exercises and Settings leave the tab bar and live under Profile (Dashboard tiles + gear). That is 2 taps instead of 1 to get to Exercises and Backup. OK? Alternative: keep 4 tabs (Home, Workout, Exercises, Profile/Settings), less like the mockups.
3. **Profile content**: with no charts in the MVP, Profile would be just a summary and two tiles. Do you want a simple weekly chart (hours, volume, reps), which would move "Charts" out of "Not now"? Recommended: not now.
4. **PREVIOUS column** in the workout (last time's kg x reps): build it? Recommended: yes, it is the most useful gym feature in the mockups and the data exists.
5. **Which "Not now" items in the mockups do you want promoted?** Rest timer and Note chips are visible in the workout screen; recommended: leave them out.
6. **Start empty workout** moves from Home to the Workout tab. Fine? Alternative: also keep a button on Home.
7. **Picker**: keep one-tap-adds-and-closes (recommended), or multi-select with "Add (n)" like Hevy?
8. **Delete set** in the workout: keep the visible `−` button on every set (current behaviour, clutter) or move it to a menu / swipe? Recommended: swipe-left to delete with a menu fallback.
9. **Equipment filter** needs a new field on every exercise (and a backup schema bump). Skip? Recommended: skip.
10. **Home title dropdown** ("Home (Following)" / "Discover") and Workout dropdown: dropped since there is nothing to switch. OK?
11. **KG column for bodyweight exercises**: keep kg + reps for all (recommended), or add an exercise type (reps only)? The second one is a schema change.
12. **Mockup**: do you want me to build static HTML mockups in `design/` (there is no `design/` folder or design system file yet) after you answer the questions? Not done now to avoid mocking something that may change.
