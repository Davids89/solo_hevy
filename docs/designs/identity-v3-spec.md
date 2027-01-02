# Legs Tomorrow: identity v3 spec ("Meet Day")

Single source for the developer. Same app, same functionality, new identity: the look of a powerlifting meet
(platform blue, competition gold, white attempt boards, referee lamps) with gym humour in the name, logo and icon.

## 0. Files

| File | What it is |
|---|---|
| `identity-v3.html` | Mockup. Open it in a browser: screen list on the left, 320 / 390 / 1280 px, long-data toggle. Self-contained. |
| `identity-v3.css` | **Reference stylesheet. It replaces `src/style.css`** and uses the app's current class names. For any value (size, colour, spacing) it wins over this text; for behaviour, this text wins. |
| `fonts/` | 4 woff2 files and `OFL.txt`. |
| `brand/` | `icon.svg`, `icon-maskable.svg`, `icon-small.svg`, `mark.svg`, `wordmark.svg`, PNGs (180, 192, 512, 512 maskable). |
| `identity-v3-directions.html` | Phase 1 exploration, kept as a record. |

The mockup was made from the DOM of the running app with `identity-v3.css` and the new icons applied, so its markup is
the app's markup. The signed-in sync states, sign-in code step, dashboard load error, update banner and component sheet
were composed by hand (they cannot be triggered locally).

## 1. What changes and what does not

- Changes: colours, type, sizes, spacing, shape, borders, icons, motion, app name, icon and logo.
- Does not change: screens, routes, actions, fields, data, copy (except the app name), taps to log a set, breakpoints, gestures.
- One theme (dark blue), as today. No light theme.

### Warning for the build: do not rename these

Changing the visible name must **not** change any of them. Doing so can lose the owner's data or break the installed app.

- IndexedDB name `solo-hevy` (`db.ts`), its stores and version.
- Backup field `app: 'solo-hevy'` and the check `d.app !== 'solo-hevy'` (`logic.ts`, `db.ts`).
- `localStorage` `sh-email`, `sessionStorage` `hideInstallBanner`, events `sh-*`.
- Supabase project, tables, bucket and columns.
- `REPO = 'solo_hevy'` / `BASE`, manifest `start_url` and `scope`, the site URL. There is no manifest `id` today: do not add a different one.

### Warning for the release: the installed iPhone app

An already installed app will most likely keep the old name and icon (evidence is forum posts and third-party guides, not
Apple documentation: unverified). Getting the new ones means removing it from the Home Screen and adding it again, and
**removing it may delete its local data**. Before doing that: export a backup and check that sync says "Synced".

## 2. Tokens

All in `:root`; no hard-coded colour outside it (dashboard patterns included). At `min-width: 900px` only the tokens in the
Desktop column change: same hue, less chroma, so a large screen is calmer.

| Token | Mobile | Desktop | Use |
|---|---|---|---|
| `--bg` | `#0C2383` | `#131D4C` | page |
| `--surface` | `#07165A` | `#0C1338` | cards, bars, inputs of sets |
| `--surface-2` | `#1B34A0` | `#243269` | block header, mini-bar, disabled |
| `--line` | `#34489F` | `#33407A` | dividers only, never the only edge of a control |
| `--line-strong` | `#7E95EE` | `#7F8EC6` | control borders and underlines |
| `--fg` | `#FFFFFF` | same | text |
| `--dim` | `#C3CEFA` | `#C6CDEB` | secondary text |
| `--paper` / `--on-paper` | `#FFFFFF` / `#07165A` | same | title strips, done sets, menus, records board |
| `--paper-dim` / `--paper-press` | `#43508A` / `#E3E8FB` | same | secondary text and hover on white |
| `--acc` / `--acc-hover` / `--on-acc` | `#FFCF24` / `#FFDF6B` / `#07165A` | same | gold |
| `--bad` / `--bad-text` / `--bad-paper` | `#FF7A80` / `#FFA8AD` / `#B00E1A` | same | swipe Delete / destructive text on blue / on white |
| `--warn` | `#FFCF24` | same | warnings |
| `--avatar` | `#3450B8` | `#3B4B92` | exercise initial |
| `--thumb-bg` | `#FFFFFF` | same | behind exercise images (they are on white) |

