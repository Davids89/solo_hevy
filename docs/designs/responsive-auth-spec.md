# Responsive desktop + login + sync status: spec

Mockup: `responsive-auth.html` (static, open in a browser; resize the window to see mobile vs desktop). It uses the real tokens and class names from `src/style.css`.
Existing designs in this folder are `spec.md` + screenshots; this file follows the same style. **The mobile design does not change.** Everything below is additive, behind `@media (min-width: 900px)` unless stated.

## Summary
The app is phone-only. Readers on a desktop browser get a stretched phone layout, and there is no way to sign in or know if data is safe in the cloud. Proposal: a sidebar + centred content column on desktop, sheets as centred modals, a login/sign-up screen that is optional (the app stays local-first), and one small sync status component used in three places.

## 1. Product fit (check against `docs/product.md`)
`product.md` still says "no account, no backend, no sync". The user has since decided "local + sync". Design assumes the vision is updated to:
- **Local-first stays.** IndexedDB is the source of truth; every screen works offline and **signed out**. Login is never a gate, so "Fast at the gym" and "offline-first" still hold.
- Sync is an add-on: sign in, data uploads, other devices (desktop browser) get it.
- Still true: one user, no sharing, no social. Login screen has no "invite", no profile photo, no usernames.

## 2. Breakpoints

| Name | Width | Layout |
|---|---|---|
| Mobile | < 900 px | Exactly today's: floating pill tab bar, full-width content. Between 600 and 899 px the content column is capped at 640 px and centred (tab bar capped at 480 px, centred) so tablets/portrait windows do not stretch. |
| Desktop | >= 900 px | Left sidebar replaces tab bar and mini-bar moves into the sidebar; content column max 720 px. |
| Wide (optional) | >= 1280 px | Same as desktop; Profile tiles and Exercises list may use 2 columns (see 4.5). No third layout. |

One real breakpoint only (YAGNI). Use `rem`-independent px in media queries. Text sizes, tokens and component styles do not change.

## 3. Desktop shell

```
+-----------+--------------------------------------------+
| Solo Hevy |                (bg)                        |
|           |        +--------------------------+        |
| [Home]    |        |  content column 720 max  |        |
|  Workout  |        |                          |        |
|  Profile  |        +--------------------------+        |
|           |                                            |
| mini-bar  |                                            |
| sync dot  |                                            |
+-----------+--------------------------------------------+
```

- **Sidebar**: `position:fixed; left:0; top:0; bottom:0; width:232px`, bg `--bg`, right border 1 px `--line`, padding 16 px. Contents top to bottom: app name (17 px / 700, plain text, links to `#/history`), the same 3 `nav a` links (reuse the existing `nav` element and `nav a.on`; only its CSS changes: not fixed-pill, `flex-direction:column`, `border:0`, `background:none`, `border-radius:12px`, links become rows: icon 24 px left of 17 px label, `min-height:44px`, `flex-direction:row`, `gap:12px`, `padding:0 12px`, `align-items:center`), then pushed to the bottom (`margin-top:auto`): the mini-bar (if a workout is open) and the sync status row (section 6).
- Active item: `--acc-text` colour on `--card-2`, as today. Hover (non-active): background `--card`, text `--fg`. Press: `--card-2`.
- **Content**: `main` gets `margin-left:232px`, inner wrapper `max-width:720px; margin-inline:auto; padding:32px 24px`. Bottom padding returns to 32 px (no floating bar to clear); `.withbar` extra padding is removed on desktop.
- Sidebar is shown on every page **except** the active workout and sheets (same rule as the tab bar today, `showTabs`). On `#/workout` desktop, see 4.2.
- Mini-bar on desktop: the same component placed in the sidebar (`position:static`, width 100%, radius 12 px instead of pill, wraps: dot + "Workout" + time on line 1, "N exercises" on line 2, trash button right). No `lifted` offset.
- Page title `h1` stays 28 px; no extra top bar.

## 4. Screens on desktop

### 4.1 Home (history)
Cards (`.wcard`) keep their layout in the 720 px column. Hover: border colour `--line` -> `#3a3a3c`, `cursor:pointer` (already), background `--card-2` is **not** used (would hurt text contrast margin). Whole card is a link/button: keyboard focus ring on the card (needs `tabindex=0` and Enter/Space to open; today it is click-only). History detail: same column, back chevron in header.

