# Design system v2 (proposal, not yet approved)

Base: `src/style.css` today and `docs/designs/spec.md` section 2. Mockup: `docs/designs/redesign-v2.html`.
Same identity (dark, iOS greys, blue, floating pill tabs, system font). No schema, route or behaviour change.
Skills used: `apple-design` (materials, press feedback), `animate` / `animation-performance` (easing, properties),
`mobile-native` (tap highlight, safe area, theme-color).

Decision: the app stays **dark only** (gym, OLED, one user). No light theme in this redesign.

## 1. Audit of what exists (priority order)

| P | Problem | Where | Fix |
|---|---|---|---|
| P0 | White on `--acc #0a84ff` is **3.65:1** (spec.md says 3.9). The labels are 18 px bold, which is NOT "large text" (needs 18.66 px bold), so 4.5:1 applies. Fails. | `button.pri`, `.pill` (Finish, Start Routine, Add Exercise) | `--acc` fill becomes `#0a6cdc` (5.01:1) |
| P0 | Control boundaries: `--line #2a2a2c` on `--card-2` is **1.03:1**. Inputs are told apart only by fill (1.4:1). Fails WCAG 1.4.11 (3:1). | every `input`, `select` (weights, reps, search, title) | new `--line-strong #7c7c82` border on inputs (3.36:1 on surface-2) |
| P1 | `--dim #8e8e93` on `--card-2` is 4.27:1 and on the done-set tint 3.94:1 (patched locally with `#a1a1a6`). `--bad` on `--card-2` is 4.09:1. | `.dim` inside menus / done sets; `button.bad` inside `.menu` | `--dim #9a9aa0` (4.98 on surface-2, 4.59 on done); `--bad-text #ff6961` for text |
| P1 | Tab bar is opaque `--card`; making it translucent naively fails: dim text over a white avatar behind it is **2.05:1**. The app has white thumbnails (`--thumb-bg:#fff`), so this is the real case. | `nav`, `.minibar` in `style.css` | glass `rgba(28,28,30,.92)` + blur, fallback solid, section 3 |
| P1 | `theme-color` is `#111111` but the page is `#000`: a visible band at the iOS status bar. | `index.html` | `#000000` |
| P1 | Input focus swaps `border` 1px to 2px, shifting the layout 1px. | `.wset input:focus`, `.rtitle:focus` | focus = outline, no border-width change |
| P2 | Off-token colours: `#a1a1a6`, `#3a3a3c`, `#6e6e73`, `#ff9f0a`, `#3a2f0b`, `#ffd`, `rgba(48,209,88,.15)` gradient hack. | `style.css` | become tokens (section 2) |
| P2 | Three list patterns (`.row`, `.prow`, `.card`), two section styles (`.sec`, `.sect`), 10 px vs 16 px card padding, 13/14 px dim sizes. Visual noise. | routines, exercises, history | one `.card` (16 px), one `.list-row` (hairline), one section title |
| P2 | No press feedback (taps feel dead), default grey tap flash on iOS. | all buttons | `:active` scale .97 100 ms, `-webkit-tap-highlight-color:transparent`, `touch-action:manipulation` |
| P2 | Motion: `ease-out` (weak curve), sheet 200 ms but desktop dialog 150 ms and menu 150 ms without a shared scale; no exit animations (menu and sheet unmount instantly); colour changes are instant. | `@keyframes up / rise / fade` | motion tokens, section 5 |
| OK | Good already, keep: animations only on `transform`/`opacity`, swipe uses transform, reduced motion handled by `no-preference` gating, no `transition: all`, focus ring 7.4:1, 44 px targets, `content-visibility`. | | |

## 2. Tokens

Colour (dark):

| Token | Value | Use | Change |
|---|---|---|---|
| `--bg` | `#000` | page | same |
| `--surface` | `#1c1c1e` | cards, rows | renamed from `--card` |
| `--surface-2` | `#2c2c2e` | inputs, round buttons, pressed, menus | renamed from `--card-2` |
| `--line` | `#2a2a2c` | decorative hairlines only | same |
| `--line-strong` | `#7c7c82` | input / select borders | new |
| `--fg` | `#fff` | text | same |
| `--dim` | `#9a9aa0` | secondary text, 13 px minimum | was `#8e8e93` |
| `--acc` | `#0a6cdc` | fills (primary button, pill, done badge) | was `#0a84ff` |
| `--acc-text` | `#409cff` | blue text, icons, focus ring, active tab | same |
| `--bad` | `#ff453a` | fills and icons | same |
| `--bad-text` | `#ff6961` | red text (Discard, Sign out) | new |
| `--ok` | `#30d158` | done check, live dot | same |
| `--warn` | `#ff9f0a` | overdue backup | now a token |
| `--warn-bg` / `--warn-fg` | `#3a2f0b` / `#fff3c4` | banner | now tokens |
| `--done` | `#1f3727` | completed set row (solid, replaces the gradient) | new |
| `--glass` | `rgba(28,28,30,.92)` | tab bar, mini-bar | new |
| `--avatar` | `#6e6e73` | initial avatar (white text 5.07:1) | token |

