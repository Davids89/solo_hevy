# Finish safely, routines that take effect, exercise history

Mockup: `docs/designs/finish-routine-history.html` (every state below). Baseline: the shipped app
(redesign v2 + polish v2.1). Dark only. No new dependency, no new token, no new route, no change to
synced data or to the backup format.

## Decisions (owner)
- Scope: (1) Finish with unticked sets, (2) editing a routine takes effect, (3) per-exercise history
  as a text list. No charts, no records.
- The routine decides the **number of sets**; **kg and reps** come from the last time.

## 1. Finish

### 1.1 What Finish does
Tapping **Finish** in the workout, checked in this order:

| Case | Result |
|---|---|
| No set is ticked | Nothing is saved. Error inside the sticky top bar. No sheet. |
| There are unticked sets with data, and/or the routine can be updated (2.4) | One **Finish workout** sheet. |
| Neither | Saves at once, as today. |

- "Unticked set with data" = not ticked and kg or reps not empty. Blank unticked sets are dropped
  silently (nothing is lost) and never open the sheet.
- There is never a second dialog, `confirm()` or toast after the sheet.

### 1.2 Zero ticked sets
- Copy (unchanged): "Tick at least one set as done, or discard the workout."
- Move the existing `.err` from the page flow into `.wtop`, below `.wstats`, with `role="alert"`, so it
  is visible at any scroll position. 14 px, `--bad-text` on `--bg`.
- It disappears as soon as a set is ticked. Tapping Finish again announces it again (re-mount it).

### 1.3 Finish workout sheet
Reuses `Sheet` (mobile: full screen; >= 900 px: centred 560 px dialog), `Header` (bar form), `.card`,
`StatBlock`, `.list-row`, `Thumb`, `button.pri.full`, `button.ghost.full`.