Also `--selection`, `--lampbox`, `--scrim`, `--hover`, `--shadow-pop`, `--focus` (values in the CSS).

### Contrast (WCAG 2.x, computed; mobile / desktop)

| Pair | Ratio | | Pair | Ratio |
|---|---|---|---|---|
| fg / bg | 13.26 / 16.06 | | on-paper / paper | 16.52 |
| fg / surface | 16.52 / 18.01 | | paper-dim / paper | 7.63 |
| fg / surface-2 | 10.27 / 12.10 | | on-paper / paper-press | 13.53 |
| dim / bg | 8.54 / 10.20 | | bad-paper / paper | 7.18 |
| dim / surface | 10.64 / 11.44 | | on-acc / acc | 11.17 |
| dim / surface-2 | 6.61 / 7.68 | | on-acc / acc-hover | 12.60 |
| acc / bg | 8.97 / 10.86 | | on-acc / bad | 6.57 |
| acc / surface | 11.17 / 12.18 | | fg / avatar | 7.03 / 8.05 |
| acc / surface-2 | 6.94 / 8.18 | | line-strong / bg (control, 3:1) | 4.69 / 5.04 |
| bad-text / bg | 7.23 / 8.76 | | line-strong / surface (control) | 5.84 / 5.65 |
| bad-text / surface | 9.01 / 9.83 | | line-strong / surface-2 (control) | 3.63 / 3.80 |

### The gold rule

Gold means **"go" or "you are here"**, nothing decorative:

- primary action: start a routine, save, finish, add the first exercise;
- the current set (left bar, filled set number, tick ring);
- active tab or sidebar row (marker and icon), today in the charts, the streak.

So that gold never competes with itself: the block header is **blue with a white frame** (not gold); **Finish is a white
outline until every set is ticked**, then gold; "+ Add Exercise" under a list of exercises is a white outline; the picker's
Cancel and Create are not gold. Warnings (notice dashed border, "N sets not ticked", "Backup overdue") use `--warn` on text
or a dashed edge, never a filled button.

## 3. Type, space, shape

Families: **Sofia Sans Extra Condensed 800** (`--font-display`: titles, numbers, buttons) and **Sofia Sans 500-700**
(`--font-text`: everything else). Numbers in sets and stats use `tabular-nums`.

**Uppercase only for titles**: screen titles (`h1`), the sidebar and sign-in wordmark. Everything else keeps the case it has
in the code (the column labels SET, PREVIOUS, KG, REPS are already typed in capitals there).

| Role | Size / line-height |
|---|---|
| Streak number | clamp(100px, 36vw, 150px) / .84; more than 99: clamp(72px, 26vw, 110px) |
| Heaviest set | clamp(64px, 23vw, 92px); desktop 104px; `.long` variant smaller |
| Screen title `h1` | clamp(44px, 14vw, 60px) / .95 |
| Stat value | clamp(24px, 8vw, 32px) / 1.05 |
| Section / routine title input | 34px |
| Card title strips, `.sec`, block name | 24-28px / 1.05 |
| Bar title (`.bar3 h1`) | 26px (22 at 359 px and below) |
| List row, `h3`, round | 22px |
| Set inputs | 26px (21 at 359 px and below) |
| Button / primary | 22 / 24px |
| Body | 16px / 1.4 |
| Secondary / small / tab label | 14 / 13 / 13px (tabs 12 at 359 px and below) |
| Text inputs | 17px (never under 16: iOS zoom) |

- Spacing: 4, 8, 12, 16, 24, 32. Side gutter 16px; 12 at 359 px and below; 24 in desktop dialogs.
- Shape: **radius 0**. Only tick circles, lamps and the mini-bar dot are round.
- Borders: 1px row dividers; 2px controls; 3px block frame, tick ring, banner rule; 4px section rule and active tab;
  6px current-set bar (4px in blocks and at 359 px and below).
- Full-bleed: exercise cards touch the screen edges (not on desktop).
- Elevation: none, except popup menu and desktop dialog (`--shadow-pop`).
- Touch targets: at least 44 x 44 px; primary buttons 52px high; ticks 48px (44 at 320).

