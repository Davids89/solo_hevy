# Polish v2.1 (approved, built in T34-T36)

Baseline: shipped redesign v2 (`docs/designs/design-system-v2.md`, `redesign-v2.html`). Same identity, dark only, no new screens or features.
Mockup of the changes: `docs/designs/polish-v2.1.html` (glass bar today vs proposed, focus variants, live motion).
Method: ran `npm run dev`, inspected with Playwright at 390x844 (touch) and 1280x800, started a routine, sampled the sheet animation per frame.
All line numbers are `src/style.css` unless stated. Rules from `docs/tasks.md` "Shared acceptance criteria for T24-T33" still apply (transform/opacity, reduced motion, contrast, tokens).

## 1. Text inputs: underline style, white line on focus (complaint 2, decided by the user)

**Cause.** `:focus-visible { outline:2px solid var(--acc-text); outline-offset:2px }` (line 49) is the base ring. Inputs always match `:focus-visible` (also on tap), and lines 120 and 132 force `outline-offset:0` on inputs and `.search`. Result: a bright 2 px blue box drawn *outside* the boxed field's grey border (double line), glued to its neighbours (4 px gap), instantly. The routine title (`.rtitle`, line 170) gets the same box around what is meant to be an underline field.
Related bug (`workout.tsx:108-109`): focusing a field does not select its text, so typing "60" over "60" gives "6600".

**Decision (user).** No box, outline, halo or blue on text inputs. A text input is just its own underline, the placeholder and the blinking caret; on focus the underline turns white. `.rtitle` is already this pattern, so it becomes the pattern for all text inputs.

```css
input:not([type=file]), select {
  background:transparent; border:0; border-bottom:1px solid var(--line-strong); border-radius:0;
  padding:10px 2px; min-height:44px; caret-color:var(--fg);
  transition: border-color var(--t-fast) var(--ease-out), box-shadow var(--t-fast) var(--ease-out);
}
input:not([type=file]):focus-visible, select:focus-visible {
  outline:none; border-bottom-color:var(--fg); box-shadow:0 1px 0 var(--fg);   /* 1 px grey -> 2 px white, no layout shift */
}
.search { background:none; border:0; border-bottom:1px solid var(--line-strong); border-radius:0; padding:0 2px }
.search:focus-within { outline:none; border-bottom-color:var(--fg); box-shadow:0 1px 0 var(--fg) }   /* replaces lines 132-134 */
.rtitle:focus-visible { border-bottom-color:var(--fg); box-shadow:0 1px 0 var(--fg) }
.wset input { margin-inline:2px }                 /* visual gap 8 px between the kg / reps underlines, columns unchanged (the Previous column is already tight at 320 px) */
.wset.done input { background:transparent }      /* replaces line 121 */
::selection { background:rgba(255,255,255,.3) }  /* desktop; iOS draws its own selection (see questions) */
```
Delete line 120, lines 132-134 (old search ring), line 121's fill, and the box rules for inputs in line 22-24 (keep `width:100%; min-width:0`). Applies to: kg / reps in the active workout (`workout.tsx`), in the history detail editor (`history.tsx:121-122`) and in the routine editor (`routines.tsx:145-146`); `.rtitle`; the exercise name field (`exercises.tsx:98`); both search fields (`exercises.tsx:151, 217`); sign-in email and code (`login.tsx`).
Placeholder stays `--dim` (6.1:1), size stays 16 px (no iOS zoom), caret is explicitly white (iOS would otherwise tint it blue).
Behaviour (dev): `onFocus={(e) => e.currentTarget.select()}` on the kg and reps inputs (workout, routine editor, history editor) so typing replaces the value.

**Exceptions.**
- `select` (Muscle filter and form, `exercises.tsx:100, 153`): not a text input (no caret or placeholder) but shares the rule so the form looks consistent: underline only, white on focus; the native chevron stays.
- `input[type=file]` (`settings.tsx:80`): native control, not styled and excluded above; it keeps the global keyboard ring (line 49), like buttons, links and tabs.
- Nothing else needs an exception.

