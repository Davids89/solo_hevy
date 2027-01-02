# UI redesign v2 tasks (T24-T33)

Source: `docs/designs/design-system-v2.md` (sections 1-8; section 8 = R1-R10) and the mockup
`docs/designs/redesign-v2.html` (contrast table at the bottom). Same identity as today: a visual
clean-up and a fix of contrast, glass tab bar and motion. **No schema change, no route change, no
behaviour change** except the three decisions below.
Status: proposed, not yet approved as tasks.

## User decisions (2026-12-21) that apply to every task
- **Dark only.** No light theme, no `prefers-color-scheme` branch.
- **Exit animations are built** (not optional): sheets, menus and desktop dialogs leave in 120 ms
  `ease-in` (T27).
- **The "Add to Home Screen" banner can be dismissed for the session** (T27).

## Mapping and order

| Task | Designer | Files | Needs |
|---|---|---|---|
| T24 | R1 Tokens and contrast | `style.css`, `index.html` | T19 merged |
| T25 | R2 Base controls and motion | `style.css`, `ui.tsx` | T24 |
| T26 | R3 Glass tab bar and mini-bar | `style.css`, `main.tsx` | T25 |
| T27 | R4 Shared structure, exits, banner | `style.css`, `ui.tsx`, `main.tsx` | T26 |
| T28 | R5 Workout | `workout.tsx` (+ its CSS block) | T27 |
| T29 | R6 Home and history detail | `history.tsx` (+ CSS) | T27 |
| T30 | R7 Routines | `routines.tsx` (+ CSS) | T27 |
| T31 | R8 Exercises and picker | `exercises.tsx` (+ CSS) | T27 |
| T32 | R9 Profile, settings, login | `profile.tsx`, `settings.tsx`, `login.tsx` (+ CSS) | T27 |
| T33 | R10 Verification | contrast script, no screen code | T24-T32 |

- T24 to T27 merge **strictly in order** (all rewrite shared parts of `style.css`). T26 and T27
  both touch `main.tsx` too.
- T28 to T32 can be **built in parallel** (different `.tsx` files) but **merge one at a time**,
  rebasing on the previous merge, because each adds CSS. Each keeps its screen CSS in its own
  commented block in `style.css` (`/* workout */`, `/* home */`...) to keep conflicts small.
- **Start after T16-T19 are merged** (they are on `feature/sync` and touch `main.tsx`, `ui.tsx`,
  `profile.tsx`, `settings.tsx`, `history.tsx`; T19 adds the sync status styles that T24 must put on
  tokens). T22 then verifies the sync work on the redesigned UI.

## Shared acceptance criteria for T24-T33
On top of the "Shared acceptance criteria" of T1-T12 (still valid), for every screen touched:
- [ ] Given every colour pair in the contrast table (design-system-v2 section 7 / mockup), when
  measured, then it stays at or above the listed ratio: text 4.5:1, UI boundaries and focus 3:1.
  Disabled controls are exempt.
- [ ] Given any animation or transition, when read in `style.css`, then it animates only
  `transform` / `opacity` (plus `color` / `background-color` on small elements); no
  `transition: all`; no width / height / top / left animation; no `will-change` except on the
  swipe row while dragging.
- [ ] Given `prefers-reduced-motion: reduce`, when I use the screen, then nothing moves (no slide,
  no rise, no scale on press, no swipe settle); sheets and menus at most fade in 100 ms. (This
  replaces the T1 / T12 / T21 rule "no fade at all".)
- [ ] Given the screen at 320 px and at >= 900 px, when shown, then nothing is cut off and the
  layout is the same as before the task except for the listed visual changes.
- [ ] No hard-coded colour outside `:root` in the lines the task adds or changes.

---

## T24. Put every colour on tokens and fix the failing contrasts

**Problem:** White text on the blue buttons (Finish, Start Routine, Add Exercise) is 3.65:1, below
the 4.5:1 minimum; input borders are invisible (1.03:1); secondary text drops to 3.94:1 on done
sets; and 7 colours are hard-coded outside the tokens. The status bar shows a grey band.
**Goal:** The token set of design-system-v2 section 2 in `:root`, every colour in `style.css`
coming from it, and the P0/P1 contrast failures fixed. No layout change.
**Priority:** P0 (blocks T25-T33)

### Acceptance criteria
- [ ] Given `:root`, when read, then it defines exactly the section 2 tokens and values: `--bg #000`,
  `--surface #1c1c1e`, `--surface-2 #2c2c2e`, `--line #2a2a2c`, `--line-strong #7c7c82`, `--fg #fff`,
  `--dim #9a9aa0`, `--acc #0a6cdc`, `--acc-text #409cff`, `--bad #ff453a`, `--bad-text #ff6961`,
  `--ok #30d158`, `--warn #ff9f0a`, `--warn-bg #3a2f0b`, `--warn-fg #fff3c4`, `--done #1f3727`,
  `--glass rgba(28,28,30,.92)`, `--avatar #6e6e73`, plus the spacing, radius and motion tokens
  (`--ease-out cubic-bezier(.23,1,.32,1)`, `--t-press 100ms`, `--t-fast 150ms`, `--t-sheet 220ms`).
- [ ] Given the code, when I search `--card` and `--card-2`, then there are no matches (renamed to
  `--surface` / `--surface-2` in `style.css` and every `.tsx`).
- [ ] Given `style.css` outside `:root`, when I search for `#a1a1a6`, `#3a3a3c`, `#6e6e73`,
  `#ff9f0a`, `#3a2f0b`, `#ffd` and `rgba(48,209,88`, then there are no matches (the done-set
  gradient is replaced by solid `--done`; the input placeholder uses `--dim`).
- [ ] Given a primary button or pill (Finish, Start Routine, + Add Exercise, Save), when shown, then
  it is white on `#0a6cdc` (5.01:1).
- [ ] Given any `input` or `select`, when shown, then it has a 1 px `--line-strong` border
  (3.36:1 on `--surface-2`, 4.10:1 on `--surface`, 5.06:1 on `--bg`).
- [ ] Given `.dim` text on a done set row, when measured, then it is at least 4.5:1 (`#9a9aa0` on
  `--done` = 4.59:1) with no local override colour.
- [ ] Given red text (Discard, Sign out, destructive menu items), when shown, then it uses
  `--bad-text` (4.94:1 on `--surface-2`); `--bad` is only used for fills and icons.
- [ ] Given `index.html`, when read, then `theme-color` is `#000000`; on the installed iPhone app
  there is no band of a different colour under the status bar.
- [ ] Given `grep -c "style={{"` on `src/`, when compared with before, then no new inline styles
  were added.

### Out of scope
- Any layout, size, radius or component change (T25-T32). Glass (T26). Light theme.

### Notes
Depends on T19 being merged (see Mapping and order). One-to-one value swaps: easy to review by diff.

---

## T25. Restyle the base controls and add press feedback and motion tokens

**Problem:** Taps feel dead (no press feedback, grey flash on iOS), the input focus changes the
border width and shifts the layout 1 px, three button styles mean the same thing, and every
animation uses a different duration and a weak curve.
**Goal:** Buttons, inputs and motion rules from sections 4 (Button, Pill, Round button, Input) and 5,
used by every screen.
**Priority:** P0 (blocks T26-T33)

### Acceptance criteria
- [ ] Given buttons, when rendered, then: default 44 px high, radius 12, label 17/500; `.pri` 48 px,
  white on `--acc`, 17/600; `.ghost` = `--acc-text` text on transparent (replaces `.pill.ghost` and
  the dark "+ Add Set" button); `.bad` = `--bad-text` on transparent; pill actions 44 px, radius 999,
  17/600; round buttons 44 px on `--surface-2`.
- [ ] Given a button or link, when I press it on a device without reduced motion, then it scales to
  .97 in 100 ms with `--ease-out` and returns on release.
- [ ] Given an iPhone, when I tap any button or link, then no grey tap flash appears
  (`-webkit-tap-highlight-color: transparent`) and a quick double tap does not zoom
  (`touch-action: manipulation`).
- [ ] Given an input (set KG / REPS, search, routine title), when focused, then it shows a 2 px
  `--acc-text` outline and its border width does not change: the row and the elements around it
  do not move (check in DevTools: same box size focused and unfocused).
- [ ] Given the routine title field, when shown, then it is an underline field with a
  `--line-strong` bottom border.
- [ ] Given any hover style, when read in `style.css`, then it is inside `@media (hover:hover)`;
  on the iPhone no hover style stays after a tap.
- [ ] Given `prefers-reduced-motion: reduce`, when I press a button, then it does not scale.
- [ ] Given `style.css`, when I search `ease-out` used as a bare keyword in animations or
  transitions, then there are none: all use `var(--ease-out)` and the `--t-*` tokens.
- [ ] Given `ui.tsx`, when diffed, then only class names changed (no new props, no behaviour change).

### Out of scope
- Tab bar (T26). Cards, lists, menus, sheets (T27). Per-screen use of the new button classes (T28-T32).

### Notes
Depends on T24.

---

## T26. Make the tab bar and mini-bar glass with a readable fallback

**Problem:** The floating tab bar is a solid block. A naive translucent bar would be unreadable: dim
labels over a white exercise thumbnail would be 2.05:1.
**Goal:** The glass recipe of section 3, tuned so labels pass 4.5:1 over the worst background (pure
white), with a solid fallback.
**Priority:** P1

### Acceptance criteria
- [ ] Given a browser with `backdrop-filter` (or `-webkit-backdrop-filter`) support, when the tab
  bar shows on mobile, then its background is `--glass` (`rgba(28,28,30,.92)`) with
  `blur(24px) saturate(180%)`, and content scrolling under it is visibly blurred.
- [ ] Given a list with white thumbnails scrolled so a thumbnail sits right under the tab bar, when
  measured, then inactive labels (`--dim`) are at least 4.5:1 (expected 4.84), the active label
  (`--acc-text`) at least 4.5:1 (expected 4.79) and white at least 13:1.
- [ ] Given no `backdrop-filter` support (`@supports` false) or
  `prefers-reduced-transparency: reduce`, when the bar shows, then its background is solid
  `--surface` and nothing behind it shows through.
- [ ] Given the bar, when read, then: fixed 16 px from left and right, bottom
  `max(16px, env(safe-area-inset-bottom))`, 4 px padding, radius 999, shadow
  `0 8px 24px rgba(0,0,0,.5)` plus inner `0 0 0 1px rgba(255,255,255,.08)`; items at least 52 px
  high, icon 24, label 12/600.
- [ ] Given the active tab, when shown, then it has `--acc-text` text, a `rgba(255,255,255,.10)`
  pill behind it and `aria-current="page"` (not colour alone); inactive tabs are `--dim`. Switching
  tabs changes colour/background in 150 ms, no movement.
- [ ] Given a mouse (`hover:hover`), when I hover an inactive tab, then it shows `--surface`
  background and `--fg` text.
- [ ] Given a workout in progress, when the mini-bar shows on mobile, then it uses the same glass
  recipe and fallback, sits 12 px above the tab bar, and its texts meet the same ratios over a white
  thumbnail.
- [ ] Given the last item of any list, when I scroll to the end, then it is fully visible above the
  tab bar (and above the mini-bar when shown) and the home-indicator area.
- [ ] Given >= 900 px, when the sidebar shows, then it is solid `--bg` with a hairline, no glass, and
  the mini-bar in it is solid `--surface`.
- [ ] Given the alpha value, when read in `style.css`, then a comment says not to lower it below .92
  without re-running the contrast table.

### Out of scope
- Glass on headers, sheets or menus. Changing the tab set or routes.

### Notes
Depends on T25 (merge after it). Files: `style.css`, `main.tsx` (class names only).

---

## T27. Unify cards, lists, headers, menus and sheets, add exit animations and a dismissible banner

**Problem:** There are three list patterns, two section title styles, two card paddings and three
header sizes; menus and sheets vanish instantly when closed; and the "Add to Home Screen" banner sits
on top of every page in a Safari tab with no way to hide it.
**Goal:** The shared components of section 4 in `ui.tsx` / `style.css`, motion of section 5 with
exits, and the banner rules. Screens adopt them in T28-T32.
**Priority:** P0 (blocks T28-T32)

### Acceptance criteria
- [ ] Given `style.css`, when read, then there is one `.card` (`--surface`, radius 12, padding 16,
  12 px gap, no shadow), one list row (padding 12 0, `--line` hairline, min-height 64) and one
  section title (20/600); the old duplicates (`.prow`, the second section style) are gone or aliased
  until T28-T32 remove their last use.
- [ ] Given `Header`, when used, then it has two forms only: large title 28/700 (-0.02em) for the 3
  tabs, and a 3-slot bar with a 17/600 centred title for workout, sheets and editor.
- [ ] Given `StatBlock`, when rendered, then the label is 13 px `--dim` above a 20/600 value with
  `tabular-nums`.
- [ ] Given a `Menu`, when shown, then it is `--surface-2`, radius 12, with shadow, items 44 px high,
  destructive items in `--bad-text`.
- [ ] Given motion, when a sheet opens on mobile, then it slides up in 220 ms with `--ease-out`;
  a desktop dialog fades and rises 8 px in 180 ms; a menu fades and moves 4 px in 150 ms.
- [ ] Given a sheet, menu or desktop dialog, when it closes (button, Escape, backdrop or picking an
  item), then it plays a 120 ms `ease-in` exit (reverse of its entrance, opacity + transform only)
  and only then is removed from the page.
- [ ] Given an exit is playing, when I tap again or the result of the action re-renders the page,
  then nothing is applied twice (e.g. a picked exercise is added once) and focus returns to the
  opener after the exit as today (T21).
- [ ] Given `prefers-reduced-motion: reduce`, when a sheet, menu or dialog opens or closes, then it
  only fades (100 ms max) or appears/disappears at once; nothing slides or rises.
- [ ] Given the app in a Safari tab (not standalone), when a page opens, then the "Add to Home
  Screen" banner shows in `--warn-bg` / `--warn-fg` at 14 px (11.86:1) with a close button
  (`aria-label="Dismiss"`, 44 x 44 px).
- [ ] Given I dismiss the banner, when I change page or reload in the same tab, then it stays hidden;
  when I open the app in a new tab or after closing the browser, then it shows again
  (`sessionStorage`).
- [ ] Given the installed app (standalone), when any page opens, then the banner never shows.
- [ ] Given the update banner ("new version"), when relevant, then it still shows and is not
  affected by the dismiss.
- [ ] Given `EmptyState`, when rendered, then icon 40, title 17/600, one dim line, one primary
  action.

### Out of scope
- Applying the new classes inside each screen (T28-T32). Dismissing the banner forever. Changing the
  sheet / dialog structure or focus trap from T21.

### Notes
Depends on T26 (shared `style.css`, `main.tsx` for the banner). The exit needs a short unmount delay
in `Sheet` / `Menu`; keep it inside `ui.tsx` so screens do not change. Covers decisions 2 and 3.

---

## T28. Apply the redesign to the active workout screen

**Problem:** The workout screen mixes button styles (Discard looks like a card, "+ Add Set" is a dark
block), the stats strip has a heavy sticky block, and done sets use a gradient hack.
**Goal:** Section 6 "workout.tsx" with the shared pieces from T25-T27.
**Priority:** P1

### Acceptance criteria
- [ ] Given the workout, when shown, then the top bar and stats strip stay as today, and the strip is
  separated by a `--line` hairline instead of a solid block shadow.
- [ ] Given the bottom of the list, when shown, then "+ Add Exercise" is the only primary button and
  "Discard Workout" is red `--bad-text` text on transparent; Finish stays only in the top bar.
- [ ] Given a set row, when shown, then it uses the grid `44 / 1fr / 56 / 56 / 44`; a done row has the
  solid `--done` background and a `--ok` check button with a black glyph (10.39:1); dim PREVIOUS text
  on it is at least 4.5:1.
- [ ] Given "+ Add Set", when shown, then it is a `.ghost` button (`--acc-text` on transparent).
- [ ] Given Duration, Volume and Sets, when they tick, then digits do not shift width
  (`tabular-nums`) and the timer only changes text (no animation every second).
- [ ] Given ticking a set, when tapped, then the check colour changes in 150 ms and nothing else
  moves.
- [ ] Given the swipe-to-delete row, when dragged and released, then it still works and settles with
  `transform .15s var(--ease-out)` (none under reduced motion).

### Out of scope
- New features (rest timer, notes). Changing workout logic or the T6 swipe behaviour.