Type (system font, no web fonts): title 28/700 (-0.02em), section 20/600, card title and body 17/400-600,
secondary 14 (`.dim`), caption 13 (stat labels, column heads, previous), tab label 12/600. Inputs stay 16 px minimum (iOS zoom).
Numbers use `font-variant-numeric: tabular-nums` (timer, volume, sets).
Spacing: 4 8 12 16 24 32 only. Card padding 16, gap between cards 12, screen padding 16 (24 on desktop).
Radius: 8 (set number, chip), 12 (control, card), 16 (dialog), 999 (pill, tab bar).
Shadow: none on cards. Floating things only: tab bar `0 8px 24px rgba(0,0,0,.5)` plus inner `0 0 0 1px rgba(255,255,255,.08)`; dialog `0 16px 48px rgba(0,0,0,.6)`.

## 3. Bottom navigation (glass)

- Bar: `position:fixed; left/right:16px; bottom:max(16px, env(safe-area-inset-bottom))`, 4 px padding, radius 999, `background: var(--surface)` by default.
- `@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))`: `background: var(--glass); backdrop-filter: blur(24px) saturate(180%)` (include the `-webkit-` prefix for Safari).
- The fallback is the solid `--surface`, so text never depends on what is behind it. Also use the solid fallback under `@media (prefers-reduced-transparency: reduce)`.
- Why .92: contrast is checked against the worst background, a pure white thumbnail. At .92 the dim label is 4.84:1, the active blue label 4.79:1, white 13.6:1. At .85 the blue label would be 3.77:1 (fails). Do not lower the alpha without re-running the table.
- Labels: 12/600 (bold helps legibility over blur), icon 24, item min-height 52. Active item: `--acc-text` text plus `rgba(255,255,255,.10)` pill; inactive `--dim`. Never colour alone: the active pill and `aria-current="page"` carry it too.
- Mini-bar uses the same glass recipe, sits 12 px above the bar (`bottom: calc(max(16px, safe) + 70px)` as today).
- Content bottom padding stays `safe-area + 88px` (+56 with mini-bar) so the last row can scroll clear of the bar.
- Desktop >= 900 px: sidebar is solid `--bg` with a hairline, no glass (nothing scrolls under it). Mini-bar there is solid `--surface`.
- Hover (`@media (hover:hover)` only) on inactive items: `background: var(--surface)`, `color: var(--fg)`.

## 4. Components (reuse, restyle; no new component except where marked)

- **Button**: height 44 (primary 48), radius 12, label 17/500. `.pri` white on `--acc`, 17/600. `.ghost` blue text on transparent (replaces `.pill.ghost` and the "+ Add Set" dark button). `.bad` red text on transparent (Discard: stop styling it as a card-coloured button). `:active` scale .97.
- **Pill action** (Finish, Save, Cancel): 44 high, radius 999, 17/600.
- **Round button**: 44, `--surface-2`. Icon-only needs `aria-label` (already true).
- **Input**: `--surface-2`, 1 px `--line-strong`, radius 12; focus = 2 px `--acc-text` outline, no border change. Routine title stays an underline field: bottom border `--line-strong`.
- **Card** (`.card`, one pattern): `--surface`, radius 12, padding 16. `.row` and `.prow` become the hairline **list row** (padding 12 0, `--line` divider, min-height 64).
- **Header**: one large title (28/700) for the 3 tabs; 3-slot bar (17/600 centred title) for workout, sheets, editor. Same as today, drop the third size.
- **Stat**: label 13 `--dim` above value 20/600 tabular. Used on Home cards, workout strip, Profile.
- **Set row**: grid `44 / 1fr / 56 / 56 / 44`; done = `--done` solid tint, check button `--ok` with black glyph (10.4:1).
- **Menu**: `--surface-2`, radius 12, shadow, items 44 high, destructive item `--bad-text`.
- **Sheet / dialog**: mobile full screen `--bg`; desktop centred 560 px, radius 16, scrim `rgba(0,0,0,.6)`. Unchanged structure (T21).
- **Banner**: `--warn-bg`/`--warn-fg`, 14 px. The "Add to Home Screen" banner is shown only when not standalone and is dismissible for the session (proposed, see questions).
- **Empty state**: icon 40, title 17/600, one dim line, one primary action. Same as `EmptyState`.
- **Textarea** (T40, new): same underline as inputs (1 px `--line-strong`, 2 px `--fg` on focus), 16 px, 3 rows, grows with its text (`field-sizing`), no resize handle.
- **Block** (`.card.block`, T40, new): the card plus a 1 px `--line-strong` border (4.10:1 on `--surface`); `--bad` when invalid. Exercises inside are sections split by `--line` hairlines, never nested cards. Overline "Block N" 13/600 `--dim`.
- **Rounds chip** (`.x`, T41, new): "x3", 14/600 tabular on `--surface-2`, radius 8, padding 2 8. Not interactive.