**Focus visibility check (WCAG 1.4.11 / 2.4.7).** The focus indicator is the underline changing from `--line-strong` 1 px to `--fg` 2 px. White vs the resting underline: 4.15:1; white vs `--surface` 17.0:1, vs `--bg` 21:1, vs `--done` 12.9:1 (all >= 3:1). Resting underline (the field boundary): `--line-strong` vs `--surface` 4.1:1, vs `--bg` 5.1:1, vs `--done` 3.1:1 (>= 3:1). The caret and the thicker, brighter line together make focus unmistakable; the indicator does not depend on colour alone (thickness changes too).
Trade-off to note: with the fill gone, an input is identified by its underline and its placeholder/value only; the kg / reps columns keep the `KG` / `REPS` head and the placeholders.

## 2. Top of the screen "layer" (complaint 3)

**Target: the installed PWA on iPhone** (user confirmed: home-screen app; a Safari tab and desktop are not affected).
**Finding.** No app CSS blurs the top: `backdrop-filter` exists only on `nav` and `.minibar` (lines 177-181). The sticky `.wtop` (line 102) is solid `--bg`; I could not reproduce any fuzz in Chromium. What the app does have at the top:
- Content scrolls straight under the status bar (`main` has `env(safe-area-inset-top)` padding only at scroll 0, line 15; the `viewport-fit=cover` + `black-translucent` meta in `index.html` draws the page under the clock/battery). Cards and photos run behind the status icons with a hard cut, no protection.
- iOS 26 / Safari 26 puts its own soft edge/tint behind the status bar when a fixed or sticky element sits at the edge or the page is drawn under it (reports: [WebKit 305546](https://bugs.webkit.org/show_bug.cgi?id=305546), [Apple forums thread 801275](https://developer.apple.com/forums/thread/801275)). That is the most likely source of the "blurred layer", it is not in our CSS, and the `black-translucent` behaviour changed in iOS 26.1.
This diagnosis is **not reproducible in Chromium and not yet verified on a device**: the tester needs a check on an iPhone with the installed app (before/after), see the acceptance criteria.

**Fix (makes the top deterministic, 1 rule).** A solid cap exactly as tall as the safe area, same colour as the page, so nothing scrolls under the status icons and the system has a flat `--bg` edge to sample (its tint = black = no visible band).
```css
body::before { content:""; position:fixed; z-index:45; top:0; left:0; right:0; height:env(safe-area-inset-top); background:var(--bg); pointer-events:none }
.banner { position:relative; z-index:46 }   /* the update banner paints its own safe-area padding */
```
Height is 0 in a normal browser tab and on desktop, so nothing changes there; it only has effect in the installed iOS app. Sheets (z 50) and the lightbox (z 60) sit above it. Keep `.wtop` as is (it already paints the same band at scroll 0).

## 3. Bottom bar and mini-bar glass (complaint 4)

**Why it does not read as glass** (lines 16, 18, 160, 177-179; screenshots confirm):
1. `--glass` is `rgba(28,28,30,.92)`: 92% opaque, so a 24 px blur has nothing to show; it looks like a flat grey pill.
2. The tint `#1c1c1e` equals the card colour, so over cards the bar disappears.
3. The active item uses `--hl: rgba(0,0,0,.3)` (line 7, 18): a *darker* pill, it reads as a hole. The design system said `rgba(255,255,255,.10)`; the code diverged.
4. The edge is only a 1 px 8% ring; no highlight, shadow too diffuse for a floating object.

**Fix.** Keep the floating pill (16 px margins, radius 999, `max(16px, safe-area)` bottom, 600-899 px max-width 480: all unchanged). Contrast is kept by darkening what is behind the glass instead of making the tint opaque: same worst case as today (white photo behind), 4.6:1 for 12 px labels.

```css
:root {
  --glass:      rgba(28,28,30,.72);                                  /* was .92 */
  --glass-blur: blur(28px) saturate(180%) brightness(.4);            /* new */
  --glass-edge: inset 0 1px 0 rgba(255,255,255,.14), inset 0 0 0 1px rgba(255,255,255,.07), 0 10px 30px rgba(0,0,0,.45); /* replaces --shadow-bar */
  --pill-on:    rgba(255,255,255,.10);                               /* replaces --hl */
}
@supports ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))) {
  nav, .minibar { background:var(--glass); -webkit-backdrop-filter:var(--glass-blur); backdrop-filter:var(--glass-blur); box-shadow:var(--glass-edge) }
}
nav a.on { color:var(--fg); background:var(--pill-on) }      /* label white, icon blue */
nav a.on svg { color:var(--acc-text) }
```
Fallback and `prefers-reduced-transparency` stay: solid `--surface` with `--shadow-bar` (keep that token for them). Desktop >= 900 px: sidebar and mini-bar stay solid (`box-shadow:var(--shadow-bar)` on `.minibar` there). Mini-bar uses the same recipe; its blue timer sits at 4.6:1 worst case.
Active label becomes white (not blue) because a blue 12 px label on a light pill over a white photo drops to 3.4:1; the blue icon (3:1 rule) and `aria-current` keep the "you are here" signal. Hover (`@media (hover:hover)`) stays `background:var(--surface)`.
Worst case (pure white behind), computed: dim label 4.66, blue timer 4.61, white 13.0, active white label on pill 9.6, active blue icon 3.4 (needs 3.0). Normal case (dark behind): 4.8 to 14.4. Do not lower the alpha or raise the brightness without re-running `npm test` (contrast script, add the new pairs).

## 4. Motion: what is abrupt and why (complaint 1)

| # | Where | Cause | Fix |
|---|---|---|---|
| M1 | Mobile sheets (Picker, editors) | `.sheet` is `background:var(--bg)` and is not animated (line 69); only `.sheet-in` fades (line 71). Per-frame sampling: the screen is pure black from frame 1, content then fades 0 to 1 in about 100 ms. Reads as a cut to black. | Mobile: animate the whole `.sheet`: `slide-up` `translateY(100%) -> 0`, 300 ms, `--ease-sheet: cubic-bezier(.32,.72,0,1)` (iOS sheet curve; the .23,1,.32,1 curve is 80% done at 80 ms, too snappy for a full-screen layer). Remove the `.sheet-in` animation on mobile. Exit stays a 120 ms fade of the whole layer (now coherent). |
| M2 | Desktop dialog | Scrim (`.sheet`, line 209) appears instantly while the dialog rises 8 px. | `.sheet { animation: fade var(--t-sheet) }` at >= 900 px, dialog keeps `rise 180ms`. |
| M3 | Screen changes | `main` content is swapped instantly (`main.tsx:120`). | `<main key={page + (arg ?? '')}>` plus `main { animation: fade var(--t-enter) var(--ease-out) }` (opacity only, 160 ms, no transform so sticky `.wtop` is unaffected). |
| M4 | Done toggle | `.wset.done` tint (line 110) and `.wset.done input` (line 121) snap; only the check button animates (line 124). `.swipe-in.settle` (line 115) sets `transition` to transform only, so a plain `.wset` transition would be overridden. | `.swipe-in.settle { transition: transform .15s var(--ease-out), background-color var(--t-fast) var(--ease-out) }`; `input` already gets `background-color` from section 1. |
| M5 | Add set / add exercise | New rows appear instantly. | `.swipe, .wtop ~ .card { animation: enter var(--t-enter) var(--ease-out) }`, `@keyframes enter { from { opacity:0; transform:translateY(6px) } }`. Removal stays instant (YAGNI; the swipe already reveals Delete). |
| M6 | Buttons and links | Line 75 sets `transition: transform` for every `button, a` (reduced-motion gated), so colour changes (hover border, disabled to enabled, `.pri` hover) snap; `button.pri:hover` uses `filter:brightness` (line 223), not an allowed property. | One rule outside the media query: `button, a { transition: background-color var(--t-fast) var(--ease-out), border-color var(--t-fast) var(--ease-out), color var(--t-fast) var(--ease-out) }`; inside `no-preference` add `transform var(--t-press) var(--ease-out)` to the list. Replace the filter hover with `background-color:var(--acc-hover)` (`--acc-hover:#0958b8`, white 6.8:1). Selectors with their own `transition` (lines 17, 124) must list all four properties. |
| M7 | Lightbox | `.zoom` (line 47, `exercises.tsx:67`) is a full-screen white image that appears and disappears instantly: a white flash. | `.zoom { animation: fade var(--t-fast) var(--ease-out) }` in `no-preference` (entrance only, as for menus). |
| M8 | Sheet exit ghost | `ui.tsx` clones the sheet for the exit fade; the clone resets `scrollTop`, so a scrolled sheet jumps to its top while fading. | After `document.body.append(ghost)`: copy `scrollTop` of `.sheet` and `.sheet-in` from the live node (dev, 2 lines). |
| M9 | Press feedback | `.wcard`, `.tile`, `.pick` (clickable rows) have no press state. | `.wcard:active, .tile:active, .pick:active { background:var(--surface-2) }` (colour only, 150 ms). |

Already fine, keep: menu pop 150 ms / close 120 ms ease-in, swipe settle 150 ms, tab colour change 150 ms, press scale .97 100 ms, nothing animates per timer tick.
New tokens: `--ease-sheet`, `--t-enter: 160ms`, `--t-sheet-m: 300ms`, `--acc-hover`.
Reduced motion: everything above falls back to `fade 100ms linear` or nothing; M3 and M5 become a 100 ms opacity fade; M1 becomes `fade 100ms`; no transform, no scale on press.

## 5. Files (dev, for the PM)
`src/style.css` (everything above), `src/main.tsx` (`key` on `main`), `src/ui.tsx` (ghost scroll copy), `src/workout.tsx`, `src/routines.tsx`, `src/history.tsx` (`onFocus` select). No schema, route or behaviour change besides select-on-focus. `index.html` untouched. Add the new glass and focus pairs to `scripts/contrast.mjs`.

## 6. UI acceptance criteria
- [ ] Given any text input (kg, reps, routine title, exercise name, search, sign-in email/code), when at rest, then it shows no fill and no box: only a 1 px `--line-strong` underline, the placeholder and the value.
- [ ] Given a tap or Tab onto such an input, when focused, then no outline, box, halo or blue appears anywhere; the underline turns 2 px white (`--fg`) in 150 ms, the caret is white and blinks, and nothing shifts by 1 px. The same holds for the search field (underline of the wrapper) and the `select`s.
- [ ] Given the focus indicator, when measured, then white vs resting underline is at least 3:1 (4.15:1) and white vs the card / page / done-row background at least 3:1; the resting underline is at least 3:1 on `--surface`, `--bg` and `--done`.
- [ ] Given a kg/reps input, when I focus it, then its text is selected and typing replaces it.
- [ ] Given the kg and reps underlines in a set row, then there is at least 8 px visible between them (2 px margin each side plus the 4 px grid gap, columns unchanged) and each input is still at least 44 px high.
- [ ] Given a button, link, tab or the file input in Settings, when reached by keyboard, then the 2 px `--acc-text` ring with 2 px offset is still visible.
- [ ] **Needs a real iPhone, installed app (cannot be checked in Chromium).** Given the installed PWA on iOS, when a screen is scrolled, then no content shows between the screen top and the safe-area bottom edge and there is no blurred band at the top; in a browser tab and on desktop nothing is added.
- [ ] Given the tab bar and mini-bar at 375 and 1280 (<900 px layouts), when content with colour or a white photo scrolls behind, then the bar shows a blurred, dimmed copy of it, a 1 px top highlight and the new shadow; the active item is a lighter pill with white label and blue icon (approved by the user).
- [ ] Given every label on the bar and mini-bar over a pure white backdrop, when measured, then text is at least 4.5:1 and the active icon at least 3:1; with `prefers-reduced-transparency` or no `backdrop-filter` the bar is solid `--surface`.
- [ ] Given a mobile sheet opens, when sampled frame by frame, then the page is never replaced by an unanimated black frame: the whole sheet slides up in 300 ms with `--ease-sheet`.
- [ ] Given desktop dialogs, then the scrim fades in with the dialog rise.
- [ ] Given a route change, a done toggle, Add Set / Add Exercise, and opening the lightbox, then each fades (and at most 6 px rises) in 150-160 ms; no layout properties and no `transition: all` appear in the CSS diff.
- [ ] Given `prefers-reduced-motion: reduce`, then no element moves (no slide, rise, scale, settle) and entrances are at most a 100 ms fade.
- [ ] At 375 and 1280, `/#/history`, `/#/routines`, `/#/workout` match `docs/designs/polish-v2.1.html` (bar, focus, motion) and `redesign-v2.html` elsewhere.

## Decisions
1. Select-on-focus: kept. The user accepted the brief iOS system-blue text-selection highlight (it cannot be restyled; `::selection` is ignored on iOS) to avoid "6600".