### Notes
Depends on T27. File: `workout.tsx` plus its CSS block.

---

## T29. Apply the redesign to Home and the workout detail

**Problem:** Home cards use their own `wcard` style (10 px padding, own sizes) and the detail view
has an inline grid style.
**Goal:** Section 6 "history.tsx".
**Priority:** P1

### Acceptance criteria
- [ ] Given Home, when workouts load, then each workout is the shared `.card` (16 px padding): title
  20/700, date 14 px `--dim`, stats row with 24 px gap (StatBlock), at most 3 exercises, then
  "See N more exercises" in dim.
- [ ] Given the workout detail, when shown, then set rows use the same grid class as T28 and
  `history.tsx` has no inline `grid-template-columns` style.
- [ ] Given notice cards (backup due, sync not synced since), when shown, then they use the shared
  card and token colours (`--warn` for the overdue mark).
- [ ] Given 600 seeded workouts, when I scroll Home, then it stays smooth (`content-visibility` kept).
- [ ] Given a card, when tapped, focused + Enter, or hovered with a mouse, then it behaves as today
  (T11, T20).

### Out of scope
- New Home content or stats.

### Notes
Depends on T27. File: `history.tsx` plus its CSS block.

---

## T30. Apply the redesign to the routine list and editor

**Problem:** Routine cards and section titles use the older mixed styles.
**Goal:** Section 6 "routines.tsx".
**Priority:** P1

### Acceptance criteria
- [ ] Given the Workout tab, when shown, then each routine is a `.card` with title 17/700, one dim line
  with the exercise names ending in an ellipsis, and a full-width primary "Start Routine" (white on
  `--acc`, 5.01:1).
- [ ] Given section titles ("Routines", "My Routines (N)"), when shown, then they use the single
  20/600 style.
- [ ] Given the editor, when shown, then the title is the underline field from T25 and set rows use
  the grid from T28.
- [ ] Given >= 1280 px, when shown, then routine cards are still in 2 columns (T20).

### Out of scope
- Reordering, folders, behaviour changes.

### Notes
Depends on T27. File: `routines.tsx` plus its CSS block.

---

## T31. Apply the redesign to the Exercises screen and the picker

**Problem:** Exercise rows and the search / filter fields use older styles; the filter `select` has no
visible border.
**Goal:** Section 6 "exercises.tsx".
**Priority:** P1

### Acceptance criteria
- [ ] Given the picker and the Exercises screen, when shown, then rows are the shared hairline list row
  with a 40 px avatar, name and muscle in dim.
- [ ] Given the search field and the muscle `select`, when shown, then they use the T25 input style
  with a `--line-strong` border (3.36:1 on `--surface-2`) and the outline focus.
- [ ] Given an initial avatar (no photo or image), when shown, then it is white on `--avatar`
  (5.07:1).
- [ ] Given `exercises.tsx`, when read, then the 2 existing inline `style={{` uses are replaced by
  classes, unless one sets a dynamic value (e.g. size); say which in the PR.
- [ ] Given tap-to-zoom on an avatar and one-tap pick, when used, then they work as today.

### Out of scope
- New filters, exercise detail.

### Notes
Depends on T27. File: `exercises.tsx` plus its CSS block. The picker sheet's exit animation comes from
T27; picking must add the exercise once.

---

## T32. Apply the redesign to Profile, Settings and Login

**Problem:** Profile, Settings and Login use older card and button styles; Sign out is styled as a
card-coloured button.
**Goal:** Section 6 "profile.tsx / settings.tsx / login.tsx".
**Priority:** P1

### Acceptance criteria
- [ ] Given Profile, when shown, then the stats card shows 4 StatBlocks in 2 columns, then the
  account / sync card, then the two tiles (Exercises, Backup), all using the shared card.
- [ ] Given Sign out (Profile and Settings), when shown, then it is `--bad-text` text on transparent.
- [ ] Given the Backup tile with an overdue backup, when shown, then the warning uses `--warn`
  (8.28:1 on `--surface`) plus text, not colour alone.
- [ ] Given the sync status (T19) in Profile, Settings and the desktop sidebar, when shown in each
  state, then its colours come from tokens and its text is at least 4.5:1.
- [ ] Given Login, when shown on mobile and on the desktop card, then fields use the T25 input style
  and the layout is unchanged.

### Out of scope
- Changing sign-in, sync or backup behaviour.

### Notes
Depends on T27 and T19. Files: `profile.tsx`, `settings.tsx`, `login.tsx` plus their CSS block.

---

## T33. Verify contrast, focus, motion and glass across the redesign

**Problem:** Contrast and transparency issues only show with real backgrounds, devices and settings,
and token values can drift in later tasks.
**Goal:** One verification pass, plus a check that keeps the contrast table honest.
**Priority:** P1

### Acceptance criteria
- [ ] Given a small contrast check (a node script or a case in `npm test`, developer's call; no new
  dependency), when run, then it reads the token values from `style.css` `:root`, computes every
  pair in the section 7 table (including glass .92 over white for `--dim`, `--acc-text`, `--fg`) and
  fails if any pair is below its threshold. It passes.
- [ ] Given every screen, when I Tab through with a keyboard, then every control shows the 2 px
  `--acc-text` focus ring (7.42:1 on `--bg`) and nothing moves on focus.
- [ ] Given 320 px width and the largest iOS text size, when I view each screen, then nothing is cut
  off and targets are at least 44 x 44 px.
- [ ] Given >= 900 px, when I view each screen and dialog, then the sidebar and dialogs match
  sections 3 and 4.
- [ ] Given `prefers-reduced-motion: reduce` (macOS / iOS setting), when I open and close a sheet, a
  menu and a dialog, press buttons and swipe a set, then nothing slides, rises or scales.
- [ ] Given the tab bar and mini-bar over white thumbnails, when checked on a real iPhone, then labels
  are readable; with `backdrop-filter` disabled (DevTools or an old browser) and with "Reduce
  transparency" on, the bars are solid `--surface`.
- [ ] Given a real iPhone (installed app), when used, then there is no status-bar band, no tap flash,
  press feedback is visible, and sheets/menus play their exit.
- [ ] Given a Safari tab, when I dismiss the install banner and reload, then it stays hidden; in a new
  tab it shows again.
- [ ] `npm test` and `npm run build` pass. Small issues are fixed here; bigger ones become new tasks.

### Out of scope
- New features or new visual changes.

### Notes
Depends on T24-T32.

# Redesign tasks

Source: `docs/designs/spec.md` (style and layout reference only) plus the user's decisions
(2026-12-16). Every task keeps the data model as is: **no schema change, no backup version bump**.
Status: proposed, not yet approved as GitHub issues.

## User decisions that apply to every task
- Take layout, colours and structure only. No Hevy logo, names or social / paid / sensor items
  (feed social parts, likes, PRO, Discover, followers, bpm, watch).
- 3 tabs: Home (`#/history`), Workout (`#/routines`), Profile (`#/profile`, new). Exercises
  (`#/exercises`) and Settings (`#/settings`) live under Profile. Every existing hash route keeps working.
- Not built: rest timer, Note, Records, statistics / charts / calendar / measures, folders,
  Explore, equipment filter, custom +/- keypad, reps-only exercise type (always kg + reps),
  title dropdowns, the "Settings" button on the empty workout, Home search.
- Picker: one tap adds the exercise and closes.
- Delete a set: swipe left, plus an accessible menu alternative.

## Order and parallel work

| Wave | Tasks (parallel inside a wave) | Main files |
|---|---|---|
| 1 | T1, T2 | T1 `style.css`, new `ui.tsx`, `Thumb` in `exercises.tsx` / T2 `logic.ts`, `logic.test.ts` |
| 2 | T3, T5, T7, T9, T11 | T3 `main.tsx`, new `profile.tsx`, `settings.tsx` / T5 `workout.tsx` / T7 `exercises.tsx` (Picker) / T9 `routines.tsx` (List) / T11 `history.tsx` |
| 3 | T4, T6, T8 | T4 `main.tsx` / T6 `workout.tsx` (+ `ui.tsx`) / T8 `exercises.tsx` (Exercises screen) |
| 4 | T10 | `routines.tsx` (Editor) |
| 5 | T12 | none (verification pass) |

Dependencies: T3, T5, T7, T9, T11 need T1 (and T2 where noted). T4 needs T3. T6 needs T5.
T8 needs T7. T10 needs T9 and T6 (reuses the swipe-to-delete set row). T12 needs everything.
Each wave-2 task touches a different file, so they can be built in parallel and merged without conflicts.

Shared acceptance criteria for every UI task (from spec section 7, checked per screen touched):
- [ ] Every interactive element shows a visible focus ring (2 px `--acc-text`, 2 px offset) when reached by keyboard.
- [ ] Every icon-only control has an accessible name (`aria-label`).
- [ ] Text contrast is at least 4.5:1 (3:1 for 18 px bold and larger) on `--bg` and `--card`.
- [ ] At 320 px width and the largest text size nothing is cut off; touch targets are at least 44 x 44 px.
- [ ] Long exercise / routine names wrap or end in an ellipsis and never push buttons off screen.
- [ ] Nothing from the "not built" list above appears.

---

## T1. Add design tokens, base styles and shared UI components

**Problem:** The app uses an older dark palette, small titles, square thumbnails and ad-hoc buttons; every redesigned screen needs the same building blocks.
**Goal:** One set of tokens and small shared components that every later task reuses, with no screen redesigned yet.
**Priority:** P0 (blocks all UI tasks)

### Acceptance criteria
- [ ] Given `style.css`, when I read `:root`, then the tokens from spec 2 exist with these values: `--bg #000`, `--card #1c1c1e`, `--card-2 #2c2c2e`, `--line #2a2a2c`, `--fg #fff`, `--dim #8e8e93`, `--acc #0a84ff`, `--acc-text #409cff`, `--bad #ff453a`, `--ok #30d158`.
- [ ] Given any existing screen, when I open it after this task, then it still works and only looks different (new colours, 16 px side padding, 12 px radius on cards and buttons).
- [ ] Given the buttons, when rendered, then primary = `--acc` fill, 17 px semibold label, at least 48 px high; secondary = `--card` fill; danger = `--card` fill with `--bad` text.
- [ ] Given `src/ui.tsx`, when used by a screen, then it offers: `Icon` (inline SVG, `currentColor`, 24 px: home, dumbbell, person, plus, search, gear, chevron-down, chevron-up, chevron-left, trash, check, more, clipboard), `Header` (large title for tabs, or left / title / right slots), `RoundButton` (44 px circle, requires `aria-label`), `PillAction` (disabled = grey, still visible), `StatBlock` (13 px dim label over 20 px value), `EmptyState` (dumbbell icon, title, text, optional button), `Menu` (kebab button that opens a small list of actions) and `Sheet` (full-screen layer above everything, including the tab bar).
- [ ] Given a `Menu`, when I open it with touch or keyboard, then its items are buttons that can be reached with Tab, Escape or tapping outside closes it, and focus returns to the kebab.
- [ ] Given a `Sheet`, when open, then it covers the tab bar and banners, respects the top safe area, and the page behind does not scroll.
- [ ] Given `Thumb`, when rendered, then it is round (50%) and accepts a size (40 / 44 / 56 px, default 40); the photo / bundled image / initial fallback and tap-to-zoom keep working.
- [ ] Given `prefers-reduced-motion: reduce`, when a sheet or menu opens, then there is no slide or fade; otherwise transitions last 150-200 ms.
- [ ] Given focus, when I Tab through any screen, then each control shows the focus ring.

### Out of scope
- Redesigning any screen layout (T3-T11). `Chip` component (the muscle filter uses a native `select`). Light theme. Web fonts. Glass / blur on the tab bar.

### Notes
No dependencies. No new npm dependency (no icon library).

---

## T2. Add pure helpers for stats, formatting, recents and weekly summary

**Problem:** The new screens show Volume, Sets, live duration, relative dates, recent exercises and a weekly summary; none of these are computed today.
**Goal:** Pure, tested functions in `logic.ts` so UI tasks only display results.
**Priority:** P0 (blocks T3, T4, T5, T6, T7, T11)

### Acceptance criteria
- [ ] Given a finished workout or an active one, when I compute volume, then it is the sum of kg x reps of done sets only (for an active workout only ticked sets count; empty / invalid strings count as 0).
- [ ] Given the same, when I compute the set count, then it counts done sets only.
- [ ] Given a live duration in ms, when formatted, then it reads `6s`, `59s`, `12m`, `1h 05m`.
- [ ] Given a finished workout's duration, when formatted for a card, then it reads like `45min`, `1h 10min`.
- [ ] Given a volume, when formatted, then it uses a locale thousands separator and ` kg` (e.g. `4.311 kg` in es-ES).
- [ ] Given a date less than 7 days ago, when formatted, then it is relative ("today", "yesterday", "5 days ago"); otherwise a locale date.
- [ ] Given workouts newest first, when I ask for recent exercises, then I get distinct exercise ids in most-recent-use order, up to a limit (default 10).
- [ ] Given workouts and "now", when I ask for the week summary, then I get workouts this week, total time this week and volume this week (week starts Monday, local time), plus the total workout count.
- [ ] Given the previous sets for one exercise added mid-workout, when needed, then the existing `collectLast` is reused (no duplicate function).
- [ ] `npm test` passes with new tests covering each case above, including empty input.

### Out of scope
- Any UI. Records / PRs. Any storage or schema change.

### Notes
No dependencies; parallel with T1. Only `src/logic.ts` and `src/logic.test.ts`.

---

## T3. Switch to 3 floating tabs and add the Profile screen

**Problem:** There are 4 tabs; the redesign has 3 (Home, Workout, Profile) and Exercises / Settings must still be reachable.
**Goal:** New tab bar, `#/profile` with a summary and access tiles, Settings with a back header.
**Priority:** P0

### Acceptance criteria
- [ ] Given the app is open, when I look at the bottom, then there are exactly 3 tabs (Home, Workout, Profile), icon over a 12 px label, in a floating pill 16 px from the sides and `max(16px, safe-area-bottom)` from the bottom; the active tab is highlighted and has `aria-current="page"`.
- [ ] Given `#/exercises` or `#/settings`, when shown, then the Profile tab is the active one.
- [ ] Given the active workout (`#/workout`) or the routine editor (`#/routines/:id`), when shown, then the tab bar is hidden.
- [ ] Given the tab bar is visible, when I scroll to the end of any list, then the last item is not hidden behind it.
- [ ] Given every old route (`#/history`, `#/history/:id`, `#/routines`, `#/routines/:id`, `#/workout`, `#/exercises`, `#/settings`) and an empty hash, when opened, then each shows the same screen as before; an empty hash shows Home.
- [ ] Given `#/profile`, when it opens, then I see the title "Profile", a gear button (`aria-label="Settings"`) that opens Settings, a summary card (total workouts, workouts this week, time this week, volume this week) and two tiles: Exercises (opens `#/exercises`) and Backup (opens `#/settings`, shows the last export date in dim text, and a warning colour when a backup is overdue per `backupDue`).
- [ ] Given no workouts, when Profile opens, then the numbers show 0 and nothing breaks.
- [ ] Given Settings, when it opens, then it has a header with a back chevron (`aria-label="Back"`) to `#/profile`.
- [ ] Given Profile, when shown, then there is no username, avatar, followers, chart, "profile finished" banner, Statistics / Measures / Calendar tile.
- [ ] Given a workout is open and I am not on `#/workout`, when I look, then the existing "Workout in progress" banner still works (replaced in T4).

### Out of scope
- Mini-bar (T4). Exercises screen header and layout (T8). Charts.

### Notes
Depends on T1, T2. Files: `main.tsx`, new `profile.tsx`, `settings.tsx`.

---

## T4. Replace the workout banner with a floating mini-bar

**Problem:** The yellow "Workout in progress" banner takes the top of every screen and gives no information.
**Goal:** A compact bar above the tab bar to return to or discard the open workout.
**Priority:** P1

### Acceptance criteria
- [ ] Given a workout in progress, when I am on any screen other than `#/workout`, then a pill shows above the tab bar with a green dot, "Workout", the live elapsed time (ticks every second, T2 format) and "N exercises" or "No exercise".
- [ ] Given the mini-bar, when I tap it (outside the trash), then `#/workout` opens.
- [ ] Given the mini-bar, when I tap the red trash (`aria-label="Discard workout"`), then I am asked to confirm; on confirm the workout is deleted and the bar disappears; on cancel nothing changes.
- [ ] Given no workout in progress, when on any screen, then there is no mini-bar.
- [ ] Given the mini-bar and the tab bar, when I scroll to the end of a list, then neither hides the last item nor the home-indicator safe area.
- [ ] Given the yellow "Workout in progress" banner, when the app runs, then it no longer exists; the add-to-home-screen and update banners still show when relevant.
- [ ] Given I close the app mid-workout, when I reopen it, then `#/workout` opens as before.