## 5. Motion

| Token | Value | Use |
|---|---|---|
| `--ease-out` | `cubic-bezier(.23,1,.32,1)` | all entrances and state changes |
| `--t-press` | 100 ms | button `:active` scale .97 |
| `--t-fast` | 150 ms | colour / background change (tabs, hover, check), menu fade+4 px |
| `--t-sheet` | 220 ms | mobile sheet slide-up; desktop dialog fade + 8 px rise at 180 ms |
| exit | 120 ms, `ease-in` | sheet, menu, dialog leaving (needs a short unmount delay in the component; if the developer prefers, skip exits and keep entrances only) |

Rules: animate only `transform` and `opacity` (plus colour/background-color on small elements). Never `transition: all`, never width/height/top/left, no `will-change` except on the swipe row while dragging. Nothing may animate on every set tick; the 1 s timer text only changes text. Swipe settle stays `transform .15s var(--ease-out)`.
`prefers-reduced-motion: reduce`: no transform animation anywhere (no slide, no scale-on-press, no swipe settle); sheets and menus appear with a 100 ms opacity fade at most; colour transitions may stay.
Tap: `-webkit-tap-highlight-color: transparent` and `touch-action: manipulation` on buttons and links.

## 6. Screens (changes only)

- **main.tsx shell**: glass tab bar and mini-bar (section 3); banner restyled; `theme-color` `#000`. Hash routes unchanged.
- **history.tsx (Home)**: `wcard` becomes the single `.card` (16 px), title 20/700, date 14 dim, stats row with 24 px gap, max 3 exercises then "See N more" dim. Detail view reuses the set row grid; replace the inline `style="grid-template-columns..."` with a class.
- **workout.tsx**: top bar and stat strip stay; strip gets a hairline instead of the sticky solid block shadow. One primary (+ Add Exercise), Discard is a red text button, not a card-coloured one. Done rows use `--done`.
- **routines.tsx**: routine card = `.card` with title 17/700, one-line dim exercise list, full-width primary "Start Routine". Section titles use the single 20/600 style. Editor: underline title field, set rows as above.
- **exercises.tsx**: picker rows = hairline list row with avatar 40; search field uses the input style; filters as a `select` with `--line-strong` border.
- **profile.tsx / settings.tsx / login.tsx**: stats card (4 stats, 2 columns), account card, two tiles. Sign out is red text. Login desktop card unchanged.

## 7. Contrast table

See the table at the bottom of `docs/designs/redesign-v2.html` (all pairs, computed). Method: WCAG relative luminance, 4.5:1 normal text, 3:1 UI components and focus. Disabled controls are exempt (`--surface-2` with `--dim`).

## 8. Task split (proposal for the product manager)

Order by dependency. `style.css` is shared: R1 to R4 must merge in order; R5 to R9 touch different `.tsx` files but each also adds CSS, so merge one at a time or keep each screen's CSS in its own block.

| Task | Content | Files | Needs |
|---|---|---|---|
| R1 Tokens and contrast | New `:root` tokens (section 2), rename `--card` to `--surface`, replace every off-token colour, `theme-color #000`. No layout change. | `style.css`, `index.html` | none |
| R2 Base controls and motion | Buttons (pri, ghost, bad), inputs (`--line-strong`, outline focus), press feedback, tap highlight, motion tokens, reduced-motion block, hover only under `(hover:hover)`. | `style.css`, `ui.tsx` (class names only) | R1 |
| R3 Glass tab bar and mini-bar | Section 3, with fallback and `prefers-reduced-transparency`. Desktop sidebar unchanged except tokens. | `style.css`, `main.tsx` | R1, R2 |
| R4 Shared structure | One card, one list row, one section title, Header, Stat, Menu, Sheet and dialog motion (entrance, optional exit), banner. | `style.css`, `ui.tsx` | R1, R2 |
| R5 Workout | section 6 | `workout.tsx` | R4 |
| R6 Home and history detail | | `history.tsx` | R4 |
| R7 Routines | list and editor | `routines.tsx` | R4 |
| R8 Exercises and picker | | `exercises.tsx` | R4 |
| R9 Profile, settings, login | | `profile.tsx`, `settings.tsx`, `login.tsx` | R4 |
| R10 Verification | contrast re-check of every token pair (script), keyboard and focus on every screen, 320 px width, desktop 900+, reduced motion, tab bar over white thumbnails, no `backdrop-filter` fallback, real iPhone | none | all |

R5 to R9 are parallel. Shared acceptance criteria for all tasks: the list in `docs/tasks.md` ("Shared acceptance criteria"), plus: every token pair in section 7 stays at or above its ratio; animations use only transform/opacity; with reduced motion no element moves.