### 4.2 Active workout
- Content column 720 px, centred; **sidebar hidden** (the workout is a focus mode, as on mobile). The top bar `.wtop` stays sticky and spans the column width, minimise chevron goes to Home.
- Set rows: grid unchanged (it already has `minmax(0,1fr)` columns). Inputs stay 44 px high, not smaller on desktop: mouse users still benefit and it keeps one component.
- PREVIOUS text is shown in full (no ellipsis needed at 720 px).
- Swipe-to-delete set: desktop has no swipe. Add a hover/focus-revealed kebab **or** keep the existing set-number menu (`.wnum` already opens a menu with delete): reuse it, so no new control. Left-click on the set number opens the menu (already works). Right-edge swipe handlers stay for touch.
- Keyboard: Tab order is set number, kg, reps, check per row. Enter in kg moves to reps; Enter in reps toggles nothing (ticking is explicit via Space/Enter on the check button). Visible focus ring on every control (already global `:focus-visible`).
- Finish: sticky pill top right, as mobile.

### 4.3 Workout tab (routines)
Routine cards in the 720 column, one per row (same as mobile). Optional wide: two columns at >= 1280 (`grid-template-columns:1fr 1fr; gap:12px`). Recommend: do it, it is one CSS rule and shows more routines. Hover on the kebab: `--card-2` background.

### 4.4 Exercises
Row list in the column. Hover on a row: `--card` background; the row's avatar zoom stays on click. No search shortcut (YAGNI); Tab is enough.

### 4.5 Profile
Summary card and tiles stay as on mobile, in 720 px. At >= 1280 px nothing changes (YAGNI); the 4-up tiles idea is dropped. The new **Account and sync** card goes under the tiles (section 6).

### 4.6 Settings
Same column. Gains an **Account** card at the top (section 5.3).

## 5. Sheets as modals on desktop