### Out of scope
- Muscle-map or any other stat in the bar.

### Notes
Depends on T3 (same file `main.tsx`). Live time must not re-render the whole app each second (only the bar).

---

## T5. Redesign the active workout screen (top bar, live stats, empty state)

**Problem:** The workout screen has a plain title and Finish / Discard at the bottom, no live feedback and no way to leave it without finishing.
**Goal:** Top bar with minimise / title / Finish, live Duration / Volume / Sets, Hevy-like exercise blocks.
**Priority:** P1

### Acceptance criteria
- [ ] Given I start an empty workout, when the screen opens, then I see a sticky top bar (round chevron-down `aria-label="Minimise workout"`, title, blue "Finish" pill), a sticky strip with Duration (blue, counting up every second), Volume and Sets, and the empty state: dumbbell icon, "Get started", "Add an exercise to start your workout", primary "+ Add Exercise" and a full-width red "Discard Workout" (no "Settings" button).
- [ ] Given a workout from a routine, when it opens, then the title is the routine name; for an empty workout the title is "Log Workout".
- [ ] Given a workout, when I tick or untick a set, then Volume and Sets change at once and the change is saved to IndexedDB at once.
- [ ] Given a workout with 0 ticked sets, when I tap Finish, then the existing message shows in `--bad` under the stats strip and nothing is saved.
- [ ] Given I tap minimise, when it runs, then Home opens and the workout stays open (reachable from the banner / mini-bar).
- [ ] Given an exercise block, when shown, then it has a 40 px round avatar, the name in `--acc-text` 17 px bold, and a kebab menu with "Remove exercise" (replaces the red x).
- [ ] Given the set table, when shown, then it has a header SET / KG / REPS / check; the set number sits in a rounded box; KG and REPS inputs keep the iOS number keypads (`inputMode`); the check is 44 px, and a done set has `--ok` fill and a tinted row; the focused input has a 2 px `--acc` border.
- [ ] Given "+ Add Set", when tapped, then a set is added copying the previous set (as today).
- [ ] Given exercises in the workout, when I scroll to the end, then I see "+ Add Exercise" (primary) and "Discard Workout" (danger); Finish is only in the top bar.
- [ ] Given "+ Add Exercise", when tapped, then the Picker opens (as a sheet once T7 is merged); picking adds the exercise and closes it.
- [ ] Given Discard, when tapped, then the existing confirm is shown.

### Out of scope
- PREVIOUS column and set deletion changes (T6). Rest timer, Note, clock icon, muscle map, custom keypad, reps-only exercises.

### Notes
Depends on T1, T2. File: `workout.tsx` only. Keep the `−` delete button on each set until T6 replaces it. The Picker keeps its current props, so T5 and T7 do not depend on each other.

---

## T6. Add the PREVIOUS column and swipe-to-delete sets in the workout

**Problem:** At the gym you need to see what you lifted last time; and the `−` button on every set clutters the row and is easy to hit by mistake.
**Goal:** Show last time's set next to each set; delete a set by swiping left or from a menu.
**Priority:** P1

### Acceptance criteria
- [ ] Given an exercise I did in an earlier finished workout, when it is in the active workout (from a routine or added mid-workout), then the PREVIOUS column shows that workout's set at the same position in dim text as `20 kg x 8`; when there is no set at that position or no history, it shows `-`.
- [ ] Given a set row, when I swipe it left, then a red "Delete" action appears; tapping it removes the set; swiping back or tapping elsewhere hides it.
- [ ] Given a set row, when I tap the set number (a button with `aria-label="Set N options"`), then a menu opens with "Delete set", which removes that set (works with keyboard and VoiceOver, no swipe needed).
- [ ] Given the old `−` button, when the task is done, then it no longer exists.
- [ ] Given I delete a set, when I reopen the app, then the deletion is kept (saved at once).
- [ ] Given vertical scrolling over set rows, when I scroll, then no set is deleted by accident (a swipe needs a clear horizontal move).
- [ ] Given a backup made before the change, when imported, then everything loads (no schema change; any "previous" data lives only in the active workout or is computed).

### Out of scope
- Set types (warm-up, drop set). Deleting sets in history detail. Tap PREVIOUS to copy it into the set (add later if wanted).

### Notes
Depends on T5. The swipe row should be a small shared component in `ui.tsx` so T10 reuses it. Decision taken (not in the spec): the menu alternative opens from the set number, as Hevy does; flag if the user prefers the exercise kebab ("Remove last set").

---

## T7. Turn the exercise picker into a full-screen sheet with recents and muscle filter

**Problem:** The picker expands inline inside the page, shows one flat A-Z list and only searches by name.
**Goal:** "Add Exercise" sheet with search, muscle filter, Recent Exercises and Create.
**Priority:** P1

### Acceptance criteria
- [ ] Given I tap "+ Add Exercise" (workout or routine), when the sheet opens, then I see "Cancel" (left), "Add Exercise" (title), "Create" (right), a 44 px search field with a magnifier, a muscle filter ("All Muscles" + the `MUSCLES` list, native select), a "Recent Exercises" section and then "All Exercises" A-Z; the keyboard is not opened automatically.
- [ ] Given I have finished workouts, when the sheet opens, then "Recent Exercises" lists up to 10 exercises in most-recent-use order (deleted exercises skipped); with no history, the section is not shown.
- [ ] Given I type in search or choose a muscle, when the list updates, then both sections are filtered by name and muscle together.
- [ ] Given a row, when shown, then it has a 56 px round avatar, the name (17 px) and the muscle in dim; rows are separated by hairlines, not cards; there is no (i) button.
- [ ] Given a row, when I tap it, then the exercise is added and the sheet closes (one tap); tapping the avatar still zooms the image instead.
- [ ] Given a search with no match, when the list is empty, then I see "No exercises match 'xxx'" and a "Create exercise" button.
- [ ] Given "Create" (or "Create exercise"), when I fill name and muscle and save, then the exercise is created with the existing rules (name required, no duplicate names), added to the workout / routine, and the sheet closes; the search text is used as the starting name.
- [ ] Given "Cancel", when tapped, then the sheet closes and nothing is added.
- [ ] Given the sheet is open, when shown, then the tab bar and mini-bar are covered.

### Out of scope
- Multi-select, equipment filter, exercise info screen, autofocus.

### Notes
Depends on T1, T2 (recents). File: `exercises.tsx` (Picker). Keep the `onPick` / `onCancel` props so workout and routine code do not change. Reuse the existing create form logic from `Exercises` rather than a second copy.

---

## T8. Redesign the Exercises screen with a back header and row menus

**Problem:** Each row has up to 4 buttons, which do not fit with bigger avatars, and after T3 the screen sits under Profile with no way back except the tab.
**Goal:** Clean rows with one kebab menu and a header with back to Profile.
**Priority:** P2

### Acceptance criteria
- [ ] Given `#/exercises`, when it opens, then the header has a back chevron (`aria-label="Back"`) to `#/profile`, the title "Exercises" and a "New" action.
- [ ] Given a row, when shown, then it has a 56 px round avatar, name, muscle in dim and one kebab (`aria-label="Options for <name>"`).
- [ ] Given the kebab, when opened, then it offers "Photo", "Remove photo" (only when I have a photo), "Edit" and "Delete" (only for custom exercises); each does what the old buttons did (including the delete warning with usage counts).
- [ ] Given search, when I type, then the list filters as today.
- [ ] Given an empty search result, when shown, then I see "No exercises match 'xxx'".

### Out of scope
- Muscle filter on this screen, exercise detail or stats.

### Notes
Depends on T7 (same file) and T1.

---

## T9. Redesign the Workout tab (routine list)

**Problem:** The routine list shows only names and counts, with Edit / Start buttons squeezed in each row, and delete is buried in the editor.
**Goal:** Hevy-like Workout tab: Start Empty Workout, New Routine and routine cards with a menu.
**Priority:** P1

### Acceptance criteria
- [ ] Given the Workout tab, when it loads, then I see the large title "Workout" (no dropdown, no PRO), a full-width secondary "+ Start Empty Workout", a "Routines" section with a full-width "New Routine" button (clipboard icon) and a "My Routines (N)" heading.
- [ ] Given a routine, when shown, then it is a card with the name (17 px bold, may wrap to 2 lines), a 44 px kebab (`aria-label="Options for <name>"`), the exercise names joined by ", " on one dim line ending in an ellipsis, and a full-width primary "Start Routine".
- [ ] Given a routine whose exercise was deleted, when shown, then that exercise is skipped in the names line.
- [ ] Given the kebab, when opened, then it offers "Edit" (opens `#/routines/:id`) and "Delete" (asks to confirm; on confirm the routine disappears from the list; past workouts are not affected).
- [ ] Given "Start Routine" or "Start Empty Workout", when tapped, then it behaves as today (or returns to the workout already in progress).
- [ ] Given no routines, when the tab loads, then I see the empty state "No routines yet" with a "New Routine" button.

### Out of scope
- Folders, Explore, collapsing "My Routines", reordering routines.

### Notes
Depends on T1. File: `routines.tsx` (List only), so it can run in parallel with T3, T5, T7, T11.

---

## T10. Turn the routine editor into a "Create / Edit Routine" sheet

**Problem:** The editor is a plain page; Cancel silently loses changes; an empty name only fails on Save.
**Goal:** Full-screen editor like the mockup, with a guarded Cancel and the same exercise blocks as the workout.
**Priority:** P1

### Acceptance criteria
- [ ] Given `#/routines/new`, when it opens, then the header shows "Cancel" (left), "Create Routine" (title) and "Save" (right), a big "Routine title" input (24 px, underline only, focused) and the empty state "Get started by adding an exercise to your routine." with "+ Add exercise"; the tab bar is hidden.
- [ ] Given `#/routines/:id`, when it opens, then the title is "Edit Routine" and the header has a kebab with "Delete routine" (asks to confirm, as today).
- [ ] Given the title is empty (or only spaces), when I look at Save, then it is disabled (grey, still visible); when I type a title it becomes enabled and saves; the "Name is required" message is gone.
- [ ] Given unsaved changes (name, exercises, sets, order), when I tap Cancel, then I am asked "Discard changes?"; with no changes it closes at once.
- [ ] Given an exercise in the routine, when shown, then it has a round avatar, the name and a kebab with "Move up", "Move down" (hidden or disabled at the ends) and "Remove"; sets show SET / KG / REPS and "+ Add Set".
- [ ] Given a set, when I swipe it left or use the set number menu, then I can delete it (same component as T6).
- [ ] Given Save, when tapped with a title, then the routine is saved as today and I return to the Workout tab.

### Out of scope
- Drag-and-drop reordering, PREVIOUS column in the editor, notes, rest times.

### Notes
Depends on T9 (same file) and T6 (shared set row). The browser / iOS back gesture is not guarded (only Cancel); say if that matters.

---

## T11. Redesign Home as workout cards and restyle the workout detail

**Problem:** History rows show only title, date, minutes and count; nothing about what was done.
**Goal:** Feed-style cards with key stats and the first exercises, for one user.
**Priority:** P1

### Acceptance criteria
- [ ] Given saved workouts, when Home loads, then I see the large title "Home" and each workout as a card: title (20 px bold), relative date in dim, stats Time / Volume / Sets (T2 formats), and the first 3 exercises as 56 px round avatar + "N sets Name"; "See N more exercises" in dim only when there are more than 3.
- [ ] Given a card, when I tap anywhere on it (except an avatar, which zooms), then the workout detail opens.
- [ ] Given a backup is overdue (7 days), when Home loads, then a notice card on top shows the message, "Export now" (to Settings) and "Dismiss".
- [ ] Given no workouts, when Home loads, then I see the empty state "No workouts yet", "Start a workout from the Workout tab" and a button to `#/routines`.
- [ ] Given more than 50 workouts, when I reach the end, then "Load more" (full-width secondary) loads the next 50 as today.
- [ ] Given Home, when shown, then there is no "Start empty workout" button, no bell, no search, no likes / comments / share, no Records, no bpm, no suggested athletes.
- [ ] Given the workout detail, when it opens, then it has a header with a back chevron (to Home), the title and a kebab with "Delete" (confirm as today); I can still edit kg / reps and "Save changes".
- [ ] Given 600 seeded workouts (`seed(600)`), when Home loads and I scroll, then it stays smooth (keep `content-visibility` on cards).

### Out of scope
- Home search, title dropdown, social elements, adding / deleting sets in the detail.

### Notes
Depends on T1, T2. File: `history.tsx` only.

---

## T12. Verify accessibility, layout and data safety across the redesign

**Problem:** The cross-screen criteria from spec section 7 can only be checked once every screen is done.
**Goal:** One verification pass on a real iPhone (installed PWA) and desktop Safari / Chrome with a keyboard; fix small issues found or open follow-up tasks.
**Priority:** P1

### Acceptance criteria
- [ ] Given every screen, when I Tab through with an external keyboard, then every control has a visible focus ring and every icon-only control has an accessible name (VoiceOver reads it).
- [ ] Given every text / background pair, when measured, then contrast is at least 4.5:1 (3:1 for 18 px bold and larger).
- [ ] Given `prefers-reduced-motion: reduce`, when I open a sheet or menu, then there is no slide or fade.
- [ ] Given an iPhone with a home indicator, when the tab bar and the mini-bar show, then neither overlaps the last list item nor the safe area.
- [ ] Given a 320 px wide screen and the largest text size, when I view each screen, then nothing is cut off and set rows stay usable (inputs at least 44 px).
- [ ] Given very long exercise and routine names, when shown in cards, rows, the workout and the mini-bar, then they wrap or end in an ellipsis without pushing buttons out.
- [ ] Given a backup exported before the redesign, when imported, then everything loads; a new export still says `schemaVersion: 2`.
- [ ] Given airplane mode, when I use every screen, then everything works (no network requests, no web fonts).
- [ ] `npm test` and `npm run build` pass.

### Out of scope
- New features. Larger fixes become new tasks.

### Notes
Depends on T1-T11.

---
---

# Sync, account and responsive tasks

Source: the user's decisions (2026-12-19), `docs/product.md` (updated the same day) and the
designer's spec `docs/designs/responsive-auth-spec.md` (mockup `responsive-auth.html`; section 10
= UI acceptance criteria). Unlike T1-T12, these tasks **do change the data model** (IndexedDB
version 3).
Status: T13-T22 approved by the user (2026-12-19). T23 (keep-alive ping) added after that,
at the user's request.

## User decisions that apply to every task
- Backend: Supabase (Postgres + Auth + row-level security + Storage), Free tier, kept awake by a
  scheduled ping (T23).
- Local-first: IndexedDB stays the working copy; the app works offline and signed out. Sync runs
  in the background. The active workout (`active` store) is never synced.
- Login is optional and never a gate. Sign-in uses a **6-digit code sent by email** and typed into
  the app (on the installed iPhone app an email link opens Safari, not the app). **No Google**, no
  password, no sign-up screen: public sign-up is closed and the owner's user is created once in
  the Supabase dashboard.
- Signing out keeps the data on the device and only stops sync.
- First sign-in with data on both sides merges after a confirmation (sync rule below).
- JSON backup export / import stays, signed in or not. Importing a backup while signed in
  replaces the data on every device (imported rows get `updatedAt = now`; rows not in the backup
  become tombstones).