## 4. Fonts

| File | Weight | Size | Preload |
|---|---|---|---|
| `sofia-sans-extra-condensed-latin.woff2` | variable 1-1000 | 39.5 KB | yes |
| `sofia-sans-latin.woff2` | variable | 39.6 KB | yes |
| `sofia-sans-extra-condensed-latin-ext.woff2` | variable | 18.3 KB | no (loads only if a character needs it) |
| `sofia-sans-latin-ext.woff2` | variable | 18.7 KB | no |

- Licence: SIL Open Font License 1.1, "Copyright 2019 The Sofia Sans Project Authors
  (https://github.com/lettersoup/Sofia-Sans)". Ship `OFL.txt` next to the fonts and add a line to `CREDITS.md`.
  Subsets come from Fontsource; no request to any third party.
- Covers Spanish (á é í ó ú ü ñ ¿ ¡) and other Western and Central European letters (ł ą ő š ...), checked with
  "Łukasz, żółć, sóleo". Other scripts and emoji that the owner types fall back to the system font, glyph by glyph.
  The `≈` sign is not in these subsets and comes from the system font.
- Build: copy to `public/fonts/`, add `'fonts/*'` to `includeAssets` in `vite.config.ts` (**without it the fonts are not
  there offline**), keep the four `@font-face` rules with their `unicode-range`, `font-display: swap`, and add
  `<link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/...">` for the two latin files. Check in the
  built output that the `/fonts/` URLs got the `/solo_hevy/` base.

## 5. Icons

24 x 24, solid, `fill="currentColor"`, `fill-rule="evenodd"`, no stroke. In `ui.tsx` replace `PATHS` and the `<svg>`
attributes. All 21 names stay; the components that use them do not change. All are original drawings for this app.
Sync states differ by the sign inside the cloud (check, minus, cross, exclamation, none), plus text: never by colour alone.

```js
const PATHS = {
  home: 'M12 2L2 11h3v11h5v-7h4v7h5V11h3z',
  dumbbell: 'M1 10h2V7h3V4h3v7h6V4h3v3h3v3h2v4h-2v3h-3v3h-3v-7H9v7H6v-3H3v-3H1z',
  person: 'M9 2h6l2 2v4l-2 2H9L7 8V4zM3 22v-5l5-5h8l5 5v5z',
  dashboard: 'M3 12h5v9H3zM9.5 3h5v18h-5zM16 8h5v13h-5z',
  plus: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  close: 'M5.5 3L12 9.5 18.5 3 21 5.5 14.5 12l6.5 6.5-2.5 2.5-6.5-6.5L5.5 21 3 18.5 9.5 12 3 5.5z',
  search: 'M7 2h6l5 5v6l-5 5H7l-5-5V7zM8.500 5.500l-3 3v3l3 3h3l3-3v-3l-3-3zM14 17l3-3 6 6-3 3z',
  gear: 'M9.9 4.3L10.3 1.1L13.7 1.1L14.1 4.3L16.0 5.1L18.5 3.1L20.9 5.5L18.9 8.0L19.7 9.9L22.9 10.3L22.9 13.7L19.7 14.1L18.9 16.0L20.9 18.5L18.5 20.9L16.0 18.9L14.1 19.7L13.7 22.9L10.3 22.9L9.9 19.7L8.0 18.9L5.5 20.9L3.1 18.5L5.1 16.0L4.3 14.1L1.1 13.7L1.1 10.3L4.3 9.9L5.1 8.0L3.1 5.5L5.5 3.1L8.0 5.1zM10 8.5h4l1.5 1.5v4L14 15.5h-4L8.5 14v-4z',
  'chevron-down': 'M2 8.500l3-3 7 7 7-7 3 3-10 10z',
  'chevron-up': 'M2 15.500l10-10 10 10-3 3-7-7-7 7z',
  'chevron-left': 'M15.500 2l3 3-7 7 7 7-3 3-10-10z',
  trash: 'M9 2h6v3h6v3H3V5h6zM5 10h14l-1 12H6z',
  check: 'M2.500 12.500l3-3 4 4 9-9 3 3-12 12z',
  more: 'M3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4z',
  clipboard: 'M8 2h8v3h4v17H4V5h4zM7 11v2h10v-2zM7 16v2h10v-2z',
  cloud: 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800z',
  'cloud-check': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM7.300 13.600l1.900-1.900 2 2 4.400-4.400 1.900 1.900-6.300 6.300z',
  'cloud-slash': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM7 12h10v3H7z',
  'cloud-off': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM9.900 9.800L12 11.900l2.100-2.100 2.100 2.100-2.100 2.100 2.100 2.100-2.100 2.100-2.100-2.100-2.100 2.100-2.100-2.100L9.900 14l-2.100-2.100z',
  'cloud-alert': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM10.600 7.500h2.800v6.500h-2.800zM10.600 15.300h2.800V18h-2.800z',
  sync: 'M12 3a9 9 0 0 1 7 3.300V3h3v9h-9V9h4.200A5.500 5.500 0 0 0 6.800 10H3.200A9 9 0 0 1 12 3zM12 21a9 9 0 0 1-7-3.300V21H2v-9h9v3H6.800a5.500 5.500 0 0 0 10.400-1h3.600A9 9 0 0 1 12 21z',
}
```

Empty states keep `dumbbell` at 40px. The elephant of the dashboard does not change.

## 6. Brand

- **Name**: Legs Tomorrow. In the app the wordmark is **live text** next to the mark (`main.tsx` `.brand`, `login.tsx`
  `.lbrand`): `<svg class="brandmark">` (paths from `brand/mark.svg`, `fill="currentColor"`, `aria-hidden`) + `<span>Legs Tomorrow</span>`.
  Renaming is a text change. `brand/wordmark.svg` is also editable text (font embedded), for use outside the app.
- **Icon**: a lifter with a huge upper body, flexing, on two toothpick legs, on the gold platform line. The joke is the
  name. `icon.svg` for iOS and "any"; `icon-maskable.svg` keeps the figure inside the 80% safe circle; `icon-small.svg`
  (thicker legs) for sizes of 48px and under.
- **Label under the iPhone icon: "Legs Tmrw"** (9 characters; "Legs Tomorrow" is 13 and would be cut at about 12).
  iOS also lets the owner edit the label when adding to the Home Screen.

| Where | Value |
|---|---|
| manifest `name` / `short_name` | `Legs Tomorrow` / `Legs Tmrw` |
| manifest `theme_color`, `background_color` | `#0C2383` |
| manifest `icons` | 192, 512, plus `{ src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }` |
| `index.html` | `<title>Legs Tomorrow</title>`, `theme-color` `#0C2383`, new `apple-mobile-web-app-title` `Legs Tmrw` |
| `public/` | copy the PNGs from `brand/`; `scripts/icons.mjs` (placeholder dumbbell) and its `icons` script can go |
| `logic.ts` error text | `Not a Legs Tomorrow backup` (the check itself does not change) |
| `settings.tsx` backup file name | `legs-tomorrow-YYYY-MM-DD.json` (import does not look at the name; old files still import) |
| `README.md`, `docs/product.md` title, `CREDITS.md` | product manager's call |
| Supabase email template | may show the old name; dashboard setting, not checked |

## 7. Components and states

Hover applies only under `@media (hover:hover)`. Focus is `3px solid var(--focus)`, offset 2px: gold on blue, navy on white.
Active is `scale(.97)` (none with reduced motion).

| Component | Default | Hover | Disabled / other |
|---|---|---|---|
| Primary `.pri`, `.pill` | gold, navy text, 52px (header pill 48px) | `--acc-hover` | `--surface-2` fill, dim text |
| Outline `button`, `.wide` | 2px `--line-strong` | `--hover` wash | same as above |
| `.pill.line` (new), Finish, Add Exercise | 2px white | wash | |
| Quiet `.ghost` (+ Add Set / Round) | no border | wash | dim text, no fill |
| Destructive `.bad` | `--bad-text`, no border | wash | |
| Icon button `.round` | 48px square, `--surface` | wash | |
| Text field | underline 2px, optional placeholder dim | | focus: gold underline 2+2px; error: red underline + `.err` text with `role=alert` |
| Kg / reps box | `--surface`, 2px border, 26px condensed | | focus: gold border + inner ring; value selected on focus (as today) |
| Tick `.wck` | 48px circle, 3px white ring, faint check | | done: filled; `aria-pressed` as today |
| Set row upcoming / **next** / done | blue / gold left bar, filled set number, gold ring / **solid white row**, navy text, boxes become plain figures (still editable, border shows on focus), filled navy tick | | |
| Exercise title strip | white, thumb, underlined name (opens history), kebab | name underline turns solid | long names wrap, never truncate |
| Exercise complete | the tick column head shows three referee lamps ("good lift") when every set of the card or block is ticked | | decorative; state is already in each tick |
| Block | 3px white frame, `--surface-2` header, name, outlined `xN`, rounds with `--surface` bars, dashed "Rest N s before round K" | | invalid: red frame |
| Menu | white popup, navy text, delete in `--bad-paper` | `--paper-press` | opens upward if no room (unchanged logic) |
| Swipe | 88px `--bad` "Delete", navy text | | |
| Sheet | mobile full screen; desktop 560px dialog with 2px border over `--scrim` | | focus trap, Escape, backdrop as today |
| Notice (backup, sync) | 2px dashed gold, gold link, quiet Dismiss | | |
| Banners (install, update) | `--surface`, 3px gold bottom rule | | |
| Saved message | white bar with check; routine failure: gold bar | | `role=status` |
| Empty state | dumbbell, title, text, one primary button | | |
| Tab bar | solid `--surface`, docked; active: 4px gold top, white label, gold icon | wash | `aria-current` |
| Mini-bar | `--surface-2`, 3px gold top, dot, "Workout", gold timer, count, trash | | |
| Sync status | icon + text; error in `--bad-text` | | spin only while "Syncing..." |
| Native `confirm()` dialogs and file input | unchanged, system look, same texts | | |

## 8. Screens

- **Home**: title; sync and backup notices; one card per workout: white strip with title and date, Time / Volume / Sets
  band, up to 3 exercises with 56px image, "See N more", Load more. Empty state.
- **Workout tab**: "+ Start Empty Workout" and "New Routine" outlines; section rules; routine cards with white strip and
  kebab, one line of exercise names, gold "Start Routine". Two columns from 1280px.
- **Routine editor**: Cancel (quiet) / title / Save (gold) + kebab; large title field; full-bleed exercise cards; blocks;
  full-width "Add exercise" and "Add block".
- **Workout in progress**: sticky header (minimise, title, Finish) and Duration / Volume / Sets band; cards and blocks;
  full-width "+ Add Exercise" and "Discard Workout".
- **Finish sheet**: stats band, watch fields, lost sets, routine changes, sticky actions.
- **Picker**: Cancel / title / Create; search; muscle select; Recent and All with section rules.
- **Exercises**: back / title / New; search; rows of thumb, name, muscle, kebab; inline form (modal on desktop).
- **Exercise history**: close / name; image, muscle, count; one card per workout with white date strip.
- **Workout detail**: back / title / kebab; saved message; date line; watch fields; cards with set rows; "Save changes".
- **Dashboard**: streak as a giant gold number with a rack of square lamps; heaviest set on a white attempt board; 3-month
  facts; weekly kcal and km; Time and Sets side by side (three top blocks in a row on desktop). Data, states, texts,
  accessibility names and animation logic are `dashboard.tsx` as today.
- **Profile**: sync button + gear; 2 x 2 stats; Account card; Exercises and Backup tiles.
- **Settings**: back; Account; Body; Backup; Storage; Image credits.
- **Sign in**: back, title, intro, email then code, errors; on desktop a 400px card under the wordmark.

### Desktop (900px and up)
Calmer tokens; 232px sidebar (wordmark, four rows with 6px gold marker on the active one, sync status at the bottom);
content column 720px (dashboard 960px); sheets are dialogs; no install banner; mini-bar sits at the bottom of the sidebar.
Set columns widen from 600px (kg 112px, reps 80px). From 600 to 899px the column is capped at 640px, as today.

### Long content and large numbers
Names wrap everywhere (`overflow-wrap:anywhere`), including inside unbroken words. The only truncation is the one-line
exercise list of a routine card and the mini-bar count (both as today). Checked with 70-character names, 4-digit weights
with decimals, 3-digit reps, 6-digit volumes and 120 workouts. Very large stat values wrap onto a second line.

## 9. Markup changes the developer needs (the whole list)

1. `ui.tsx`: new `PATHS` and `<svg>` attributes (section 5).
2. `main.tsx`, `login.tsx`: brand mark + `<span>` (section 6).
3. `workout.tsx`: class `next` on the first unticked set row in DOM order (one row in the whole workout).
4. `ui.tsx` `PillAction`: accept a `class`; `exercises.tsx` picker: Cancel `ghost`, Create `line`.
5. `dashboard.tsx`: class `long` on `.kg` when the formatted number has more than 5 characters (e.g. "1.140,25"),
   as `.big.long` does for the streak.
6. Name, manifest, icons, fonts (sections 4 and 6).
7. `scripts/contrast.mjs` (run by `npm test`) expects tokens that no longer exist (`--done`, `--acc-text`, `--warn-bg`,
   `--glass`, ...) and will fail: replace its `pairs` with the table in section 2, and check the desktop `:root` too.

Everything else is CSS. `.wdur` keeps its markup but is no longer coloured.

## 10. Motion

Only transform, opacity and colour; no `transition: all`.

| What | Motion | Reduced motion |
|---|---|---|
| Press | scale .97, 100ms | none |
| Colour change (hover, done row, tab) | 150ms `--ease-out` | kept (colour only) |
| Screen change | fade 160ms | fade 100ms |
| Exercise cards, set rows | fade + 6px up, 160ms | fade 100ms |
| Menu | pop 150ms in, 120ms out | fade 100ms |
| Sheet | mobile slide up 300ms; desktop fade 220ms + rise 180ms; out 120ms | fade 100ms |
| **Tick** | check lands, scale .4 to 1 with slight overshoot, 220ms | instant |
| **Good lift** | three lamps hit one after another (0, 120, 240ms), 300ms each, from scale 2.2 | instant, lamps just appear |
| Swipe settle | 150ms | instant |
| Sync icon | spin 1s while syncing | still |
| Dashboard | unchanged, `dashboard-spec.md` section 7 (the cap line is now gold) | as there: final state |

## 11. Accessibility

- AA contrast in both token sets (section 2). Nothing relies on colour alone: done = white row + filled tick; next =
  left bar + filled number; active tab = top marker + white label; sync = cloud sign + text; error = text.
- Visible focus on every control, also on white strips and rows. Skip link kept.
- All existing `aria-*`, roles, labels, live regions, focus trap and focus return stay as they are. Brand mark and lamps are
  decorative.
- 44px targets; inputs 16px or more; safe areas as today, and in the installed app
  the root is at least as tall as the screen so bottom bars reach the real edge on short pages (iOS bug); `prefers-reduced-motion` above. There is no translucency left, so
  `prefers-reduced-transparency` has nothing to do.

## 12. Older design docs

| Document | Status | Behaviour rules that still apply |
|---|---|---|
| `spec.md` + Hevy references | look replaced | none new |
| `design-system-v2.md`, `redesign-v2.html` | **replaced** (tokens, type, shape, components, icons) | set logging layout order and gestures |
| `polish-v2.1.md` / `.html` | look replaced (glass bar, pills, radii) | select on focus, motion durations and easings, sheet behaviour, top safe-area cap |
| `dashboard-spec.md` / `.html` | colours, type and card look replaced | **all** metrics, definitions, states, texts, motion logic, screen-reader names |
| `exercise-blocks-spec.md` / `.html` | look replaced | **all** block behaviour, menus, limits, errors, rest texts |
| `finish-routine-history-spec.md` / `.html` | look replaced | **all** finish flow, prefill, routine update, history sheet |
| `responsive-auth-spec.md` / `.html` | look replaced | breakpoints, desktop shell, dialogs, sync status rules (its sign-in part was already outdated: the app uses an email code) |

The older acceptance criteria in `docs/tasks.md` about colours, glass and radii are replaced by this document; those about
behaviour, targets and reduced motion still apply.

## 13. Coverage

Taken from `src/*.tsx`. "Mockup" gives screen ids in `identity-v3.html` (`#s=<id>`).

| Screen | Actions, fields and data today | In the new design | Mockup |
|---|---|---|---|
| Shell | Skip to content | same, white chip | components |
| Shell | Install banner + Dismiss | top banner with gold rule | home-banners |
| Shell | Update available, Update now, "(reloads the page)" | top banner, gold button | home-banners |
| Shell | Tabs Home, Workout, Dashboard, Profile; hidden on workout, sign-in, editor | docked bar; sidebar on desktop | home, any 1280 |
| Shell | Sidebar brand (link home), sync status link | mark + wordmark; sidebar foot | home 1280, sync-states |
| Shell | Mini-bar: Workout, live time, N exercises / No exercise, open, discard (confirm) | same, above tabs / in sidebar | home-minibar, dashboard-minibar |
| Shell | Image full screen, tap to close | unchanged | lightbox |
| Home | Title; sync notice + Open sync; backup notice + Export now + Dismiss | title + dashed notices | home, home-banners |
| Home | Empty state + Go to Workout | same | home-empty |
| Home | Card opens detail (click, Enter, Space): title, relative date, Time, Volume, Sets, 3 exercises with image and set count, "See N more", Load more | white strip (title, date), stat band, rows | home |
| Workout tab | Start Empty Workout, New Routine, "My Routines (N)", empty state | same order | routines, routines-empty |
| Workout tab | Routine card: name, Edit, Delete (confirm), exercise names, Start Routine | white strip + kebab, names, gold button | routines, routines-menu |
| Editor | Cancel (confirm if dirty), Save (disabled without title), Delete routine, title | header bar + large field | editor, editor-new |
| Editor | Exercise: image, name (history) or "?", Move up / down / into block / Remove | title strip + kebab | editor |
| Editor | "Kg and reps come from your last workout.", SET/ROUND, KG, REPS, read-only or inputs, set menu Delete, swipe, + Add Set | same grid | editor |
| Editor | Block: number, name, Move up / down, Ungroup, Delete (confirm), description, Goal, Rounds or Time (min) + note, both rests, errors, "No exercises yet.", Add exercise to block | white-framed block | editor-end, editor-menu, editor-error |
| Editor | + Add exercise, Add block, empty "Get started" | full width | editor-end, editor-new |
| Workout | Minimise, title or "Log Workout", Finish; Duration, Volume, Sets | sticky header and band | workout |
| Workout | Exercise: image, name (history), Remove exercise; SET, PREVIOUS, KG, REPS, tick; set menu Delete, swipe; + Add Set | strip + set table | workout, workout-menu, workout-swipe, workout-good |
| Workout | Block: "Block N", name, xN (not for time blocks), Remove per exercise, description, time, rests, PREVIOUS/KG/REPS, Round K of N, Delete round, rest lines, + Add Round (disabled at 20) | framed block, round bars | workout-block, workout-all |
| Workout | + Add Exercise, Discard Workout (confirm), empty state, "Tick at least one set..." error | same | workout-empty, workout-error |
| Finish | Back, Time, Volume, Sets, Kcal from my watch + "Use total calories", Distance (km), field errors | band + fields | finish, finish-error |
| Finish | "N sets not ticked", "Only ticked sets are saved.", rows with loss text, Routine changes, "Sets you did not tick stay in the routine." | same order | finish |
| Finish | Finish workout / Finish and update routine / Finish without updating; save error; disabled while saving | sticky actions | finish, components |
| Picker | Cancel, Create, search, All Muscles + 11 muscles, Recent (max 10), All, rows, no match + Create exercise | same | picker, picker-none |
| Exercise form | Name, muscle, Add / Save, Cancel, both errors | card (modal on desktop) | picker-create, exercise-form |
| Exercises | Back, New, search, rows (image or initial, name opens history, muscle), History, Photo, Remove photo, Edit, Delete (confirm), picture error, no match | list + white menu. "Remove photo" and the picture error use the menu and `.err` styles | exercises, exercises-menu, exercises-none |
| Exercise history | Close, name, image, muscle, "N workouts", read error, empty, date, title, set list, Load more | cards with white date strip | history-sheet, history-empty |
| Detail | Back, title, Delete (confirm); saved messages (3); date and duration | header + message bar | detail, detail-menu, detail-saved, components |
| Detail | Kcal from my watch (estimate or "Add body weight" link), Distance; block (name, info); exercises (image, name, history); kg and reps inputs per set; Save changes | same; no column headers, as today | detail |
| Dashboard | Reading, error + Retry, no data + Go to Workout | same | dashboard-error, dashboard-empty |
| Dashboard | Streak, best, 13-week rack; heaviest set, name, date, "No weights logged yet"; weight lifted + elephants + "(1 shape = N)", Most done, Favourite day, Different exercises, "No workouts in this time." | lamps rack, attempt board, facts list | dashboard |
| Dashboard | Weekly kcal (typed, estimated, both, unknown, not counted, body weight link, last week), km; Time 14 days (two rows, longest, unknown); Sets by muscle (7 rows) | same marks, new style | dashboard |
| Profile | Sync button, Settings; Total workouts, Workouts / Time / Volume this week; Account; Exercises; Backup (overdue, last export / never) | 2 x 2 board, tiles | profile, profile-signed, profile-empty |
| Account card | Status (6 states), last synced, changes waiting, error, email, Sync now / Retry, Sign out (confirm); signed out text + Sign in | card | sync-states |
| Settings | Back, Account; Body weight + help + error; last export, Export, Save file, import warning, file input, result messages, import confirm; Storage; Image credits with links | cards | settings, settings-msg |
| Sign in | Back, intro, Email, Send code / Sending, code sent to, Code, Sign in / Signing in, Use another email, errors, Back to app | same | login, login-code, login-error |

## 14. Build order

Each slice leaves the app usable. Release 1 to 4 to the phone together, so it never shows half an identity.

1. **Foundation**: fonts (files, precache, preload, credits), `style.css` replaced by `identity-v3.css`, `contrast.mjs`
   updated. Every screen has the new look with the old icons.
2. **Icons**: the 21 paths.
3. **Screen details**: `next` set, picker buttons, long heaviest-set number.
4. **Brand**: mark and wordmark, name strings, manifest, PNG icons, `index.html`. Release note with the backup warning.
5. **Check on the real iPhone**: installed app, offline start (fonts), safe areas, keyboard over the set table, sunlight.

## 15. Optional behaviour changes (not part of this design)

- Own-styled confirm dialogs instead of the system ones.
- After ticking, scroll the next set into view if it is off screen.
- Column labels (KG, REPS) above the sets in workout detail.

## 16. Not verified

Real iPhone and Safari (safe areas, keyboard, font loading, `field-sizing`), glare in a real gym, a screen reader pass,
update of an installed app's name and icon, and whether "Legs Tomorrow" is free as a name or trademark.

## UI acceptance criteria

- [ ] At 320, 390 and 1280px every screen matches `identity-v3.html` in layout, colour, type and spacing; no sideways scroll.
- [ ] `npm test` passes with the new contrast pairs; body text is AA in both token sets.
- [ ] Logging a set takes the same taps as before; tick, set number, kg, reps and menus are at least 44px.
- [ ] Gold appears only as section 2 says; Finish is gold only when every set is ticked.
- [ ] Exactly one set row has `next` while any set is unticked; done rows are solid white.
- [ ] A 70-character exercise name wraps without clipping; `1140.25` is fully visible in the kg box at 320px.
- [ ] Every control has a visible focus ring, on blue and on white; the skip link works.
- [ ] With reduced motion: no scale, no lamp animation, no spin, no slide.
- [ ] Offline start of the installed app shows the Sofia fonts; no request leaves for a third party.
- [ ] No name in the warning of section 1 changed; a backup exported before the change imports after it.
- [ ] Every row of section 13 is present.