Today `.sheet` is `position:fixed; inset:0` full-screen. At >= 900 px:
- Backdrop: `rgba(0,0,0,.6)` full viewport, click on it = Cancel (same as the Cancel button; if the form is dirty, the existing "Discard changes?" confirm).
- Dialog: centred, `width:min(560px, 100vw - 48px)`, `max-height:min(720px, 100vh - 48px)`, bg `--bg` (not `--card`, so inner `--card` blocks stay distinguishable) with a 1 px `--line` border and `border-radius:16px`, so the inner `--card` blocks stay distinguishable. Inner scroll (`overflow-y:auto`), header stays at top.
- Implementation hint (developer's choice): keep the `.sheet` element and add the backdrop as a box-shadow-free wrapper (`.sheet` stays `inset:0` with the backdrop background, an inner `.sheet-in` is the dialog) or use `<dialog>` with `showModal()`, which gives focus trap, Escape and `inert` background for free. Recommended: `<dialog>` if the existing Escape/focus work from T12 can be kept; else the wrapper.
- Applies to: Create/Edit Routine, Add Exercise picker, New/Edit exercise. Delete/discard confirms stay as they are (small `confirm`-style dialogs; if custom, centred 360 px wide).
- Accessibility: `role="dialog"`, `aria-modal="true"`, `aria-labelledby` = header title; focus moves into the dialog on open (first field or the dialog itself), is trapped, returns to the opener on close; Escape closes (existing T12 behaviour); background content `inert`.
- Motion: fade + 8 px rise, 150 ms; none under `prefers-reduced-motion: reduce` (existing rule).
- Mobile (< 900 px): unchanged full-screen sheet.

## 6. Hover, focus, keyboard (all desktop)
- Hover only inside `@media (hover:hover)` so touch never shows stuck hover states.
- Buttons: hover = border `#3a3a3c`; `button.pri`/`.pill` hover = `filter:brightness(.92)` (darker; a lighter blue would lose white-text contrast). Disabled: no hover, `cursor:not-allowed`.
- Links/tiles: hover background `--card-2`.
- Focus: the existing 2 px `--acc-text` outline, offset 2 px, unchanged. Never remove it for mouse; `:focus-visible` already hides it on click.
- Skip link: first element in the DOM, "Skip to content", visible on focus only, jumps to `main` (give `main` `id="main"` and `tabindex="-1"`). Needed now that the sidebar adds 4+ tab stops before content.
- Landmarks: sidebar `<nav aria-label="Main">`; `<main>`; sync status `role="status"`.
- Pointer targets stay >= 44 px (same as mobile; do not shrink on desktop).
- Zoom to 200 %: the layout must fall back to mobile at < 900 CSS px without horizontal scroll (a 1440 px window at 200 % is 720 px wide, so it gets the mobile layout: correct).

## 7. Sign in / sign up

### 7.1 Where it lives
New route `#/login` (also used for sign-up; one screen with a toggle). Reached from: Profile "Account and sync" card ("Sign in"), Settings Account card, the sidebar sync row when signed out. **No forced redirect** at launch: signed-out users keep using the app.

### 7.2 Layout (reuses `Header`, `.card`, `.pri`, `input`, `.dim`, `.err`)
Mobile: full-screen page (not a sheet), no tab bar, `Header` with back chevron `RoundButton` ("Back", returns to previous page) and title "Sign in".
Desktop: sidebar hidden; a single centred `.card` 400 px wide, 24 px padding, vertically centred with `min-height:100vh` flex; app name above it (17 px / 700), back link "Back to app" under the card.

Contents top to bottom (gap 12 px):
1. Short value line (dim, 15 px): "Sign in to back up your data and use it in the browser. The app still works without an account."
2. Button "Continue with Google" (`button.wide.full`, 48 px high, white `#fff` fill, text `#1f1f1f`, four-colour G inline SVG 20 px, per Google brand guidelines). Contrast 16:1.
3. Divider "or" (dim 13 px, hairlines `--line`).
4. Email input (`type=email`, `autocomplete=email`, label "Email" 13 px dim above, not placeholder only).
5. Password input (`type=password`, `autocomplete=current-password` in sign-in / `new-password` in sign-up, label "Password", trailing "Show" toggle button 44 px, `aria-pressed`). Sign-up helper: "At least 8 characters" (dim).
6. Primary `button.pri.full`: "Sign in" / "Create account". Disabled (grey) until email looks valid and password is non-empty. Loading: label becomes "Signing in..." with button disabled and `aria-busy`.
7. Link row (`--acc-text`, 44 px tall): "Forgot password?" (sign-in only), and the toggle "New here? Create an account" / "Have an account? Sign in".
8. Error line (`.err`, `role="alert"`) directly above the primary button: "Wrong email or password", "That email is already registered", "No connection. You can keep using the app without signing in." Never reveal whether an email exists beyond what Supabase returns; keep wording generic for sign-in.
9. Sign-up success with email confirmation on: replace form with `.empty`-style panel "Check your email: we sent a link to a@b.com" + "Use a different email" link. Google OAuth redirects away and back; show the loading state "Finishing sign in..." on return.

Keyboard: Enter submits; tab order top to bottom; focus goes to the email field on open (it is a form page, keyboard opening is expected here, unlike the picker). Error moves focus nowhere but is announced by `role="alert"`.

### 7.3 First sign-in on a device with local data
Blocking case that needs a clear UI (not a decision for the user, the default is safe): after the first successful sign-in, if local data exists and the account is empty -> upload silently, show "Synced". If **both** have data: dialog (modal/sheet) "Merge your data?" "This device has N workouts, your account has M. We will combine them; nothing is deleted." Buttons: primary "Merge" , secondary "Cancel" (signs out, local data untouched). Default = merge (union by id). Developer/PM must define the merge rule (see Questions, non-blocking).

### 7.4 Signed-out state
- Profile: Account card shows `Not signed in`, dim text "Your data is only on this device. Export a backup or sign in to sync.", button "Sign in" (secondary, full width). The existing backup-overdue warning on the Backup tile stays (it matters most when signed out).
- Sidebar (desktop) bottom row and Profile header icon (mobile): neutral dim cloud-off icon, text "Not signed in" (desktop only).
- Signed-in: Account card shows the email (dim), "Sign out" (danger style). Sign out asks: "Sign out? Data stays on this device." (local data is **kept**; recommended, since the app is local-first). Signing out never deletes local data.

## 8. Sync status indicator

One component `SyncStatus` with a `compact` variant. State -> look (colour is never the only signal: icon shape and text always present).

| State | Icon (24 px inline SVG, currentColor) | Colour | Text | Notes |
|---|---|---|---|---|
| Signed out | cloud with slash | `--dim` | "Not signed in" | Click -> `#/login` |
| Synced | cloud with check | `--ok` | "Synced" + dim "2 min ago" | `toLocaleTimeString` or relative |
| Syncing | circular arrows, rotating | `--acc-text` | "Syncing..." | Rotation only if `prefers-reduced-motion: no-preference`; otherwise static icon. Show only if it lasts > 800 ms to avoid flicker |
| Offline | cloud with slash/offline | `--dim` | "Offline" + dim "3 changes waiting" | Normal state at the gym, so **not** red, not alarming. Syncs by itself when back online |
| Error | cloud with exclamation | `--bad` | "Sync failed" + button "Retry" | Contrast: `--bad` #ff453a on #000 is 6.0:1 and on `--card` 5.3:1: passes |

Places (kept to three, nothing on the workout screen: it must stay calm and fast):
1. **Profile/Settings "Account and sync" card** (full variant): icon + status text + last synced time + "Sync now" secondary button (disabled while syncing) + the Account row (email, Sign in / Sign out). This is the source of truth.
2. **Profile header, mobile** (compact): a 44 px `RoundButton` left of the gear showing only the status icon, `aria-label="Sync status: Synced"` (updates with state), tap -> scrolls to / opens the card (`#/settings`). Shown dim when signed out so the entry point is discoverable. No icon on Home or Workout tabs (no clutter, no dot that nags).
3. **Desktop sidebar footer** (compact + text): icon + "Synced" / "Offline" ..., 44 px high link to `#/settings`.

Error escalation: if the last sync failed for > 24 h, or the first sync never completed, show a `.notice` card at the top of Home (same component as backup-due): "Your data has not synced since Tuesday. [Open sync]". It ties into the product's "data safety" principle. Offline never triggers this.

A11y: container `role="status"` `aria-live="polite"`; announce only state changes (Synced -> Offline etc.), not every tick; do not announce "Syncing" (noisy).

## 9. Files
- `docs/designs/responsive-auth-spec.md` (this file)
- `docs/designs/responsive-auth.html` (mockup)
- Design-system changes if approved: new tokens none; new components `SyncStatus`, `AuthForm`; new CSS section `@media (min-width:900px)`.

## 10. UI acceptance criteria
- [ ] Given a window < 900 px wide, when I use any screen, then it looks and behaves exactly as before this change (pill tab bar, full-screen sheets, mini-bar above the bar).
- [ ] Given a window >= 900 px, when I open Home/Workout/Profile/Exercises/Settings, then a 232 px sidebar shows the 3 tabs (active one has `aria-current="page"`) and no floating tab bar, and content is a centred column <= 720 px.
- [ ] Given a workout is open and I am on Home at >= 900 px, then the mini-bar is in the sidebar, shows time and exercise count, and tapping it returns to the workout; the trash asks to confirm.
- [ ] Given the active workout screen at >= 900 px, then the sidebar is hidden, the column is <= 720 px and I can add sets, tick them and delete a set using only the keyboard.
- [ ] Given I open Create Routine or Add Exercise at >= 900 px, then it is a centred modal (<= 560 px) over a dimmed backdrop; Escape and backdrop click close it (confirm if there are unsaved changes); Tab never leaves the modal; focus returns to the opener on close.
- [ ] Given I use only the keyboard, when I press Tab on page load, then the first stop is "Skip to content" and it moves focus to main; every interactive element shows the 2 px focus ring.
- [ ] Given a mouse at >= 900 px, when I hover cards, rows, tiles and buttons, then they show the hover style; on touch devices no hover style sticks.
- [ ] Given I am signed out, when I open Profile, then the Account card says "Not signed in", offers "Sign in", and every feature still works.
- [ ] Given `#/login`, when I submit an empty or invalid email, then the primary button is disabled; with wrong credentials an error appears and is announced (`role="alert"`); Enter submits.
- [ ] Given I toggle "Create an account", then the title, button label, password autocomplete and helper text switch, and form values are kept.
- [ ] Given the sync state changes (synced, syncing, offline, error), then icon, text and `aria-label` all change and colour is not the only signal.
- [ ] Given the device is offline, then the status reads "Offline" in a neutral colour (not red), the app keeps working, and it returns to "Synced" automatically when online.
- [ ] Given a sync error, when I tap "Retry" or "Sync now", then the state goes to "Syncing" and then to Synced or Error.
- [ ] Given `prefers-reduced-motion: reduce`, then the syncing icon does not spin and modals do not animate.
- [ ] Given I sign out, then local workouts, routines and photos remain.
- [ ] All text meets WCAG AA on `--bg` and `--card`, and targets are >= 44 px.

## Questions for the user
None blocking. Defaults chosen (change if you disagree):
1. Login is **optional**, never a gate; the app works fully signed out. (Needs `docs/product.md` update.)
2. Signing out keeps local data.
3. First sign-in with data on both sides = merge (union by id), after a confirmation. PM/developer must define conflict rule (latest `updatedAt` wins for the same id).
4. Google button follows Google's brand look (white button) rather than our dark style.