- The user pastes `supabase/schema.sql` into the Supabase SQL editor and adds the GitHub
  repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` themselves.

## Differences from the designer's spec (spec loses where it conflicts with the decisions above)
- Spec 7.2 items 2-3 (Google button, "or" divider), 5 (password), 7 (forgot password, sign-up
  toggle) and 9 (sign-up success panel) are **not built**. The spec 10 criteria about the sign-up
  toggle and password do not apply. T15 defines the code flow, reusing the spec's layout, value
  line, error line and states.
- Everything else in the spec applies as written.

## Sync rule (exact; T13, T16, T17 and T18 all follow it)
- Synced kinds: exercises (built-in and custom), routines, finished workouts, my photos. Each row
  is identified by kind + `id` and carries `updatedAt` (ms, set by the device that made the change)
  and `deleted` (tombstone).
- Every local create, edit or delete sets `updatedAt = Date.now()`. A delete is a tombstone row,
  never a removal, so it travels like an edit.
- For the same kind + id, the copy with the **higher `updatedAt` wins**, whether it is an edit or
  a tombstone. **On a tie the cloud copy wins.** The database enforces it: an upsert only changes
  a row when the incoming `updatedAt` is strictly higher.
- A row that exists on only one side is copied to the other. Merging never deletes anything
  except through a tombstone that is newer than the other copy.
- Rows that exist when IndexedDB upgrades to version 3 get `updatedAt = 0`, so any cloud copy of
  the same id wins. Built-in exercises have the same ids on every device, so they never duplicate.
- The first sign-in on a device uses the same rule; only the confirmation UI differs (T17).

## Order and parallel work

| Wave | Tasks (parallel inside a wave) | Main files |
|---|---|---|
| A | T13, T14, T20 | T13 new `supabase/schema.sql` / T14 `db.ts`, `logic.ts`, every `.tsx` that writes / T20 `main.tsx`, `style.css` |
| B | T15, T21, T23 | T15 new `src/sync.ts`, new `login.tsx`, `main.tsx`, `settings.tsx`, `profile.tsx`, `deploy.yml` / T21 `ui.tsx`, `style.css` / T23 new `.github/workflows/keepalive.yml` |
| C | T16 | `sync.ts`, `db.ts`, `logic.ts` |
| D | T17, T18, then T19 | T17 `sync.ts`, merge dialog / T18 `sync.ts`, `db.ts`, `exercises.tsx` / T19 `ui.tsx`, `settings.tsx`, `profile.tsx`, `main.tsx`, `history.tsx` |
| E | T22 | none (verification pass) |

Dependencies:
- T15 needs T13 and T20 (`#/login` hides the sidebar). T23 needs T13 and the repository variables.
- T16 needs T13, T14 and T15.
- T17, T18 and T19 need T16. T19 also needs T20 (sidebar footer) and goes after T17 (shared files).
- T21 needs T20 (shared `style.css`).
- T22 needs T13-T21 and T23.

T14 touches every screen file that writes, so merge it before other screen work.

---

## T13. Create the Supabase schema with per-user row-level security

**Problem:** There is nowhere outside the device to keep the data.
**Goal:** A versioned SQL file that creates the tables, security rules and photo bucket, which the user pastes into the SQL editor of their project.
**Priority:** P0 (blocks T15-T19, T23)

### Acceptance criteria
- [ ] Given `supabase/schema.sql`, when pasted into the SQL editor of an empty project, then it creates tables `exercises`, `routines`, `workouts` and `photos`, each with `user_id` (default `auth.uid()`), `id` (text), `data` (jsonb, the same object the app keeps in IndexedDB), `updated_at` (bigint, client ms), `deleted` (boolean) and `server_updated_at` (timestamptz, set by a trigger on every insert and update); primary key `(user_id, id)`; index on `(user_id, server_updated_at)`. Running it twice does not fail.
- [ ] Given RLS on every table, when queried, then select / insert / update / delete only touch rows where `user_id = auth.uid()`. With the publishable key and no session, every query returns 0 rows and every write fails.
- [ ] Given a cloud row with `updated_at` = 200, when an upsert arrives with `updated_at` 100 or 200, then the row does not change; with 201 it does (sync rule: strictly higher wins, enforced in the database).
- [ ] Given Storage, when the script runs, then a private bucket `photos` exists, and a signed-in user can only read and write objects under `<their user id>/`.
- [ ] Given Auth settings, when checked, then new sign-ups are disabled, email OTP is enabled with the email template sending the 6-digit code (`{{ .Token }}`), and the owner's user exists. These manual dashboard steps are a short checklist at the top of `schema.sql`.
- [ ] Given the `photos` table, when used, then `data` holds only metadata (Storage path), never the image.

### Out of scope
- App code. Realtime. Server functions. Multiple users or sharing.

### Notes
No dependency on app tasks. EU region recommended (the owner is in Spain). Tie rule: if the developer already wrote "reject only older" (`<`), change it to `<=` (cloud wins on a tie).

---

## T14. Add `updatedAt`, tombstones and a dirty flag to the local data layer

**Problem:** Sync needs to know what changed, when, and what was deleted. Today rows are overwritten and deleted in place from 13 call sites spread over the screens.
**Goal:** Every write goes through `db.ts`, stamps the row and keeps deletes as tombstones. No network yet.
**Priority:** P0 (blocks T16)

### Acceptance criteria
- [ ] Given IndexedDB version 2 with data, when the new version opens, then it upgrades to version 3 and every existing exercise, routine, workout and photo gets `updatedAt: 0`, `deleted: false` and is marked dirty (so a first sync uploads it, but a cloud copy of the same id wins).
- [ ] Given any save or delete in the app (exercise create / edit / delete, routine save / delete, workout finish / edit / delete, photo set / remove), when it runs, then it goes through a helper in `db.ts` that sets `updatedAt = Date.now()` and dirty. A delete keeps the row with `deleted: true` instead of removing it. No `.tsx` file calls `put` / `delete` on these stores directly any more.
- [ ] Given a tombstoned row, when any screen lists, counts or looks up data (Home, Profile stats, routines, exercises, picker recents, `usage`, PREVIOUS column), then the row does not appear.
- [ ] Given the `active` store, when the workout is edited, then nothing about it changes (no stamp, no dirty flag).
- [ ] Given export, when I back up, then tombstones and the dirty flag are not in the file; a v1 or v2 backup still imports.
- [ ] Given import, when it runs, then imported rows get `updatedAt = now` and dirty, and rows not in the backup become tombstones (so the import reaches other devices later).
- [ ] Given a 600-workout seed, when Home loads, then it is not noticeably slower than before.
- [ ] `npm test` passes, with tests for the pure parts (stamping, filtering tombstones, stripping backup fields).

### Out of scope
- Any network code (T15, T16). Purging old tombstones.

### Notes
No dependencies; runs in parallel with T13 and T20. Photo store values change from a plain data URL to a record; keep the in-memory `photos` map and the `'photos'` event working.

---

## T15. Add optional sign-in with a 6-digit email code

**Problem:** The app cannot tell whose data it is, so it cannot sync, and there is no way to use my data in a desktop browser.
**Goal:** A `#/login` screen with the spec 7 layout but a code flow, plus the Account cards in Profile and Settings (spec 7.4). The session survives reloads and offline starts.
**Priority:** P1

### Acceptance criteria
- [ ] Given `#/login` on mobile, when it opens, then it is a full-screen page with a back chevron (`aria-label="Back"`) and the title "Sign in", no tab bar, the spec 7.2 value line and an Email field (label above, `type=email`, `autocomplete=email`) with focus on it. On desktop (>= 900 px) it is the centred 400 px card from spec 7.2, with the sidebar hidden and "Back to app".
- [ ] Given a valid email, when I tap "Send code" (disabled until the email looks valid; Enter submits), then the screen shows "We sent a 6-digit code to a@b.com", a code field (`inputMode="numeric"`, `autocomplete="one-time-code"`), "Sign in" and "Use another email". While waiting, buttons show the loading label with `aria-busy`.
- [ ] Given a wrong or expired code, an email that is not the owner's account, or no connection, when I submit, then a generic error appears above the button and is announced (`role="alert"`). It never says whether an email exists, and no account is ever created. With no connection: "No connection. You can keep using the app without signing in."
- [ ] Given a successful sign-in, when it finishes, then I return to the page I came from (or Home).
- [ ] Given I am signed out, when I open Profile, then the Account card reads "Not signed in" with the spec's dim text and a "Sign in" button. Settings has the same Account card at the top. Every feature still works signed out.
- [ ] Given I am signed in, when I open the Account card, then I see my email (dim) and "Sign out" (danger). Sign out asks "Sign out? Data stays on this device." and local workouts, routines and photos remain.
- [ ] Given I am signed in, when I close and reopen the app (also with no network), then I am still signed in and the app opens with no delay or error.
- [ ] Given the app starts signed out, when it opens, then there is never a redirect to `#/login`.
- [ ] Given a build without `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`, when the app runs, then `#/login` and the Account cards are hidden and the app works as today. The deploy workflow reads both from the GitHub repository variables.
- [ ] Given the installed iPhone PWA, when I sign in, then the whole flow happens inside the app (no Safari hand-off).

### Out of scope
- Google, password, sign-up, magic link. Sync and status (T16, T19).

### Notes
Depends on T13 and T20. Adds `@supabase/supabase-js` (the only new dependency). Analyst: confirm it does not break the offline app shell, and check bundle size. The publishable key is public by design; RLS (T13) protects the data.

---

## T16. Build the background sync engine

**Problem:** Data entered on one device never reaches the others.
**Goal:** While signed in, local changes upload and remote changes download in the background, following the sync rule, without blocking the UI or losing local data.
**Priority:** P1

### Acceptance criteria
- [ ] Given I am signed in and online, when the app opens, comes back to the foreground, goes back online, or a few seconds after any local write, then a sync runs (only one at a time).
- [ ] Given dirty rows, when a sync runs, then they are upserted and marked clean only after the server confirms. On failure they stay dirty and retry on the next trigger.
- [ ] Given rows changed on the server since the last sync (by `server_updated_at`, one cursor per table in `meta`), when a sync pulls, then each is applied with the sync rule (higher `updatedAt` wins, tie = cloud wins). Pulls page through more than 1000 rows.
- [ ] Given a tombstone that wins, when applied, then the item disappears from every screen on this device.
- [ ] Given a sync changed local data, when it finishes, then the open screen refreshes (an event like `'photos'`) without losing what I am typing.
- [ ] Given a workout in progress, when a sync runs, then the `active` store is neither read nor written.
- [ ] Given no network or an unreachable Supabase, when a sync fails, then the app keeps working, no data is lost, and the state (offline / error, pending count, last success time) is exposed for T19.
- [ ] Given I am signed out, when the app runs, then no request goes to Supabase.
- [ ] `npm test` passes, with tests for the pure merge function: higher wins, a tie keeps the cloud copy, a newer tombstone beats an edit, a newer edit beats a tombstone, a row missing on one side is copied.

### Out of scope
- Realtime / server push. Field-level merge. First sign-in dialog (T17). Photos (T18). Status UI (T19).

### Notes
Depends on T13, T14 and T15. "Last write wins" uses device clocks; accepted for one user (see product Risks).

---

## T17. Merge the device's data with the account on first sign-in

**Problem:** The owner already has months of data on the iPhone. The first sign-in must neither lose nor duplicate it, and a second device must not wipe it.
**Goal:** The first sync on each device follows spec 7.3 and the sync rule.
**Priority:** P1

### Acceptance criteria
- [ ] Given a device that never synced has data and the account is empty, when I sign in, then everything uploads with no dialog and the status ends at "Synced".
- [ ] Given the device is empty (only built-in exercises, no photos) and the account has data, when I sign in, then everything downloads with no dialog.
- [ ] Given both have data, when I sign in, then before anything syncs a modal "Merge your data?" says "This device has N workouts, your account has M. We will combine them; nothing is deleted.", with primary "Merge", secondary "Cancel" and an "Export backup first" link (existing export).
- [ ] Given "Merge", when the sync finishes, then every row from both sides exists once, same-id rows follow the sync rule, built-in exercises are not duplicated, and the workout count equals the number of distinct workout ids.
- [ ] Given "Cancel", when tapped, then I am signed out and local data is untouched.
- [ ] Given the first sync is interrupted (app closed, network lost), when it runs again, then it continues without asking again, and the result equals an uninterrupted run.
- [ ] Given this device finished its first sync, when I sign out and back in to the same account, then no dialog appears.

### Out of scope
- Choosing per item which copy to keep. Merging two different accounts.

### Notes
Depends on T16. Counts reuse `exportData`. The dialog uses the shared `Sheet` (a modal on desktop after T21).

---

## T18. Sync exercise photos through Supabase Storage

**Problem:** My own exercise photos exist only on the device where I took them.
**Goal:** Photos upload to Storage and appear on my other devices; removing one removes it everywhere.
**Priority:** P2

### Acceptance criteria
- [ ] Given I set a photo while signed in, when a sync runs, then the JPEG is uploaded to `photos/<user id>/<exerciseId>.jpg` and the `photos` row points to it.
- [ ] Given another device, when it syncs, then the photo downloads, is stored locally (works offline afterwards) and shows in every avatar.
- [ ] Given I remove a photo, when it syncs, then other devices show the bundled image or the initial again, and the Storage object is deleted.
- [ ] Given two devices set different photos for the same exercise, when both sync, then the sync rule decides and both end with the same photo.
- [ ] Given an upload fails, when the next sync runs, then it retries; the photo is never lost locally.
- [ ] Given a JSON backup, when exported, then photos are still included as today.

### Out of scope
- Sizes other than the existing 800 px / 200 KB. Bundled images (never uploaded).

### Notes
Depends on T16. At 200 KB max each, the 1 GB Free storage holds about 5,000 photos.

---

## T19. Show sync status in Profile, Settings and the desktop sidebar

**Problem:** Without feedback I cannot trust that the cloud has my latest workout, or know that sync is broken.
**Goal:** The `SyncStatus` component and its three places from spec section 8, plus the Home notice for a long failure.
**Priority:** P1

### Acceptance criteria
- [ ] Given each state (signed out, synced, syncing, offline, error), when shown, then the icon, colour and text match the table in spec 8; colour is never the only signal; "Syncing" only appears if it lasts more than 800 ms.
- [ ] Given the Account and sync card (Profile and Settings), when signed in, then it shows the status, the last synced time, the pending count ("3 changes waiting") and "Sync now" (disabled while syncing). "Retry" / "Sync now" goes to Syncing and then to Synced or Error.
- [ ] Given mobile Profile, when shown, then a 44 px round button left of the gear shows only the status icon, with `aria-label="Sync status: <state>"` (dim when signed out), and opens `#/settings`. Nothing is added to the Home or Workout tabs or the workout screen.
- [ ] Given desktop (>= 900 px), when the sidebar shows, then its footer has the compact status with text, 44 px high, linking to `#/settings` (to `#/login` when signed out).
- [ ] Given offline, when shown, then it reads "Offline" in a neutral colour (not red) and turns back to "Synced" by itself once online.
- [ ] Given the last successful sync is more than 24 h old because of errors, or the first sync never completed, when Home opens, then a notice card (same component as backup-due) reads "Your data has not synced since <day>." with "Open sync". Being offline never triggers it.
- [ ] Given state changes, when read by a screen reader, then the container (`role="status"`, `aria-live="polite"`) announces state changes only, not "Syncing" or time ticks.
- [ ] Given `prefers-reduced-motion: reduce`, when syncing, then the icon does not spin.

### Out of scope
- Conflict history or per-item status. Notifications.

### Notes
Depends on T16 and T20, and goes after T17 (shared files). Covers the sync criteria in spec 10.

---

## T20. Add the responsive desktop layout shell

**Problem:** In a desktop browser the phone layout is stretched across a wide window, with a tab bar at the bottom.
**Goal:** The breakpoints, sidebar, content column, hover and keyboard rules from spec sections 2, 3, 4 and 6. Phones look exactly as today.
**Priority:** P1

### Acceptance criteria
- [ ] Given a window < 900 px wide, when I use any screen, then it looks and behaves exactly as before (pill tab bar, full-screen sheets, mini-bar above the bar). Between 600 and 899 px the content is capped at 640 px and the tab bar at 480 px, both centred.
- [ ] Given a window >= 900 px, when I open Home, Workout, Profile, Exercises or Settings, then a 232 px sidebar shows the app name and the 3 tabs (active one has `aria-current="page"`), there is no floating tab bar, and content is a centred column <= 720 px.
- [ ] Given a workout is open and I am on Home at >= 900 px, then the mini-bar is in the sidebar, shows time and exercise count, opens the workout on tap, and the trash asks to confirm.
- [ ] Given the active workout at >= 900 px, then the sidebar is hidden, the column is <= 720 px, and I can add sets, tick them and delete a set (set-number menu) using only the keyboard.
- [ ] Given keyboard only, when I press Tab on page load, then the first stop is "Skip to content", which moves focus to `main`; every interactive element shows the 2 px focus ring.
- [ ] Given a Home workout card, when focused, then Enter or Space opens it (spec 4.1).
- [ ] Given a mouse at >= 900 px, when I hover cards, rows, tiles and buttons, then they show the spec 6 hover styles; on touch devices no hover style sticks.
- [ ] Given >= 1280 px, when the Workout tab shows, then routine cards use 2 columns (spec 4.3).
- [ ] Given 200 % browser zoom on a 1440 px window, when shown, then the mobile layout applies with no horizontal scroll.
- [ ] Given I resize across 900 px, when the layout switches, then typed input and the open workout are kept.

