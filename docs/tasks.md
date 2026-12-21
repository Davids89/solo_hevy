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