Top to bottom:
1. Header: left `.pill.ghost` **Back**; title **Finish workout**.
2. `.card` with Time, Volume, Sets of **what will be saved** (ticked sets only).
3. Only with unticked sets with data: heading "3 sets not ticked" (17/600, `--warn`; singular "1 set
   not ticked"), dim line "Only ticked sets are saved.", then one `.list-row` per affected exercise:
   thumb, name, dim "1 of 4 sets not saved" (unticked with data, of all its sets), or, when the
   exercise has no ticked set, "All 3 sets not saved. The exercise will not be in this workout."
4. Only when the routine can be updated: heading "Routine changes" (17/600), one line per change:
   - "Added: Face Pull (3 sets)"
   - "Removed: Lateral Raise"
   - "Bench Press: 3 to 4 sets"

   With unticked sets too, add the dim line "Sets you did not tick stay in the routine."
5. Actions (`.finact`: column, 8 px gap, `position:sticky; bottom:0; background:var(--bg);
   padding:8px 0`):

| Routine changed? | Primary (`.pri.full`, 48 px) | Secondary (`.ghost.full`) |
|---|---|---|
| no | **Finish workout** | none |
| yes | **Finish and update routine** | **Finish without updating** |

**Back**, Escape and backdrop click close the sheet; the workout is untouched.

States:
- Saving: both actions and Back `disabled` (standard disabled style), so a double tap saves once.
- Save failed: `.err` with `role="alert"` above the actions: "Could not save. Your workout is still
  open, try again." Buttons enabled again.
- Long names wrap (`overflow-wrap:anywhere`). Many rows: the sheet scrolls, actions stay at the bottom.

### 1.4 Landing
- After any successful finish, go to `#/history/<id>` of the saved workout (not Home). Its back chevron
  goes to Home, as today.
- Above the date line show, with `role="status"`: "Workout saved" (`--ok`, 15/600, `check` icon), or
  "Workout saved and routine updated". If the workout saved but the routine write failed: "Workout
  saved. The routine could not be updated." in `--warn`.
- Shown only on arrival from Finish; gone after leaving or reloading (in-memory flag, not in the URL).

## 2. Routines take effect

### 2.1 Prefill when starting a routine
For each routine item, in routine order, with `n` = its number of sets and `last` = the sets of that
exercise in the most recent finished workout that has it (any routine or empty workout, as today):

| Situation | Sets shown | kg / reps of set `i` |
|---|---|---|
| Same count | `n` | `last[i]` |
| Routine has **more** sets | `n` | `last[i]`; extra sets repeat the **final** set of `last` (same as "+ Add Set") |
| Routine has **fewer** sets | `n` | the first `n` of `last`; the rest are ignored |
| No history | `n` | the routine's kg / reps (blank if empty) |
| Exercise newly added to the routine | `n` | history rule if it was ever done, else routine values |
| Exercise removed from the routine | not shown | |
| Exercise deleted from the library | skipped, as today | |
| Routine item with 0 sets | 0 (header and "+ Add Set") | |

In code this is one change in `buildActive`:
`it.sets.map((_, i) => prev[i] ?? prev[prev.length - 1])` when there is history.
`last` holds only ticked sets, so positions are "i-th ticked set", as today.

Unchanged: empty workouts, an exercise added mid-workout (one blank set), "+ Add Set". Editing a
routine does not change a workout already in progress.

### 2.2 PREVIOUS column
No change: the last session's set at the same position, `-` when there is none. So an extra routine
set is prefilled but shows `-` in PREVIOUS, and with no history every row shows `-`.

### 2.3 Routine editor: say where kg and reps come from
For an exercise **with history**, the typed targets would never be used, so do not offer them:
- Under the card header, dim 14 px: "Kg and reps come from your last workout."
- KG and REPS cells are plain text, not inputs: the values the workout will start with (rule 2.1), in
  `--dim`, centred, no underline, `tabular-nums`, `min-height:44px`. They update when sets are added
  or removed.
- Set number menu, swipe to delete and "+ Add Set" work as today.
- Screen readers: each cell reads with its context using `.sr` text ("Set 1, 40 kg", "8 reps").
- Saving keeps the stored targets of existing sets untouched (new sets blank); they are the fallback if
  the history is ever deleted.

For an exercise **without history**: inputs as today, no note.
While history is loading the cells are empty (no spinner, no inputs).
Reuse `loadLast` from `workout.tsx`.

### 2.4 Update routine on finish
**When it appears** (all must be true):
- the workout was started from a routine that still exists;
- exercises or number of sets in the workout differ from how it **started** (an exercise added or
  removed, a set added or deleted);
- the routine has not been edited since the workout started (it still matches that starting shape).

Changing only kg or reps, or leaving sets unticked, never triggers it.

To compare, `buildActive` stores `base: [exerciseId, setCount][]` in the active workout. The active
workout is local only (not synced, not in the backup). A workout started before this change has no
`base`: no offer. `shape` of the routine ignores deleted exercises, as `buildActive` does. Matching a
repeated exercise is by order of appearance.

**What "Finish and update routine" writes:** the same routine (id, name, order unchanged) with `items`
= every exercise and every set now in the workout, **ticked or not**, with their current kg / reps
(empty stays empty). So unticked sets are never removed from the routine; only explicit removals are.
Save the workout first, then the routine (`putRow`, so it syncs as any edit).

"Finish without updating" leaves the routine as it was.

## 3. Exercise history

### 3.1 Entry points
The exercise name opens it:

| Where | Control |
|---|---|
| Active workout, card header | name (already blue) |
| Routine editor, card header | name (already blue) |
| Workout detail, card header | name, now `--acc-text` like the other two |
| Exercises screen | tap the row's name / muscle area; also a first menu item **History** |

The name is a real `button` (`.namelink`: no background or border, `padding:0`, `min-height:44px`,
left aligned, inherits the heading font and `--acc-text`), `aria-haspopup="dialog"`,
`aria-label="<name>, history"`. The thumbnail keeps opening the photo. Exercise picker rows are **not**
entry points (a tap picks).

### 3.2 The sheet
One component, `ExerciseHistory({ id, name, onClose })`, in a `Sheet`: an overlay, **no route change**.
Closing returns to the same screen at the same scroll position; the workout is already saved on every
edit and the timer keeps running; a routine draft stays as it was. While it is open inside the routine
editor, the editor's own Escape / backdrop handler is off (as it already is for the picker).

Content:
1. Header: left `RoundButton` `close`, `aria-label="Close"`; title = exercise name (wraps).
2. `Thumb` 56 px, muscle in dim, and "12 workouts" (singular "1 workout"; no count line when there are
   none or the read failed).
3. One `.card` per finished workout that has the exercise, newest first:
   - `h2` date: "Today", "Yesterday", else "Sun, 20 Dec" (add the year if not the current one), English
     locale (`en-GB`);
   - dim line: the workout title;
   - one row per set: set number (dim) and "40 kg x 8" (same format as PREVIOUS), `tabular-nums`.
     Rows are 32 px, not interactive. If the exercise appears twice in a workout, one card with all
     its sets.
4. 20 workouts, then "Load more" (existing `button.full`).

The workout in progress is not listed.

States:
- Loading: header and exercise line only.
- Empty: `EmptyState`, title "No history yet", text "Finish a workout with this exercise to see its
  sets here." No button.
- Read error: `.err` `role="alert"`: "Could not read your history. Close and try again."

## Layout, interaction, accessibility

- **iPhone (390 px):** full-screen sheets, 16 px sides, safe areas from `.sheet`. Actions of the finish
  sheet are full width at the bottom.
- **Desktop (>= 900 px):** the same content in the centred 560 px dialog; sticky header as today. The
  workout detail keeps the sidebar.
- **Hover** (`hover:hover`): buttons as today; `.namelink` underlines its text; Exercises rows get
  `--surface`.
- **Focus:** 2 px `--acc-text` ring, 2 px offset on every button, including `.namelink` and the row.
- **Active:** the standard .97 press on buttons; rows use `--surface-2`.
- **Disabled:** standard (`--surface-2`, `--dim`).
- **Keyboard:** Sheet traps Tab, Escape = Back / Close, focus returns to the opener. In the finish
  sheet focus starts on the dialog (not on a save button).
- **Contrast:** only existing pairs: `--warn` on `--bg` / `--surface`, `--ok` and `--bad-text` on
  `--bg`, `--dim` on `--bg` / `--surface`, `--acc-text` on `--surface`. All >= 4.5:1.
- **Motion:** existing sheet motion only; nothing new animates. `prefers-reduced-motion` behaves as
  today.
- **Themes:** dark only (owner decision, 2026-12-21).
- Warnings are never colour alone (there is always text).

## UI acceptance criteria
- [ ] Given no ticked set and the page scrolled to the bottom, when I tap Finish, then the error is
      visible under the stats, is announced, and nothing is saved.
- [ ] Given unticked sets with kg or reps, when I tap Finish, then one sheet lists how many and in
      which exercises, and nothing is saved until I press a finish button.
- [ ] Given all sets ticked and no change to exercises or set count, then Finish saves with no sheet.
- [ ] Given I added or removed a set or exercise in a routine workout, then the same single sheet
      offers "Finish and update routine" and "Finish without updating"; no other dialog follows.
- [ ] Given I only changed kg or reps, or left sets unticked, then no routine offer appears.
- [ ] Given "Finish and update routine", then the routine has the workout's exercises and set counts,
      including unticked sets.
- [ ] Given a finish, then I land on that workout's detail with "Workout saved".
- [ ] Given a routine with 4 sets and a last session with 3, then 4 sets start, the 4th with the 3rd's
      kg / reps and `-` in PREVIOUS; with 2 routine sets, 2 start.
- [ ] Given no history, then the routine's kg / reps prefill the sets.
- [ ] Given the editor and an exercise with history, then kg / reps are read-only text with the note;
      without history they are inputs.
- [ ] Given a tap on an exercise name in any of the four places, then its history opens; Close returns
      to the same scroll position with nothing lost, also from a workout in progress and a routine with
      unsaved changes.
- [ ] Given an exercise never done, then the empty state shows.
- [ ] Every new control is reachable by keyboard, has a visible focus ring, an accessible name and is
      at least 44 x 44 px.
- [ ] At 320 px and with long names nothing is cut off or pushes a button off screen.
- [ ] At 390 and 1280 px the screens match `docs/designs/finish-routine-history.html` in layout,
      spacing, type and colour, and every state above exists.