### Out of scope
- Sheets as modals (T21). Sync status in the sidebar (T19). Keyboard shortcuts, light theme, new desktop-only screens.

### Notes
No sync dependency; runs in parallel with T13 and T14. Reuse the existing `nav` element (spec 3).

---

## T21. Show sheets as centred modals on desktop

**Problem:** Full-screen sheets (picker, routine editor, exercise form) fill a whole monitor.
**Goal:** At >= 900 px, sheets become the modal from spec section 5. Phones are unchanged.
**Priority:** P2

### Acceptance criteria
- [ ] Given I open Create / Edit Routine, Add Exercise or New / Edit exercise at >= 900 px, then it is a centred modal (`width: min(560px, 100vw - 48px)`, `max-height: min(720px, 100vh - 48px)`) over an `rgba(0,0,0,.6)` backdrop, with content scrolling inside and the header fixed at the top.
- [ ] Given a modal, when open, then it has `role="dialog"`, `aria-modal="true"` and `aria-labelledby` = its title; focus moves in, Tab never leaves it, the background is `inert`, and focus returns to the opener on close.
- [ ] Given Escape or a backdrop click, when the form has no changes, then it closes; with changes, the existing "Discard changes?" confirm appears.
- [ ] Given kebab menus at >= 900 px, when opened, then they stay inside the window.
- [ ] Given `prefers-reduced-motion: reduce`, then modals do not animate; otherwise fade + 8 px rise in 150 ms.
- [ ] Given < 900 px, when a sheet opens, then it is full screen as today.

### Out of scope
- Changing sheet contents. Resizable dialogs.

### Notes
Depends on T20 (shared `style.css`). Changes stay in the shared `Sheet` / `Menu` in `ui.tsx`. `<dialog>` vs wrapper is the developer's call (spec 5).

---

## T22. Verify sync, security and responsive layout end to end

**Problem:** Sync bugs and layout gaps only show up across real devices and window sizes.
**Goal:** One verification pass. Fix small issues; open follow-up tasks for bigger ones.
**Priority:** P1

### Acceptance criteria
- [ ] Given the installed iPhone PWA and a desktop browser signed in to the same account, when I finish a workout on the phone, then it appears on desktop after the next sync (open or focus), and a routine edit on desktop reaches the phone.
- [ ] Given both devices offline, when I edit the same routine on each and reconnect both, then both end with the later edit. A workout deleted on one disappears on the other.
- [ ] Given airplane mode, when I use every screen (signed in and signed out), then everything works. Signed out, no request goes to Supabase.
- [ ] Given the publishable key with no session (or another user's session), when I query any table or the photo bucket directly, then I get nothing and cannot write.
- [ ] Given a backup exported before T14, when imported on a signed-in device, then everything loads and reaches the other device.
- [ ] Given a workout in progress on the phone, when I open desktop, then it does not appear there.
- [ ] Given widths 320, 768, 1280 and 1920 px, when I view each screen, then every criterion in spec section 10 passes (except those about password and sign-up, not built), and the T12 accessibility criteria still pass.
- [ ] Given the keep-alive workflow (T23), when I check its runs, then it has run on schedule since it was merged.
- [ ] `npm test` and `npm run build` pass. The T12 criterion "no network requests" now reads "no network requests while signed out".

### Out of scope
- New features. Larger fixes become new tasks.

### Notes
Depends on T13-T21 and T23.

---

## T23. Keep the Supabase project awake with a scheduled ping

**Problem:** Supabase pauses Free projects after 1 week of inactivity. A week without opening the app (holidays, injury) would pause it, and sync would stop until the owner resumes it in the dashboard. The app itself keeps working locally.
**Goal:** A GitHub Action makes a small Supabase API request every 3 days, so the project never reaches 7 idle days.
**Priority:** P1

### Acceptance criteria
- [ ] Given `.github/workflows/keepalive.yml`, when read, then it runs on a cron every 3 days (e.g. `0 6 */3 * *`) and by hand (`workflow_dispatch`).
- [ ] Given a run, when it executes, then it makes one GET request to the Supabase REST API (e.g. `<url>/rest/v1/exercises?select=id&limit=1`) with the `apikey` header, reading the URL and key from the repository settings. The key is not printed in the log.
- [ ] Given the request fails (non-2xx, timeout, missing URL or key), when the run ends, then the job fails (red in Actions, and GitHub emails the owner about the failure).
- [ ] Given a successful run, when it ends, then the job is green and no user data is returned (RLS with no session returns an empty list).
- [ ] Given I trigger it by hand from the Actions tab, when it runs, then it behaves the same as a scheduled run.

### Out of scope
- Paid plan. Any other monitoring.

### Notes
Depends on T13 (table exists) and the repository variables. The coordinator asked for repository secrets; the URL and publishable key are public by design and the user is already adding them as the variables `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`, so reuse those (`vars.*`) instead of storing them twice. Switch to secrets if the user prefers. GitHub disables scheduled workflows in public repositories after 60 days with no repository activity (GitHub Docs, "Disabling and enabling a workflow"). If that happens, re-enable it in the Actions tab; T19's "not synced since" notice covers the gap. Analyst: confirm an anon REST request counts as activity for Supabase's pause check.

---

# Polish v2.1 (T34-T36)

Source: `docs/designs/polish-v2.1.md` (spec, decisions recorded there) and
`docs/designs/polish-v2.1.html` (mockup). Fixes four complaints about the shipped redesign v2: blue
box on text inputs, blurred layer at the top of the installed iPhone app, a bar that does not read as
glass, and abrupt animations. Dark only, no new screens or features.

## Mapping and order

| Task | Spec sections | Files | Depends on |
|---|---|---|---|
| T34 | 1 (text inputs, select-on-focus) | `style.css`, `workout.tsx`, `routines.tsx`, `history.tsx`, `scripts/contrast.mjs` | T24-T33 |
| T35 | 2 (top cap), 3 (glass bar and mini-bar) | `style.css`, `scripts/contrast.mjs` | T34 |
| T36 | 4 (motion M1-M9) | `style.css`, `main.tsx`, `ui.tsx` | T35 |

- One developer, **strictly in order** T34 -> T35 -> T36: all three edit `style.css`, and T36's M4
  relies on the input `transition` added in T34.
- These tasks **replace** older criteria where they conflict: T25 "2 px `--acc-text` outline on
  inputs", T31 "outline focus" on search / `select`, T26 "`--glass` .92, blur 24px, active label
  `--acc-text`, comment not to go below .92", T27 "sheet slides up in 220 ms with `--ease-out`", and
  T33's glass .92 contrast pairs. The keyboard ring on buttons, links, tabs and the file input stays.
- The "Shared acceptance criteria for T24-T33" apply to T34-T36 as well.
- **Real iPhone needed** (installed PWA): marked **[iPhone]** below. If no device is available, the
  tester marks those criteria "not verified" and the task can still merge.

---

## T34. Make text inputs underline-only with a white focus line, and select kg/reps on focus

**Problem:** Tapping a field while doing a workout draws a bright blue box outside the grey border
(double line, glued to the neighbour field). Typing "60" over "60" gives "6600".
**Goal:** Spec section 1: every text input is an underline, the placeholder and a white caret; on
focus the underline turns 2 px white. kg / reps select their value on focus.
**Priority:** P1

### Acceptance criteria
- [ ] Given any text input (kg, reps, routine title, exercise name, search, sign-in email/code), when
  at rest, then it shows no fill and no box: only a 1 px `--line-strong` underline, the placeholder
  and the value.
- [ ] Given a tap or Tab onto such an input, when focused, then no outline, box, halo or blue appears
  anywhere; the underline turns 2 px white (`--fg`) in 150 ms, the caret is white and blinks, and
  nothing shifts by 1 px. The same holds for the search field (underline of the wrapper) and the
  `select`s.
- [ ] Given the focus indicator, when measured, then white vs resting underline is at least 3:1
  (4.15:1) and white vs the card / page / done-row background at least 3:1; the resting underline is
  at least 3:1 on `--surface`, `--bg` and `--done`.
- [ ] Given a kg/reps input (active workout, routine editor, history editor), when I focus it, then
  its text is selected and typing replaces it.
- [ ] Given the kg and reps underlines in a set row, then there is at least 8 px visible between them
  (2 px margin each side plus the 4 px grid gap, columns unchanged) and each input is still at least
  44 px high.
- [ ] Given a button, link, tab or the file input in Settings, when reached by keyboard, then the 2 px
  `--acc-text` ring with 2 px offset is still visible.
- [ ] Given `scripts/contrast.mjs`, when `npm test` runs, then it includes the new focus pairs above
  and passes.
- [ ] **[iPhone]** Given the installed app, when I tap a kg/reps field, then there is no box or blue
  ring; the only blue is the brief iOS text-selection highlight (accepted by the user), and the caret
  is white.

### Out of scope
- Glass, top cap, motion (T35, T36). Changing input sizes (16 px font stays), placeholders or any
  behaviour other than select-on-focus.

### Notes
Exceptions per spec: `select` shares the underline rule (native chevron stays); `input[type=file]`
is not restyled. Font stays 16 px so iOS does not zoom. `::selection` only affects desktop.

---

## T35. Add a solid top cap on the installed iPhone app and make the tab bar and mini-bar real glass

**Problem:** On the installed iPhone app the top of the screen looks blurred and content scrolls
under the status icons. The bottom bar is 92% opaque, the same grey as cards, with a darker active
pill: it reads as a flat grey block, not glass.
**Goal:** Spec sections 2 and 3: a `--bg` cap the height of the safe area, and the new glass recipe
(`--glass` .72, blur + dimming, edge highlight, `--pill-on`) with a white active label and blue icon.
**Priority:** P1

### Acceptance criteria
- [ ] **[iPhone]** Given the installed PWA on iOS, when a screen is scrolled, then no content shows
  between the screen top and the safe-area bottom edge and there is no blurred band at the top
  (check before and after on the same device).
- [ ] Given a browser tab and desktop, when any page is shown, then nothing is added at the top (cap
  height is 0); sheets and the lightbox still cover the cap, and the update banner still shows above
  it.
- [ ] Given the tab bar and mini-bar at 375 and 1280 (<900 px layouts), when content with colour or a
  white photo scrolls behind, then the bar shows a blurred, dimmed copy of it, a 1 px top highlight
  and the new shadow; the active item is a lighter pill with white label and blue icon (approved by
  the user).
- [ ] Given every label on the bar and mini-bar over a pure white backdrop, when measured, then text
  is at least 4.5:1 and the active icon at least 3:1; with `prefers-reduced-transparency` or no
  `backdrop-filter` the bar is solid `--surface`.
- [ ] Given the active tab, then it still has `aria-current="page"`; hover (`hover:hover`) still shows
  `--surface`; position, size, radius and margins of the bar are unchanged.
- [ ] Given >= 900 px, then the sidebar and its mini-bar stay solid (no glass).
- [ ] Given `scripts/contrast.mjs`, when `npm test` runs, then it computes the new glass pairs
  (dim label, blue timer, white, active white label on pill, active blue icon over white) instead of
  the .92 ones, and passes.
- [ ] **[iPhone]** Given the installed app, when a white exercise photo scrolls under the tab bar,
  then the labels are readable and the bar looks like frosted glass, not a grey block.

### Out of scope
- `index.html` meta tags (untouched). Glass on headers, sheets or menus. Changing tabs or routes.

### Notes
Depends on T34. The top-layer cause (iOS 26 status-bar edge effect) is not reproducible in Chromium;
the cap makes the top deterministic but only a device check confirms the fix. If the band persists on
the device, report it back as a new task rather than tuning here.

---

## T36. Smooth the abrupt animations

**Problem:** Mobile sheets cut to black before their content fades in, desktop scrims pop, screens
swap instantly, done sets and new rows snap, colour changes on buttons snap, the lightbox flashes
white, and a scrolled sheet jumps to its top while closing.
**Goal:** Spec section 4, fixes M1-M9 with the new tokens `--ease-sheet`, `--t-enter`, `--t-sheet-m`,
`--acc-hover`.
**Priority:** P1

### Acceptance criteria
- [ ] Given a mobile sheet opens, when sampled frame by frame, then the page is never replaced by an
  unanimated black frame: the whole sheet slides up in 300 ms with `--ease-sheet`; it closes with the
  120 ms fade of the whole layer.
- [ ] Given desktop dialogs, then the scrim fades in with the dialog rise.
- [ ] Given a route change, a done toggle, Add Set / Add Exercise, and opening the lightbox, then each
  fades (and at most 6 px rises) in 150-160 ms; no layout properties and no `transition: all` appear
  in the CSS diff.
- [ ] Given a button, link or `.pri` button with a mouse, when its colour, border or enabled state
  changes, then it transitions in 150 ms; `.pri` hover uses `--acc-hover` (white 6.8:1), no `filter`.
- [ ] Given a clickable row (`.wcard`, `.tile`, `.pick`), when pressed, then its background changes to
  `--surface-2` (colour only).
- [ ] Given a scrolled sheet, when it closes, then its content does not jump to the top during the
  fade.
- [ ] Given the active workout, when the screen changes or a set is added, then the sticky top bar
  does not move or flicker, and the swipe-to-delete still works and settles as today.
- [ ] Given `prefers-reduced-motion: reduce`, then no element moves (no slide, rise, scale, settle)
  and entrances are at most a 100 ms fade.
- [ ] At 375 and 1280, `/#/history`, `/#/routines`, `/#/workout` match
  `docs/designs/polish-v2.1.html` (bar, focus, motion) and `redesign-v2.html` elsewhere.
- [ ] **[iPhone]** Given the installed app, when I open and close a sheet and switch tabs, then there
  is no black flash and nothing feels like a cut.

### Out of scope
- Removal animations for rows (stays instant, the swipe already reveals Delete). Any per-second
  timer animation. Changing sheet structure, focus trap or exit timing from T21 / T27.

### Notes
Depends on T35. `main` keyed by page so it re-mounts on route change (`main.tsx`); ghost
`scrollTop` copy in `ui.tsx`. Re-mounting `main` must not lose in-progress input (local state
held by the screens; verify the workout draft survives a tab switch).

---

# Finish, routines and exercise history (T37-T39)

Source: `docs/designs/finish-routine-history-spec.md` ("the spec" below; section numbers refer to
it) and its mockup `docs/designs/finish-routine-history.html`. Texts, states, layout and
accessibility are defined there and are not repeated here.
Status: design approved by the user (2026-12-22). T37-T39 implemented on `feature/sync` (2026-12-22) and
verified by the tester (2026-12-23). Still not verified: real Supabase sync, real iPhone / Safari /
installed PWA, and screen reader output.

## Mapping and order

| Task | Spec sections | Files | Depends on |
|---|---|---|---|
| T37 | 2.1, 2.2, 2.3 | `logic.ts`, `logic.test.ts`, `workout.tsx`, `routines.tsx`, `style.css` | - |
| T38 | 1, 2.4 | `logic.ts`, `logic.test.ts`, `workout.tsx`, `history.tsx`, `style.css` | T37 |
| T39 | 3 | `exercises.tsx`, `workout.tsx`, `routines.tsx`, `history.tsx`, `logic.ts`, `logic.test.ts`, `style.css` | T38 (merge order only) |

- One developer, in order: all three edit `workout.tsx` and `style.css`.
- **Release T37 and T38 together.** With T37 alone, a set added during a workout is no longer there
  next time, and there is no "update routine" to keep it.

## Shared acceptance criteria for T37-T39
- [ ] The spec section "Layout, interaction, accessibility" holds for everything the task adds, at
  320, 390 and 1280 px, by keyboard, and with `prefers-reduced-motion: reduce`.
- [ ] The screens match the mockup, and every state the spec lists for the task's sections exists.
- [ ] Given signed out and offline, then everything in the task works the same.
- [ ] No new dependency, route, token, IndexedDB version or backup `schemaVersion`; a backup exported
  before the change still imports.
- [ ] `npm test` and `npm run build` pass.

---

## T37. Start routines with the routine's number of sets

**Problem:** Once an exercise has history, editing its sets, kg or reps in the routine does nothing:
the next workout copies the last session instead.
**Goal:** The routine decides how many sets start, the last session gives kg and reps, and the editor
says so.
**Priority:** P1

### Acceptance criteria
- [ ] Given each row of the table in spec 2.1, when I start the routine, then the sets, kg and reps are
  the ones listed. Unit tests cover: same count, more sets, fewer sets, no history, 0 sets, deleted
  exercise.
- [ ] Given a routine with 4 sets and a last session with 3, when it starts, then the 4th set has the
  3rd's kg / reps and PREVIOUS shows `-` for it.
- [ ] Given a workout in progress, when I edit its routine, or the app updates to this version, then
  that workout keeps its exercises, sets, values and ticks.
- [ ] Given a workout started from a routine, then the active workout stores `base` (spec 2.4) with the
  exercises and set counts it started with; an empty workout has none; `base` is never in the finished
  workout, the backup or the synced data (unit test on `finishWorkout`).
- [ ] Given the editor and an exercise with history, then KG and REPS are read-only text with the note
  (spec 2.3), and they show exactly what a workout started now would prefill, also after adding or
  deleting a set.
- [ ] Given an exercise without history, then KG and REPS are inputs, with no note.
- [ ] Given I open and save a routine whose exercises have history, then its stored kg / reps targets
  are unchanged; sets I added are stored blank.
- [ ] Given I only open the editor and history finishes loading, when I tap Cancel, then there is no
  "Discard changes?" question.
- [ ] Given I add an exercise with the picker, then it becomes read-only or inputs according to its own
  history, and the other cards do not go blank while it loads.

### Out of scope
- Updating the routine on finish (T38). Changes to PREVIOUS, "+ Add Set", empty workouts or exercises
  added mid-workout. Any migration of existing routines.

### Notes
- Defaults for gaps in the spec: if the history cannot be read, the editor shows inputs as today; the
  editor does not refresh on sync (as today); an exercise listed twice in a routine uses the same last
  sets for both (as today).
- The test "last-time prefill beats routine targets" in `logic.test.ts` asserts the old rule (routine
  2 sets, last 1, starts 1). It must now expect 2 sets.
- One-off effect after the update: a routine whose set count is out of date starts with that count.
  This is the approved rule.

---

## T38. Finish a workout with one confirmation and offer to update the routine

**Problem:** Finish drops unticked sets without a warning, its error can be off screen, it leaves you
on Home with no confirmation, and changes made during the workout never reach the routine.
**Goal:** At most one sheet that says what will not be saved and offers to update the routine, then the
saved workout.
**Priority:** P1

### Acceptance criteria
- [ ] Given no ticked set and the page scrolled to the end, when I tap Finish, then the error shows
  under the stats, is announced on every tap, nothing is saved and no sheet opens, even if the routine
  changed. Ticking a set removes it.
- [ ] Given at least one ticked set, no unticked set with kg or reps, and no routine offer, when I tap
  Finish, then it saves with no sheet; blank unticked sets are dropped.
- [ ] Given unticked sets with kg or reps, when I tap Finish, then the sheet lists them (spec 1.3), and
  Back, Escape or a backdrop click leave the workout exactly as it was.
- [ ] Given a routine workout where I added or removed an exercise or a set, when I tap Finish, then the
  same sheet lists each change and shows "Finish and update routine" and "Finish without updating"; no
  other dialog follows.
- [ ] Given any of these, then there is no routine offer: only kg / reps changed; only unticked sets; a
  change that was undone; the routine was deleted, or its exercises or set counts changed, since the
  start (here or by sync); an empty workout; a workout with no `base`.
- [ ] Given "Finish and update routine", then the routine keeps its id, name and position, and has every
  exercise and set of the workout, ticked or not, with their kg / reps; the next start uses the new
  number of sets. When signed in, the change reaches the other device after a sync.
- [ ] Given "Finish without updating", then the routine row is unchanged.
- [ ] Given a double tap on any finish button, then exactly one workout is saved.
- [ ] Given saving the workout fails, then the workout stays open with its data and I see "Could not
  save. Your workout is still open, try again.": in the sheet, or under the stats when there was no
  sheet.
- [ ] Given the workout is saved but the routine write fails, then I land on the workout with the
  warning of spec 1.4, and the workout is in the history once.
- [ ] Given a successful finish, then I land on that workout's detail with the right message (spec 1.4);
  it is gone after leaving and coming back, or reloading. Back goes to Home.
- [ ] Unit tests cover the shape comparison: no change, set added / removed, exercise added / removed,
  removed and added again, repeated exercise, routine edited since the start, exercise deleted from the
  library, no `base`.

### Out of scope
- Changing Discard and its `confirm()`. Offering to update only kg / reps. Creating a routine from an
  empty workout. Choosing which changes to apply. Syncing the active workout.

### Notes
Defaults for gaps in the spec:
- **Row counts add up to the heading.** Both count unticked sets with data. An exercise with no ticked
  set and only one such set reads "1 set not saved. The exercise will not be in this workout."
  "All 3 sets..." is used only when all its sets have data; if some are blank, use "3 sets not
  saved. ...". An exercise with only blank sets is not listed.
- **Singular:** "Added: X (1 set)", "X: 2 to 1 set". An exercise left with 0 sets stays in the routine
  with 0 sets.
- **Order only:** removing and adding the same exercise back with the same number of sets is not a
  change. If something else changed, the update writes the workout's order.
- **Checked twice:** the routine is read again when I confirm. If it was deleted or its shape no longer
  matches `base`, do not overwrite it: save the workout and show the "could not be updated" warning.
- If the routine cannot be read when I tap Finish, there is no offer; finishing is never blocked.
- **Deleted exercises:** items of the routine whose exercise no longer exists in the library (shown as
  "?") are dropped by the update.
- **Duration:** the workout ends when I press the final button, not when the sheet opens.

---

## T39. Show each exercise's history in a sheet

**Problem:** To see what you lifted in an exercise beyond the last time, you have to open past workouts
one by one.
**Goal:** Tap an exercise's name to see its past sets as text, without leaving the screen you are on.
**Priority:** P1

### Acceptance criteria
- [ ] Given each of the four places in spec 3.1, when I tap the exercise name (or "History" in the
  Exercises menu), then the sheet opens with that exercise's sets; picker rows still pick, and the
  thumbnail still opens the photo.
- [ ] Given finished workouts with the exercise, then they are listed newest first, one card each, with
  date, title and sets as in spec 3.2; deleted workouts and the one in progress are not listed.
- [ ] Given an exercise twice in one workout, then there is one card with all its sets and it counts as
  one workout.
- [ ] Given more than 20 workouts, then 20 show, "Load more" adds the next 20 and disappears at the end;
  the count at the top is always the total.
- [ ] Given a workout in progress, a routine with unsaved changes, or a workout detail with unsaved kg /
  reps, when I open and close the history (Close, Escape, backdrop), then the edits and scroll position
  are the same and focus returns to the name. Escape closes only the history, not the routine editor.
- [ ] Given an exercise never done, or a failed read, then the empty state or the error of spec 3.2
  shows.
- [ ] Given a renamed exercise, then workouts saved under the old name are listed too.
- [ ] Given an exercise deleted from the library, then from a workout detail its history opens with the
  saved name and no muscle; in the routine editor the "?" is plain text, not a button.
- [ ] Unit tests cover grouping by workout, order, repeated exercise and the date label (today,
  yesterday, this year, another year).

### Out of scope
- Charts, records, estimated maximums, totals per exercise. Editing or opening a workout from the
  sheet. Search or filters. An entry point in the picker or on Home cards.

### Notes
- Defaults for gaps in the spec: the list does not refresh while open if a sync brings changes (close
  and open again); the comma in "Sun, 20 Dec" is whatever the browser's `en-GB` format gives.
- Put `ExerciseHistory` in `exercises.tsx`, which the other screens already import, to avoid new import
  cycles. Reading all workouts once is fine (the picker already does it).

---

# Exercise blocks (T40-T42)

Source: `docs/designs/exercise-blocks-spec.md` and the mockup `docs/designs/exercise-blocks.html`.
Status: approved. Order: T40, T41, T42.

## Shared acceptance criteria
- Routines, workouts, a workout in progress and v1/v2 backups from before this change open, start,
  finish, import and sync as before, with no migration.
- Blocks survive sync, export and import unchanged. Everything works signed out and offline.
- At 320, 390 and 1280 px, by keyboard and with reduced motion: nothing cut off, accessible names,
  visible focus, targets at least 44x44 px, matching the approved design.
- `npm test` and `npm run build` pass.

## Data
- `items` stays a flat list; only optional fields are added (`Routine.blocks`, `RoutineItem.blockId`),
  so older clients can still read the row. Workouts store their own copy of the blocks.
- Rounds = number of sets of the block's exercises, not a second stored number. If stored counts
  differ, the highest is used and the rest is filled with blank sets.
- No block type, new dependency, route, table, IndexedDB version or backup `schemaVersion`.

## Out of scope (all three)
Block types, templates, nested or shared blocks, duplicating blocks, drag and drop, timers, different
rounds per exercise, creating, grouping or editing blocks or adding an exercise to a block during a
workout, blocks on routine or Home cards.

---

## T40. Group a routine's exercises in blocks

**Problem:** Supersets and circuits cannot be planned: a routine is a flat list of exercises.
**Goal:** Group exercises in a block with a name, a description, two rests and a number of rounds.
**Priority:** P1

### Acceptance criteria
- [ ] Given the editor, when I tap Add block, then a block appears at the end with 3 rounds and no
  exercises; its name, description, both rests and rounds are editable.
- [ ] Given a block, when I pick an exercise from its add button, then it goes to the end of that block
  with one set per round.
- [ ] Given an empty block, when I save, then nothing is saved and a message at that block asks to add
  an exercise or delete the block. One exercise is enough.
- [ ] Given a blank name, then it saves as "Block". Name max 60, description max 500 with line breaks kept.
- [ ] Each rest is whole seconds 0-600 or empty (0 or empty = not shown); rounds are 1-20. Other values
  cannot be saved and show why.
- [ ] Raising rounds adds a blank set to every exercise; lowering removes the last ones; other sets keep
  their values.
- [ ] Block exercises have one kg / reps row per round and no control to add or delete a single set (no
  set menu, no swipe). The T37 rule for exercises with history still applies.
- [ ] A block moves as one unit past one loose exercise or one whole block; a loose exercise moves past a
  whole block, never into it. An exercise in a block moves only inside it.
- [ ] Move into a block: goes to its end, sets trimmed or filled with blanks to match the rounds. Move
  out: loose right after the block, same sets. Remove deletes it from the routine.
- [ ] Ungroup keeps exercises, order and sets. Delete block asks for confirmation and removes its
  exercises. Ungroup and move-in do not confirm.
- [ ] Repeated block names are told apart as "Superset (block 2)"; a blank or "Block" name shows as
  "Block 2".
- [ ] After any block edit, Cancel shows "Discard changes?"; accepting leaves the stored routine
  unchanged. A saved routine reopens as left.
- [ ] Unit test: an item pointing to a missing block shows as loose, an empty stored block is ignored,
  every exercise shows exactly once.
- [ ] Unit test: a backup with an invalid block (wrong type, rest out of range) is rejected with a
  readable error and current data is unchanged.

---

## T41. Follow blocks round by round in the workout

**Problem:** A workout lists all the sets of one exercise before the next, which does not fit a superset.
**Goal:** Do a block round by round, and keep it when finishing and updating the routine.
**Priority:** P1

### Acceptance criteria
- [ ] Order follows the routine. Each block shows name, description, rests and rounds ("x3"), then rounds
  1..N, each listing every exercise with previous value, kg, reps and tick.
- [ ] Exercise rest shows as text between exercises, and is hidden everywhere if the block has one
  exercise. Round rest shows after each round except the last. No timer, sound or vibration.
- [ ] Prefill per round follows the T37 rule.
- [ ] Add round: every exercise gets one unticked set with the kg / reps of its last one; stops at 20.
  Any round can be deleted without confirmation, from every exercise; the last one left cannot.
- [ ] Only ticked sets are saved on finish, as today.
- [ ] Removing an exercise keeps the others grouped; removing the last removes the block. "+ Add Exercise"
  still adds a loose one at the end.
- [ ] Reopening the app or editing the routine meanwhile keeps the workout's blocks, values and ticks.
- [ ] Finish sheet: one line per block for round changes ("Push superset: 3 to 4 rounds"), not one per
  exercise; "Removed block: X" when a block was removed.
- [ ] "Finish and update routine" writes new rounds and exercises and keeps block name, description, rests
  and position; a block left empty is removed. "Finish without updating" leaves the routine unchanged.
- [ ] If the routine's grouping changed since the start (here or by sync), there is no routine offer. If
  only name, description or rests changed, the offer stays and the update keeps the routine's current texts.
- [ ] A finished workout stores its own copy of each block with at least one saved exercise. Volume, set
  count and exercise history equal those of the same sets without blocks.
- [ ] A workout started before this change can be finished and gets the offer as before.
- [ ] Unit tests for start, finish, update and change detection: a block between loose exercises, two
  blocks, the same exercise inside and outside a block, an exercise deleted from the library, and a
  workout with the old `base`.

### Notes
- A block keeps the number it had at the start of the workout, also after another block is removed, so
  headings, menus and the finish sheet agree.

---

## T42. Show blocks in the workout detail

**Problem:** A finished workout would lose the grouping.
**Goal:** See which exercises were done together, with the block's texts at that time.
**Priority:** P2

### Acceptance criteria
- [ ] Each block shows name, description and rests, with its exercises grouped in order, each with its own
  saved sets. No round headings.
- [ ] Editing kg / reps and saving keeps the blocks. Later routine edits do not change the workout.
  Workouts without blocks look as before.

---

# Blocks by time (T43-T44)

Source: owner's request (2026-12-30). Builds on T40-T42 and `docs/designs/exercise-blocks-spec.md`.
No mockup: only existing controls and styles. Order: T43, T44.
Status: approved by the owner (2026-12-30).

---

## T43. Start new blocks with one round

**Problem:** A new block has 3 rounds, so every exercise added to it gets 3 rows I may not want.
**Goal:** A new block starts with 1 round, like loose exercises, which already start with 1 set.
**Priority:** P1

### Acceptance criteria
- [ ] Given the routine editor, when I tap Add block, then Rounds shows 1, and each exercise I pick
  from its add button gets one row.
- [ ] Given a new block, when I move a loose exercise with 3 sets into it, then it keeps only the first
  (existing T40 rule).
- [ ] Given a saved block with 3 rounds, then it opens, starts and saves with 3 rounds as before.
- [ ] Rounds can still be set from 1 to 20.
- [ ] `docs/designs/exercise-blocks-spec.md` says "new block: 1" (section 1) and "1 round" (section 2,
  Add block).
- [ ] `npm test` and `npm run build` pass.

### Out of scope
- Changing blocks already saved.

### Notes
- `newBlock` in `src/routines.tsx` (`rounds: 3`). Replaces "with 3 rounds" in the first criterion of T40.

---

## T44. Set a block by time instead of rounds

**Problem:** Some blocks are done for a set time (12 minutes, as many rounds as possible), but a block
only accepts a fixed number of rounds.
**Goal:** Choose rounds or a total time for each block, and in a time block log the rounds actually done.
**Priority:** P1

### Data
- One new optional field, `Block.minutes`: whole number, 1 to 120. Present = time block; missing =
  rounds block, as today. It is per block, not per exercise.
- In a routine, a time block always counts as one set per exercise, whatever is stored (an older app
  version can store more). Do this once, in `routineItems` (`src/logic.ts`), which the editor, the start
  of a workout and the change detection already use.
- No migration, and no new table, IndexedDB version, backup `schemaVersion`, route or dependency.

### Acceptance criteria

**Editor**
- [ ] Given a block, then under the description, where Rounds is today, there is a row "Goal": a native
  `select` with "Rounds" and "Time". New and existing blocks show "Rounds". The full word is readable
  at 320 px.
- [ ] Given Goal = Rounds, then the next row is "Rounds", as today. Given Goal = Time, then that row is
  replaced by "Time (min)" (`inputmode=numeric`, placeholder "min") and under it the dim text "You add
  rounds during the workout." Both rests stay below in both cases.
- [ ] Both rows use the existing `.bfield` style: a `label` with text left and control right, 48 px high,
  visible focus. Changing Goal keeps focus on that select.
- [ ] Given a block with 3 rounds, when I choose Time, then each exercise keeps only its first row, as
  when lowering Rounds to 1 today. Back to Rounds shows 1 round. No confirmation; Cancel still asks
  "Discard changes?".
- [ ] Given a time I typed, when I switch to Rounds and back before saving, then it is still there. If I
  save with Goal = Rounds, no time is saved and an invalid hidden time does not block saving.
- [ ] Given Goal = Time and a value that is empty, 0, over 120 or not a whole number, when I save, then
  nothing is saved; "Use 1 to 120 minutes." shows under the field (`role=alert`, `aria-invalid`,
  `aria-describedby`), with scroll and focus on the first problem. It clears once fixed.
- [ ] Given a time block, when I add an exercise or move one in, then it has one row. Move out and
  Ungroup keep that one row.
- [ ] A saved time block reopens with its time, one row per exercise and no unsaved changes.

**Workout**
- [ ] Given a time block, when I start the routine, then it has one round, prefilled as today.
- [ ] The block shows "Time: 12 min" as text, after the description and before the rests, in the same dim
  style as the rests. There is no "x1" chip. No countdown, sound or alert.
- [ ] Round headings are "Round 1", "Round 2", without "of N".
- [ ] "+ Add Round", its limit of 20, "Delete round N", ticks, PREVIOUS and rest texts work as in a
  rounds block: a new round copies the previous kg / reps, unticked.

**Finish**
- [ ] Given a time block where only the number of rounds changed, when I tap Finish, then there is no
  routine offer. Rounds with kg or reps left unticked are still listed as not saved.
- [ ] Given another change (an exercise added or removed, or rounds changed in a rounds block), then the
  offer lists only that change, with no "1 to 5 rounds" line for the time block.
- [ ] Given "Finish and update routine", then the time block is still a time block with the routine's
  current time, and one set per exercise (the kg / reps of round 1).
- [ ] Given a block changed from rounds to time or back in the routine after the workout started (here
  or by sync), then there is no routine offer, even if the block had 1 round. If only the minutes
  changed, the offer stays and the update keeps the routine's new minutes.

**Workout detail and history**
- [ ] The finished workout keeps its own copy of the time. The block shows "Time: 12 min", then each
  exercise with all its ticked sets. Later routine edits do not change it; editing kg / reps keeps it.
- [ ] Volume, set count, Home cards and exercise history count every ticked set, as today.

**Compatibility**
- [ ] Routines, finished workouts and a workout in progress from before this change look and behave as
  before, including the "3 to 4 rounds" offer.
- [ ] v1 and v2 backups made before this change import as before. A new backup keeps the time in routines
  and workouts after export and import.
- [ ] A backup whose `minutes` is not a whole number from 1 to 120 is rejected with "Invalid exercise
  block in backup" and current data is unchanged.
- [ ] Given a time block stored with 4 sets per exercise, then the editor shows one row and a workout
  starts with one round.

**Quality**
- [ ] Unit tests: `routineItems` with a time block stored with several sets; start; no offer when only
  its rounds change; update caused by another change; goal changed since the start with 1 round;
  minutes changed since the start; finish keeps the time; valid and invalid `minutes` in a backup.
- [ ] At 320, 390 and 1280 px and by keyboard: no horizontal scroll, nothing cut off, accessible names.
- [ ] `docs/product.md` and `docs/designs/exercise-blocks-spec.md` are updated (see Notes).
- [ ] `npm test` and `npm run build` pass.

### Out of scope
- Countdown, stopwatch or alerts; saving the real time spent on a block; rounds and a time limit on the
  same block; time per exercise or per round; seconds; more than 20 rounds; changing the goal or the
  time during a workout; showing the time on routine or Home cards.

### Notes
- Where: `src/routines.tsx` (`DBlock`, `toDraft`, `fromDraft`, `problems`, `blockCard`), `src/logic.ts`
  (`Block`, `routineItems`, `routineChanges`, `updateRoutine`, `validBlocks`), `src/workout.tsx`
  (`blockCard`), `src/ui.tsx` (`BlockInfo`, which gives the text to the workout and the detail).
- `.bfield select` is 72 px wide; "Rounds" plus the arrow may need more in the Goal row.
- **1-round trap:** `routineChanges` compares only exercises, set counts and block ids. A 1-round block
  changed to time looks identical, so compare the goal too.
- **Older app version on another device** (updates wait for the user to accept them): it syncs and keeps
  the time but shows a 1-round block. It may offer "1 to 4 rounds"; accepting keeps the time, and the
  new version reads one round. Saving that routine in the old editor does remove the time, and that
  edit wins on every device. Accepted: update both devices before using time blocks.
- The limit of 20 rounds stays because older versions reject backups with more in a block.
- `docs/product.md`, MVP point 2: replace "a rest between rounds and a number of rounds" with "a rest
  between rounds, and either a number of rounds or a total time in minutes".
- `docs/product.md`, Not now: replace "(a block shows its rests as text; nothing counts down or alerts)"
  with "(a block shows its rests and its time as text; nothing counts down or alerts)".

---

# Dashboard (T45-T47)

A new tab with data about finished workouts: weeks in a row, heaviest set, curious facts, weekly
summary and the last 14 days, in charts that fill in when the screen opens.
Source: `docs/designs/dashboard-spec.md` ("spec" below) and the mockup `docs/designs/dashboard.html`, from
the owner's hand-drawn sketch.
Status: shipped (PR #13, 2027-01-02). Built in the order T45, T46, T47.
The spec decides how it looks and moves; this file decides what the numbers mean and what gets saved.

## User decisions (2027-01-02)
- **kcal:** estimated from duration and body weight, shown with "≈". A value typed from the watch wins.
  Also works for workouts already saved.
- **km:** one optional total per workout, typed when finishing, editable later. Not per exercise.
- **Finish:** the sheet always opens, with both fields (one more tap).
- **Streak:** only the number of weeks, no slash and no target. The best streak is a secondary figure.

## Data
- `Workout.kcal?`: whole number, 1 to 5000. Only what I type; an estimate is never stored.
- `Workout.km?`: more than 0, up to 300, at most 2 decimals.
- `Active.kcal?`, `Active.km?`: the raw text, so nothing is lost if iOS closes the app with the Finish
  sheet open.
- Body weight: key `bodyKg` in the local `meta` store, 30 to 300, at most 1 decimal. **It does not
  sync**: type it once on each device. It goes in the backup as an optional top-level `bodyKg`.
- No Supabase change, IndexedDB version, backup `schemaVersion` or dependency. Finished workouts sync
  as a whole object, so the new fields travel with them.
- **Compatibility.** Older app versions ignore the new fields and keep them when they edit a workout.
  They also import new backups (they ignore `bodyKg`). Old backups import as before.

## Metrics
General rules:
- Only finished, not deleted workouts with `startedAt` <= now. A workout belongs to the local day it
  started. Weeks start on Monday 00:00 local, as in `weekSummary`. Move between weeks and days with
  calendar dates, not by adding 24 h (clock changes).
- **Valid duration:** `endedAt - startedAt` is over 0 and at most 4 h. Otherwise it is unknown (a workout
  left open); the workout still counts for everything that does not use time.
- **Timed exercises:** in these built-ins, reps mean seconds or minutes: `treadmill-walk`,
  `treadmill-run`, `rowing-machine`, `bike-erg`, `plank`, `side-plank`, `hollow-hold`. They are left out
  of kg x reps. Custom timed exercises cannot be told apart (accepted). No metric shows total reps.
- Exercise names come from the library, or the name saved in the workout if it was deleted.

| Metric | Formula | Little or no data |
|---|---|---|
| **Weeks in a row** | Consecutive weeks with at least 1 workout, going back from this week. If this week has none yet, count from last week: an unfinished week never breaks the streak. Also the best streak ever | 0 if neither this week nor last week has a workout |
| **Weeks strip** | Workouts in each of the last 13 weeks, this one included | Weeks before the first workout are 0 |
| **Heaviest set** | Highest `kg` in one set with reps > 0, all time, any exercise. Exercise, kg and date. Tie: the earliest. kg as typed (one dumbbell is not doubled), shown with up to 2 decimals. Not called "personal record" or 1RM, because one exercise can hold several variants; reps are not shown, they can be seconds | No set with kg: "No weights logged yet" |
| **Curious facts** | Last 13 weeks, this one included, labelled "Last 3 months". The first 3 available from the list below | A fact without enough data is skipped, never shown as 0 |
| **Week kcal** | Sum since Monday of each workout's kcal (below), total and per day Mon-Sun, with typed and estimated kcal apart. Also last week's total | See "kcal" |
| **Week km** | Sum of `km` since Monday, total and per day. Also last week's total | No workout of the week has km: "–", not 0 |
| **Time, last 14 days** (wider card) | Minutes per day for 14 local days ending today: sum of valid durations. Also total time and number of workouts | Rest day: empty slot. No valid duration that day: marked "?", with no height. Workouts but no valid duration in the 14 days: the total is "–", not 0min |
| **Sets by muscle, last 14 days** (narrower card) | Number of saved sets per group, from the exercise's `muscle`: Chest, Back, Shoulders, Arms (Biceps, Triceps), Legs (Legs, Hamstrings, Glutes, Calves), Core, Other. Shown as counts | Deleted exercise: the muscle in its tombstone; unknown: Other |

Curious facts, in order:
1. **Weight lifted:** sum of kg x reps without timed exercises. From 6,000 kg up, also as elephants
   (kg / 6000, 1 decimal). A male African savanna elephant averages about 6,000 kg
   (San Diego Zoo library, ielc.libguides.com/sdzg/factsheets/african_elephant/characteristics).
   Skipped if 0.
2. **Most done exercise:** in the most workouts. Tie: more sets, then the most recent. Needs 2 workouts
   with it.
3. **Favourite day:** weekday with the most workouts; two tied days show both, more skip it. Needs 4
   workouts.
4. **Different exercises:** number of distinct exercises. Needs 1.

Rejected as misleading with this data: total reps, estimated 1RM, biggest improvement (variants share an
exercise), kcal turned into food (an estimate on top of an estimate).

**kcal of a workout**, the first that applies:
1. `kcal`, if typed.
2. MET x body weight (kg) x hours, rounded to the nearest 10, if there is a body weight and a valid
   duration. Uses the current body weight, so changing it changes past estimates.
3. Unknown. It is left out of the sum and the card says how many workouts are missing.

| MET | When |
|---|---|
| Mean of its exercises: `treadmill-run` 8.0, `rowing-machine` 7.3, `bike-erg` 6.8, `treadmill-walk` 3.8 | Every exercise is one of these four (codes 12150, 02070, 01200, 17355) |
| 5.0 | It has a block (02035, circuit training, moderate effort) |
| 3.5 | Anything else (02054, resistance training, multiple exercises) |

Source: 2024 Adult Compendium of Physical Activities, pacompendium.com; 1 MET is about 1 kcal/kg/h
(pmc.ncbi.nlm.nih.gov/articles/PMC10818145). Which code applies to each workout is our choice. The
Compendium "does not reflect precise individual EE values", so "≈" is always shown. It includes energy
at rest: compare it with the watch's total calories, not the active ones.

The week total has "≈" if any part is estimated. With no known kcal: if the body weight is missing, the
card shows "–" and links to Settings to add it; otherwise only "–". A week without workouts shows 0 kcal.
"N workouts not counted" is shown for this week only, not for last week's total.

## Shared acceptance criteria
- Everything works offline and signed out, with no network request.
- At 320, 390 and 1280 px and by keyboard: no horizontal scroll, nothing cut off, visible focus,
  accessible names, targets at least 44x44 px.
- Workouts, backups and a workout in progress from before this change work as before.
- `npm test` and `npm run build` pass.

## Out of scope (all three)
Distance or kcal per exercise, Apple Health, goals, notifications, choosing a date range, charts per
exercise, estimated 1RM, sharing, syncing the body weight, body weight history, editing the duration of a
workout, changes to Profile's weekly stats.

---

## T45. Save kcal, km and body weight

**Problem:** The app stores no calories, distance or body weight, so a weekly summary has nothing to show.
**Goal:** Type kcal and km when finishing or later, and body weight once per device.
**Priority:** P1

### Acceptance criteria

**Finish**
- [ ] Given at least one ticked set, when I tap Finish, then the Finish sheet always opens, with two
  optional fields: "Kcal from my watch" (`inputmode=numeric`, hint: use total calories) and "Distance
  (km)" (`inputmode=decimal`, comma accepted). With both empty, finishing takes one more tap.
- [ ] Given the sheet opens, then no field has focus (no keyboard). Unticked sets, routine changes and
  their buttons work as in T38.
- [ ] Given values typed, when I go Back, or reload the app, and tap Finish again, then they are still
  there.
- [ ] Given the sheet is open for some minutes, when I confirm, then the workout ends when I tapped
  Finish. After Back, the next tap counts.
- [ ] Given a kcal or km out of range, when I confirm, then nothing is saved and the error shows under
  that field (`role=alert`, `aria-invalid`, `aria-describedby`), with focus on the first invalid one. Empty
  and 0 mean "no value".

**Workout detail**
- [ ] Given any finished workout, old or new, then the detail shows both fields, with the same rules as
  above. "Save changes" saves them; clearing one removes it from the workout.
- [ ] Given no typed kcal and a known estimate, then the field is empty and its help text is
  "≈ 310 kcal estimated". With no body weight, it is a link to add it in Settings. With a typed value or no
  valid duration, there is no help text.
- [ ] Given I edit kg / reps, then kcal and km are kept.

**Settings**
- [ ] Given Settings, then there is a "Body weight (kg)" field with the text "Used to estimate calories.
  Stays on this device and in your backup." A valid value is saved when I leave the field; clearing it
  removes it; an invalid one shows an error and keeps the previous value. As it
  is checked on leaving the field, the error does not pull the focus back.

**Backup and sync**
- [ ] Given a backup made now, when I import it, then kcal, km and body weight come back. Given one
  without body weight, then the current one is kept.
- [ ] Given a backup with an invalid `kcal`, `km` or `bodyKg` (wrong type or out of range), then it is
  rejected with a readable error and nothing changes.
- [ ] Given I am signed in, then typed kcal and km reach the other device; the body weight is not sent.

**Quality**
- [ ] Unit tests: finish with, without and with invalid kcal / km; each row of the MET table; typed value
  wins; no body weight; duration 0, negative, 4 h and over 4 h; valid and invalid backups.
- [ ] The fields match spec section 10 in the three screens (place, labels, help and error texts, one column
  at 320 px) and the mockup's "T45 fields" view. They work by keyboard and errors are announced.

### Notes
- Where: `src/logic.ts` (`Workout`, `Active`, `finishWorkout`, `Backup`, `validateBackup`, new kcal
  function), `src/workout.tsx` (`finish`, `FinishSheet`), `src/history.tsx` (`Detail`),
  `src/settings.tsx`, `src/db.ts` (`exportData`; `replaceAll` must write `bodyKg` in its one
  transaction).
- **Replaces in T38:** "it saves with no sheet" and "the workout ends when I press the final button".

---

## T46. Calculate the dashboard metrics

**Problem:** Only this week's workouts, time and volume are calculated today.
**Goal:** Pure, tested functions that give the dashboard every number in "Metrics".
**Priority:** P1
**Needs:** T45

### Acceptance criteria
- [ ] Given workouts, exercises (deleted ones included), body weight and the current time, then every
  metric in the table is returned as defined there, as raw numbers (the screen formats them).
- [ ] The result has everything in spec section 11:
  - current streak, best streak and the 13 week counts;
  - heaviest set: kg unrounded, name, date;
  - the facts in order, at most 3;
  - each day of this week: date, past / today / future, number of workouts, **typed kcal, estimated kcal and
    number of workouts with unknown kcal as three separate values**, and km or none;
  - this week and last week: kcal (or unknown), km (or none) and **whether the kcal include an estimate**;
    for this week, also the number of workouts and how many have unknown kcal;
  - whether there is a body weight;
  - each of the 14 days: date, number of workouts, minutes (or unknown); total minutes (or unknown) and
    workouts;
  - the 7 muscle group counts, in the spec's order.
- [ ] The Monday rule exists once in the code, shared with `weekSummary`, whose results do not change.
- [ ] Streak tests: this week trained; not trained yet; last week missed; several workouts in one week;
  Sunday 23:59 and Monday 00:00; over New Year; over a clock change; best streak longer than the current.
- [ ] Heaviest set tests: tie, set with 0 reps, only 0 kg, 2 decimals (61.25), deleted exercise.
- [ ] Facts tests: each minimum, each tie rule, a timed exercise with kg, 13-week limit, more than 3
  available.
- [ ] Week tests: only typed, only estimated, mixed, some unknown, all unknown, no workouts, no km; one
  day with a typed and an estimated workout, and one with a known and an unknown; last week with typed only,
  with an estimate, all unknown and empty.
- [ ] 14 days tests: first and last day, two workouts in a day, unknown duration alone and next to a
  known one in the same day, all unknown, each muscle group, deleted exercise.
- [ ] No workouts at all, one workout, and a workout dated in the future give no error, `NaN` or
  `Infinity`.

### Notes
- In `src/logic.ts`. No DOM, no IndexedDB. Test dates are made up: the repo is public.

---

## T47. Add the Dashboard tab with charts that fill in

**Problem:** To know how training is going, I have to open workouts one by one.
**Goal:** A tab that shows it at a glance, with charts that visibly fill with data each time it opens.
**Priority:** P1
**Needs:** T46

### Acceptance criteria

**Navigation**
- [ ] Given the bottom bar (and the desktop sidebar), then the tabs are Home, Workout, Dashboard and
  Profile; Dashboard has the new icon of spec section 2. It opens `#/dashboard` and is marked as current. At 320 px
  the four labels are readable and not cut off.
- [ ] The mini-bar of an open workout works on this screen as on the others.

**Content**
- [ ] Given finished workouts, then from top to bottom there are: (1) a wide card split by a vertical
  line, weeks in a row on the left, heaviest set and curious facts on the right; (2) a wide card "Weekly
  summary" with kcal and km; (3) two cards side by side, the left one wider: time per day and sets by
  muscle (titles "Time" and "Sets"), both labelled "Last 14 days". The order and the split stay at 320 px.
- [ ] Every number matches T46 for the same data. Numbers use the device's separators, as `fmtKg`
  does; the mockup's "119,000" is only an example. Heaviest kg: up to 2 decimals; km: up to 1.
- [ ] At 320, 390 and 1280 px it matches the mockup and the spec in layout (section 3), type (4), colours (5)
  and charts (6).
- [ ] Typed, estimated and unknown kcal are told apart in greyscale: solid, striped with "≈", dashed "?".

**Little or no data**
- [ ] Given no workouts, then there is one empty state with a button to Workout, and no empty charts.
- [ ] Given one workout, or a Monday with none this week, then every card shows real values or the text
  of the "Little or no data" column. No sample data.
- [ ] Given workouts this week, no body weight and no typed kcal, then the kcal place shows "–" and links to
  Settings.
- [ ] Given the data cannot be read, then an error with a retry button shows, not an endless animation.
- [ ] Every state of spec section 8 is built, with its texts.

**Motion**
- [ ] Given I open the tab, then marks and numbers start at zero and fill little by little with the order,
  delays, durations and curve of spec section 7. It happens every time I enter.
- [ ] Each of the three rows starts when it is on screen, in cascade: never before 0, 350 and 700 ms after the
  data is read. A row below the fold starts when I scroll to it. There is no other wait.
- [ ] With all rows on screen, everything ends within 2.5 s. Scroll and taps work during it.
- [ ] While bars rise, the kcal, km, time and sets totals match what has risen; each ends at the T46 value.
- [ ] No element changes its layout position while numbers count or charts fill, except the unit next to a
  counting number ("kg", "kcal"), which may move with it.
- [ ] Given a sync changes the data while I am here, then all rows show the new values in their final state,
  with no replay. Resizing does not replay either.
- [ ] Given `prefers-reduced-motion: reduce`, then the final state shows on the first frame.
- [ ] Given I leave in the middle, then no animation frame or observer keeps running and there is no console
  error.
- [ ] Only `transform` and `opacity` are animated on marks (plus the number text): no `stroke-dashoffset`, no
  `transition: all`, no width or height.
- [ ] **Needs a real iPhone (the owner checks it):** with `seed(600)` the fill is smooth and scrolling works
  during it.

**Accessibility**
- [ ] Each chart has a text alternative with its title and all its values (texts in spec section 9). Screen readers get the final
  values, never the numbers in between, and no live region announces the motion.
- [ ] No information depends on colour alone or on hover. Text contrast is at least 4.5:1, and chart marks
  3:1 against the card. No new colour tokens (spec section 5).

**Quality**
- [ ] Charts are SVG or CSS made in the project; `package.json` has no new dependency.

### Notes
- Where: new `src/dashboard.tsx`, `src/main.tsx` (`tab`, `nav`, page), `src/ui.tsx` (`PATHS`),
  `src/style.css`. Reuse `Header`, `EmptyState`, `useSynced`.
- Spec section 13 is included in the criteria above and in T45.
- The mockup computes its metrics with made-up shortcuts: take the look and the motion from it, the numbers
  from T46.

---

## T48. Import real workout data from the watch

**Status:** Pending: blocked on the owner's test and his OK to use Intervals.icu. Do not start before both.
**Problem:** kcal are estimated or typed by hand, although an Amazfit watch with Zepp already measures them.
**Goal:** Real kcal, duration, average / max heart rate, and km when the watch records distance. Zero cost,
one user, iPhone first, and the app stays a PWA.
**Priority:** P2

Researched 2027-01-02. **Not tested with a real Zepp account.**

### Route: Amazfit -> Zepp -> Intervals.icu -> PWA
- Official link: https://os.zepp.com/news/train-smarter-with-trainingpeaks-and-intervalsicu
- API schema: https://intervals.icu/api/v1/docs (`start_date`, `elapsed_time`, `distance`, `calories`,
  `average_heartrate`, `max_heartrate`, `source`, which includes `ZEPP`).
- A CORS preflight from `https://davids89.github.io` with the `Authorization` header was accepted, so the PWA
  should be able to call it without a server.
- Free personal key, 5,000 requests a day: https://forum.intervals.icu/t/api-access-to-intervals-icu/609.
  Terms: https://www.intervals.icu/api-terms/
- User reports: https://forum.intervals.icu/t/amazfit-zepp-support-available/107652

### The test (owner, before any code)
1. In Zepp, note the start, duration, kcal and average heart rate of a recent strength session.
2. Create a free Intervals.icu account. Settings > Amazfit: link activities only. Do not use Strava: its data
   is not served by the API.
3. Find the session there, or record a 5-minute one and open Zepp.
4. Compare the values and note the watch model.
5. Check the API with his own key. Never paste the key in a chat or the repo.

### Open questions
- Does his model send strength sessions with kcal and heart rate?
- Are the kcal active or total? (Our estimate is total.)
- Does Zepp data stay available in the API?
- A third company would store his workouts and heart rate: this needs his OK.

### Design
- Optional `measured` object on the workout (source, id, start, end, kcal, km, heart rate). It syncs and goes
  in the backup, with no SQL.
- Link by time: overlap of at least 50% of the shorter session, 10 min tolerance. Ignore the activity type
  (strength has appeared as "Run"). Do not link a session over twice the workout's length. Never add up
  duplicates, never create workouts.
- Precedence: typed, then measured, then estimated.
- Write with the row's `updatedAt` + 1, after re-reading the row in the same transaction, so a real edit
  always wins.
- Key: typed in Settings and kept only on that device; never in sync, backup, repo or build. Risk: other
  GitHub Pages sites of the same account share the browser origin and could read it.
- Likely files: `src/logic.ts`, `src/db.ts`, new `src/watch.ts`, `src/settings.tsx`, `src/history.tsx`,
  `src/dashboard.tsx`, `src/logic.test.ts`, `docs/product.md`.

### Phases
0. The test. 1. Key, fetch, automatic link, values with their source in the detail and dashboard.
2. "Not this workout", manual link, unlinked sessions.

### Fallback and rejected options
- **Fallback:** Apple Health through an iOS Shortcut with the free Actions app (iOS 26+), run when Zepp is
  closed, posting to a Supabase RPC with a write-only hashed token and a separate table. Less certain: what
  Zepp writes to Health is unconfirmed. "Apple Watch Workout" triggers do not apply.
- **Rejected:** React Native (rewrites every screen; free signing expires every 7 days); own REST server
  (Supabase is enough); Strava API (paid subscription since June 2026); unofficial Zepp APIs; a Zepp OS app
  (its workout history gives only start time and duration). Reconsider native only for live heart rate, a
  watch app or a paid Apple account.

---

# Redesign v3: Legs Tomorrow (T49-T50)

A full new look ("Meet Day") and a new visible name, so the app has its own identity. Same screens, same
actions, same data.
Source: `docs/designs/identity-v3-spec.md` ("spec" below), the mockup `docs/designs/identity-v3.html`, the
stylesheet `docs/designs/identity-v3.css`, and `docs/designs/brand/` and `docs/designs/fonts/`.
Status: approved by the owner (2027-01-02). T49 and T50 built in the working tree (2027-01-02), not committed.
Order: T49, T50 (same files, one developer).
Both go to `main` together, so the phone never shows half an identity.

## User decisions (2027-01-02)
- Direction A, "Meet Day". One theme.
- Visible name "Legs Tomorrow"; "Legs Tmrw" under the iPhone icon.
- App icon: the lifter with a huge torso and toothpick legs.

## How to read the spec
- For a value (size, colour, spacing) the CSS wins; for behaviour, the spec text wins.
- It replaces the look criteria of older tasks (colours, glass, radii, icons). Their behaviour, touch target and
  reduced motion criteria still apply (spec section 12).
- **Gold:** section 2 says gold is only "go" or "you are here", but the approved CSS and section 7 also use it
  for links, focus, warnings, banners and the mini-bar. Those are right. The rule applies to **buttons**: gold
  fill only on the next or main action.

## Shared acceptance criteria
- [ ] **Nothing lost:** every row of the coverage table (spec section 13) is present and works as before, at
  390 and 1280 px. States that cannot be triggered locally (sync states, sign-in code, update banner, dashboard
  error) are checked with a temporary local stub that is not committed.
- [ ] **Data is safe:** none of these change: IndexedDB name `solo-hevy`, its stores and version; backup format
  and its `app: 'solo-hevy'` check; `sh-email`, `hideInstallBanner` and `sh-*` events; Supabase project, tables,
  bucket and columns; `REPO`, `BASE`, manifest `start_url` and `scope`, site URL. The manifest still has no `id`.
- [ ] Given data saved with the version on `main`, when this version opens on the same origin, then routines,
  workouts, photos, body weight and a workout in progress are all there.
- [ ] Given a backup exported with the version on `main`, when I import it, then it imports with the same counts.
- [ ] Given I use every screen signed out, when I watch the network, then every request goes to the app's own
  origin (Supabase only when sync is configured).
- [ ] `npm test` and `npm run build` pass. `package.json` has no new dependency.

## Out of scope (both)
- Any behaviour change, including the optional list in spec section 15. T48. A light theme.
- Renaming the repo, the URL, the npm package or any internal identifier.

---

## T49. Apply the Meet Day look to every screen

**Problem:** The app still looks like a copy of Hevy.
**Goal:** Every screen has the new colours, type, sizes, icons and motion, online and offline. The name and
app icon stay until T50.
**Priority:** P1

### Acceptance criteria

**Look**
- [ ] At 320, 390 and 1280 px every screen matches the mockup in layout, colour, type and spacing, with no
  sideways scroll. The name and brand mark are left for T50.
- [ ] All 21 icons are the ones in spec section 5: solid, no stroke.
- [ ] A 70-character exercise name wraps without clipping. At 320 px, `1140.25` is fully visible in the kg box.
- [ ] No hard-coded colour in `style.css` outside the `:root` token blocks.

**Details that need markup (spec section 9)**
- [ ] Given a workout with unticked sets, then exactly one row has `next`: the first unticked one **as shown on
  screen**, going round by round inside a block. With every set ticked, no row has it.
- [ ] Given I tick, untick, add or delete a set, then `next` moves to the right row at once.
- [ ] Finish is a white outline while any set is unticked, and gold when all are ticked. It can be tapped in
  both cases, as today.
- [ ] In the picker, Cancel is quiet and Create is a white outline; neither is gold.
- [ ] Given a heaviest set whose formatted number has more than 5 characters, then it uses the `long` size and
  fits at 320 px.

**Same use**
- [ ] Logging a set takes the same taps as before. Tick, set number, kg, reps and menus are at least 44 x 44 px.
- [ ] Kg and reps still select their value on focus. Swipe to delete, sheets, Escape and focus return work as
  before.

**Fonts**
- [ ] Given a build opened once, when I go offline and reload, then titles and text use the Sofia fonts
  (`document.fonts`), and the icons show.
- [ ] The built font URLs, preloads included, start with `/solo_hevy/`. `OFL.txt` ships next to the fonts and
  `CREDITS.md` has a fonts line.

**Accessibility**
- [ ] `scripts/contrast.mjs` checks the pairs of spec section 2 plus `bad-text / surface-2` (mini-bar trash),
  with both the mobile and the desktop tokens, and fails if one drops under its minimum (4.5:1 text, 3:1
  control borders).
- [ ] Every control has a visible focus ring, on blue and on white. The skip link works.
- [ ] Given `prefers-reduced-motion: reduce`, then there is no scale, slide, lamp animation or spin.

### Notes
- Spec: sections 2-5, 7-11, and section 9 items 1, 3, 4, 5, 7 plus the fonts part of 6. Slices 1-3 of section 14.
- Files: `src/style.css`, `src/ui.tsx`, `src/workout.tsx`, `src/exercises.tsx`, `src/dashboard.tsx`,
  `scripts/contrast.mjs`, `vite.config.ts`, `index.html` (preload), `public/fonts/`, `CREDITS.md`.
- `next`: use the order from `group(...)`, not `a.exercises`; they can differ when there are blocks.
- `contrast.mjs` reads only the first `:root` and the old glass tokens, so it crashes with the new CSS: it has
  to change in this task.
- Ticked sets and lamps animate again when the workout screen is reopened, because the CSS animates on mount.
  Same as the mockup; not a bug.

---

## T50. Rename the app to Legs Tomorrow with its own logo and icon

**Problem:** The name, sidebar, sign-in page and icon still say "Solo Hevy" with a placeholder dumbbell.
**Goal:** The new name, mark and icon everywhere the owner sees them, without touching any stored data.
**Priority:** P1. Needs T49.

### Acceptance criteria
- [ ] The desktop sidebar and the desktop sign-in page show the mark plus "Legs Tomorrow" as live text. The mark
  is hidden from screen readers, and the sidebar one still links to Home.
- [ ] The tab title, manifest, `theme-color` and `apple-mobile-web-app-title` have the values of spec section 6.
- [ ] The built manifest lists the 192, 512 and 512 maskable icons. They and `icon-180.png` are the files from
  `docs/designs/brand/`, and all of them are available offline.
- [ ] Given a file that is not a backup, when I import it, then the error says "Not a Legs Tomorrow backup" and
  nothing changes.
- [ ] Given I export, then the file is `legs-tomorrow-YYYY-MM-DD.json` and its content still says
  `app: 'solo-hevy'`. Old `solo-hevy-*.json` files still import.
- [ ] Given a search for "Solo Hevy" (that spelling) in `src/`, `index.html`, `vite.config.ts` and `README.md`,
  then there are no matches. `solo-hevy` and `solo_hevy` remain where they are identifiers or URLs.
- [ ] `scripts/icons.mjs`, its `icons` script and its README line are gone.

### Notes
- Spec: section 6, and section 9 items 2 and 6. Slice 4 of section 14.
- Files: `src/main.tsx`, `src/login.tsx`, `src/ui.tsx` (one shared brand component), `src/logic.ts`,
  `src/settings.tsx`, `vite.config.ts`, `index.html`, `public/`, `README.md`, `package.json` (script only).
- `brand/mark.svg` is filled with `#fff`: use `currentColor` in the app.
- The Supabase email template may show the old name. It is a dashboard setting for the owner, not code.

---

## Release note for the owner (T49 + T50)

1. Accept "Update now" in the app. The new look arrives with a normal update.
2. The iPhone will probably keep the old name and icon. **Not verified:** this comes from forum posts and
   third-party guides, not from Apple.
3. To get the new ones you may need to remove the app from the Home Screen and add it again from Safari.
   **Removing it may delete the data on the phone.** Before that:
   - finish or discard the workout in progress: it is not in sync or in the backup;
   - Settings > Export, then Save, and check that the file is in Files or iCloud;
   - Settings > Account and sync says "Synced".
4. Then sign in again, or import the backup. Type your body weight again if you only signed in: it does not sync.

**Checks that need the real iPhone (owner):** start in airplane mode with the new fonts, top and bottom safe
areas, keyboard over the kg and reps boxes, and reading the screen in gym light.
