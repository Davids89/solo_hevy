# Dashboard spec (T45-T47) (approved 2027-01-02)

Mockup: `docs/designs/dashboard.html` (open it in a browser; the dashed toolbar is not part of the app).
Metrics, copy rules and "little or no data" come from `docs/tasks.md`, "Dashboard (T45-T47)". This file only
adds how they look and move. Base: `design-system-v2.md`, `polish-v2.1.md`, `src/style.css`. Dark only, as the
rest of the app.

## 1. Idea

**The chart is what gets counted.** Data loads in time order into slots that are already there, and every
total is the sum of the marks on screen at that instant: the kcal figure grows as each day's bar rises, the
streak counts up as each week of the rack lands, the elephants arrive as the kilos pass 6,000.
Certainty is drawn, not only written: **solid = typed from the watch, striped = estimated, dashed "?" = trained,
value unknown.**

## 2. Navigation and icon

- Tab order: Home, Workout, **Dashboard**, Profile. Route `#/dashboard`, `tab = 'dashboard'`, `aria-current="page"`.
  Same bar, sidebar and mini-bar as today. At 320 px each tab is 70 px; "Dashboard" at 12/600 fits.
- New entry in `PATHS` (`src/ui.tsx`), drawn like the others (24 box, stroke 1.75, round). It is the screen's own
  layout: split card above, wide and narrow card below.

```
dashboard: 'M4 4h16v6H4zM12 4v6M4 14h8v6H4zM15 14h5v6h-5z'
```

## 3. Layout

Page: `Header title="Dashboard"`, then three rows, 12 px apart. Existing `main` padding and column widths
(640 px from 600, 720 px from 900). Card: `--surface`, radius `--r-md`, padding 16.

| | 320 | 390 | 1280 |
|---|---|---|---|
| Card padding | top card 12; bottom cards 10; weekly 16 | 16 | 20 |
| Top card columns | `1fr 1px 1.12fr`, gap 10 | same, gap 14 | `1fr 1px 1.05fr`, gap 28 |
| Weekly summary | kcal above km | kcal above km | side by side from 900, gap 32, tops aligned |
| Bottom row | `1.4fr 1fr`, gap 8 (about 161 / 115) | gap 12 (202 / 144) | gap 12 (413 / 295) |

```
+------------------------+   1  streak          | heaviest set, all time
| 9        | 142.5 kg    |      weeks in a row  | ---
| weeks    | ---         |      best            | Last 3 months: 3 facts
| ||||||||| elephants    |      13-week rack    |
+------------------------+
| Weekly summary   dates |   2  kcal, 7 bars, legend, last week
|                        |      km, 7 bars, last week
+------------------------+
| Time         | Sets    |   3  last 14 days as 2 rows of 7 | sets by muscle
+--------------+---------+
```

Bottom cards are the same height (grid stretch); the 14-day chart and the muscle list sit at the bottom.

## 4. Type

System font, as the app. All numbers `tabular-nums`. One new weight, **800**, for figures only (the dashboard's
display level; nothing else uses it).

| Element | Size / weight / tracking |
|---|---|
| Streak number | `clamp(72px, 24vw, 112px)` / 800 / -0.06em, line-height .86; 136 px from 900. From 100 weeks: `clamp(48px, 15vw, 88px)` |
| "weeks in a row" | 15 / 600 (1 week: "week in a row") |
| Heaviest kg | `clamp(34px, 11vw, 46px)` / 800 / -0.035em; 52 px from 900. Unit 15/600 `--dim`, may wrap |
| Week kcal, km | 34 / 800 / -0.03em; unit 15/600 `--dim` |
| 14-day totals | 24 / 800 / -0.02em |
| Card titles | 17 / 600 (`h2`) |
| Fact value | 17 / 700; exercise name under kg 15 / 600 |
| Bar values | 12 / 600 `--fg` (chart marks only, never body text) |
| Captions, day letters, legend | 13 `--dim` (14 for the sentences that replace a chart) |

No all caps. No dot-joined strings.

## 5. Colours

**No new tokens**, so `scripts/contrast.mjs` needs no new pair (`acc-text / surface` and `line-strong / surface`
are already checked).

| Use | Token | On `--surface` |
|---|---|---|
| Data: bars, streak blocks, elephants, stripes | `--acc-text` | 6.01:1 (marks need 3:1) |
| Workout blocks outside the streak, baselines, dashed boxes, split line | `--line-strong` | 4.10:1 |
| Numbers | `--fg` | 17.0:1 |
| Captions | `--dim` | 6.08:1 |
| Empty slots and bar tracks (decorative: the number is printed) | `--surface-2` | not a mark |

Never colour alone: estimated bars are striped and prefixed "≈"; the streak is the unbroken run next to "now"
(a gap ends it) besides being blue; today is white, bold and underlined.

## 6. Charts

Bar heights are a percentage of the plot (`value / max` of that chart), so no JS is needed on resize. Each bar is
a window of the final height (`overflow:hidden`, radius 4 4 0 0) with a fill that slides up inside it. This keeps
the stripes undistorted while moving. No y axis, gridlines, tooltips or tap targets on charts.

### 6.1 Streak and 13-week rack
- 13 columns, oldest left, this week right. One block per workout, stacked from the baseline, 2 px apart, radius 2.
- Rack box: 184 px high (152 from 900), 1 px `--line` baseline. Column gap 2 px (1.5 below 360, 6 from 900).
- Block height: `min(30px, (plot - 2px x (max - 1)) / max)`, plot 180 (148 from 900), `max` = busiest week.
- Columns of the current streak `--acc-text`, others `--line-strong`.
- Week with no workout: a 3 px `--surface-2` stub. **This week with none yet: a 14 px dashed `--line-strong` box**
  ("still open", it does not break the streak).
- Captions under it: "13 weeks" left, "now" right.
- The number is just the streak (no slash, no target). Under the label: "Best: 15", or "Your best so far" when the
  current streak is the best. With 0: "0", "weeks in a row", "Best: N".

### 6.2 Heaviest set
"Heaviest set, all time", kg, exercise name (wraps, `overflow-wrap:anywhere`), date (`12 Feb`, plus the year if
not the current one). No set with kg: "No weights logged yet" instead of the three.

### 6.3 Facts, "Last 3 months"
Below a 1 px `--line`. Each: 13 caption, value, optional third line.
- "Weight lifted": `119,000 kg`. From 6,000 kg, elephants under it: one 20 x 15 shape each (`ELEPHANT` path in the
  mockup, viewBox `0 0 24 18`, fill `--acc-text`), grid `repeat(auto-fill, 20px)`, gap 3 x 2. The last one is
  clipped to the fraction over a `--line-strong` ghost at 40% opacity (fractions of .05 or less are not drawn).
  Caption "19.8 elephants" (1 decimal). At most 30 shapes: one shape = 1, 5, 25 or 125 elephants, the smallest that
  fits, written as "(1 shape = 5)".
- "Most done": name, "in 12 workouts". "Favourite day": "Thursday", or "Tue and Fri". "Different exercises": count.
- No workouts in 13 weeks: "No workouts in this time."

### 6.4 Weekly summary
Title and week range ("15–21 Mar"). For each of kcal and km: total, 7 columns Mon-Sun, "Last week: …".
- kcal plot 72 px; km plot 40 px (72 from 900). 16 px above the plot for the value. Bar `min(24px, 68%)` wide,
  minimum height 6 (kcal) / 4 (km). Value directly above its bar.
- kcal fill: typed solid; estimated `repeating-linear-gradient(135deg, var(--acc-text) 0 2px, transparent 2px 5px)`
  with a 1 px inner `--acc-text` border; a day with both stacks striped on solid with a 2 px gap.
- Day value: prefixed "≈" if any part is estimated. Total: "≈ 1,440".
- Day with workouts and no known kcal: 18 x 18 dashed box with "?". A day partly unknown shows its bar only; the
  "N workouts not counted" line covers it.
- Baseline (1 px `--line-strong`) under past days and today only: future days have no baseline, so "not yet" does
  not read as zero.
- Legend with only the kinds present: "From watch", "≈ Estimated", "? No data".
- km has no "?": distance is optional.

### 6.5 Time, last 14 days
Total (`fmtDuration`), "9 workouts", then **two rows of 7 days** sharing one scale; the weekday is the same in both,
so the weeks compare column by column. Each row has its date range above; day letters once, under the lower row.
- Plot 84 px (88 from 900), tallest bar 66 (70), bar `min(20px, 100%)`, column gap 2 (8 from 900), minimum 6 px.
- Only the longest day is labelled ("88min"; ties: the latest). First and last column labels align to their edge.
- Unknown duration: dashed "?" box, legend "? Time unknown". Rest day: baseline only.

### 6.6 Sets by muscle, last 14 days
Title "Sets" (screen readers: "Sets by muscle"), "Last 14 days", total, "by muscle". A list of the 7 groups in fixed
order (Chest, Back, Shoulders, Arms, Legs, Core, Other): name and count on one line, a 6 px track (`--surface-2`,
radius 3) with an `--acc-text` bar of `count / max`. A group with 0 stays, its text `--dim`.

## 7. Motion

Only `transform` and `opacity` move (plus number text). No `stroke-dashoffset`, no CSS keyframes, no library.

**One `requestAnimationFrame` loop, every mark and number a function of time.** One curve for all:
`f(p) = 1 - (1 - p)^3`, `p = clamp((t - delay) / duration)`.

**Clocks.** Each of the three rows has its own `t`. It starts when the row's top is 120 px above the bottom of the
viewport (`IntersectionObserver`, `rootMargin:'0px 0px -120px 0px'`), and never before 0 / 350 / 700 ms after the
data is read. So rows off screen load when the reader reaches them; there is no other wait. At `t = 0` frames,
captions, baselines and tracks are visible, numbers read 0 and marks are hidden. The loop stops when nothing is
running.

| Row | Element | Delay (ms) | Duration | Change |
|---|---|---|---|---|
| 1 | Rack block `j` (from bottom) of week `i` (0 = oldest) | 55i + 40j | 300 | opacity 0→1, translateY -10→0 |
| 1 | Empty-week stub, open-week box | 55i | 300 | opacity |
| 1 | Streak number | follows the columns | | `round(streak x mean f of the streak columns)` |
| 1 | Heaviest kg | 150 | 900 | counts from 0, same decimals as the final value |
| 1 | Exercise and date | 850 | 300 | opacity |
| 1 | Fact `k` (0-2) | 350 + 220k | 300 | opacity, translateY 6→0 |
| 1 | Kg lifted and elephant count | as its fact | 1100 | count from 0 |
| 1 | Elephant `j` | when the counting kg passes `j x unit`: `delay + 1100 x (1 - cbrt(1 - j·unit/total))` | 220 | opacity, translateY 5→0 |
| 2 | kcal bar of day `i` (Mon = 0) | 110i | 520 | fill translateY 100%→0 |
| 2 | Its value / its "?" | 110i + 320 / 110i | 260 / 300 | opacity, translateY 4→0 / opacity |
| 2 | kcal total | follows the bars | | `Σ kcal_i x f_i` (whole number) |
| 2 | km bars, values, total | as kcal, + 260 | | same; total 1 decimal |
| 3 | Day `i` (0 = oldest) | 55i | 460 | fill translateY 100%→0 |
| 3 | Longest-day value | 55i + 340 | 260 | opacity, translateY 4→0 |
| 3 | Time total | follows the bars | | `fmtDuration(Σ min_i x f_i)` |
| 3 | Muscle bar and count `k` | 150 + 90k | 560 | translateX -100%→0; `round(n x f)` |
| 3 | Sets total | follows the rows | | sum of the row counts on screen |

**Write head:** while a bar of row 2 or 3 rises, a 2 px `--fg` line rides its top (opacity .9), then fades over
350 ms starting at 60% of the bar's duration.

Everything ends about 2 s after opening when all rows are on screen.

**Rules**
- A number sits in a box sized by its final text (the final string rendered hidden in the same grid cell), unit
  included, so nothing reflows while counting.
- Replays on every visit to the tab. A sync while on the screen paints the new values at their final state (all
  rows), no replay. Resize never replays.
- On unmount: `cancelAnimationFrame` and `observer.disconnect()`.
- Compute the metrics once before the first frame; no layout reads inside the loop.
- `prefers-reduced-motion: reduce`: every element at its final state at once, no observer, no loop, no write head.
  (`main`'s existing 100 ms fade stays.)

## 8. States

| State | What shows |
|---|---|
| Reading data | Header only. No spinner, no skeleton (it takes a few ms) |
| No workouts at all | `EmptyState`: "No data yet" / "Finish a workout and your weeks, weights and totals show up here." / button "Go to Workout" (`#/routines`) |
| Read error | `EmptyState` with `role="alert"`: "Couldn't load your data" / "Your workouts are still on this device." / "Retry" |
| Thin data | Same layout. Weeks before the first workout are stubs; fewer than 6,000 kg = no elephants; skipped facts give way to the next |
| Week with no workouts | "0 kcal" + "No workouts yet this week." and "– km" + "No distance typed this week." No bars. This follows the metrics table |
| Workouts this week, no known kcal | "– kcal". No body weight: "Calories are estimated from your body weight." + link "Add it in Settings". Otherwise: "No calories for this week's workouts." No bars |
| Some unknown kcal | "1 workout not counted"; without body weight also the link "Add your body weight to estimate" |
| No km this week | "– km" + "No distance typed this week." |
| Last week unknown | "Last week: –" |
| Nothing in 14 days | "0min", "0 workouts", empty slots (they are real rest days); muscle rows all 0 |
| Long text, big numbers | Names wrap; counts use grouping (`1,120`); the mockup holds at 320 px with 1,000.5 kg, an unbroken 35-letter word and 8,010,000 kg |

Interaction states: the only controls are the button and the link above and the tab bar. They use the existing
hover, `:active` and focus-visible styles (2 px `--acc-text` ring). The link is at least 44 px high. None is ever
disabled.

## 9. Accessibility

- Rows: `section` with an accessible name ("Streak and records", "Weekly summary", "Time"); sets card by its `h2`.
- Every counting number is `aria-hidden`; a visually hidden copy holds the final value from the first frame.
  No live region.
- Charts are `role="img"` with an `aria-label` (children are then ignored):
  - "Workouts per week, last 13 weeks, oldest first: 3, 2, 4, 0, … The last one is this week."
  - "Calories per day this week. Monday: 412 kilocalories, from watch; Tuesday: about 330 kilocalories, estimated;
    Wednesday: rest; …; Saturday: not yet."
  - "Distance per day this week. Monday: 1.2 kilometres; … Wednesday: no distance; …"
  - "Training time per day, last 14 days, total 6h 53min. 6 Mar: 71 minutes; 7 Mar: rest; 13 Mar: trained, time unknown; …"
- Muscles and facts are real lists; elephants and bar tracks are `aria-hidden` (the text says it).
- The streak reads "9 weeks in a row. Best: 15."
- No horizontal scroll and nothing cut at 320, 390, 1280.

## 10. T45 fields

Shared: label 14 `--dim` above an underline input (T34 style, 16 px, min-height 44), help or error 13 below,
linked with `aria-describedby`. Error: `--bad-text`, `role="alert"`, `aria-invalid="true"`, underline `--bad`
(also while focused), focus moves to the first invalid field. Placeholder "Optional". Two fields share a card as
`grid-template-columns: repeat(auto-fit, minmax(140px, 1fr))` (one column at 320). No autofocus.

- **Finish sheet:** the card goes right under the stats card, above "sets not ticked" and "Routine changes", so the
  sticky buttons never hide that the fields exist. "Kcal from my watch" (`inputmode="numeric"`, help "Use total
  calories"), "Distance (km)" (`inputmode="decimal"`). While saving both are disabled with the buttons.
- **Workout detail:** the same card under the date line, above the exercises. Kcal help: "≈ 310 kcal estimated";
  without body weight, link "Add body weight in Settings"; with a typed value or no valid duration, nothing.
- **Settings:** card "Body" between Account and Backup. "Body weight (kg)", help "Used to estimate calories. Stays on
  this device and in your backup." Saved on blur.
- Error texts: "Enter 1 to 5000", "Up to 300, at most 2 decimals", "Enter 30 to 300, at most 1 decimal. Still using
  78 kg." (drop the last sentence when there is no previous value).

## 11. What the screen needs from T46

Raw values: streak, best; 13 week counts; heaviest {kg, name, date}; facts in order; per day of this week
**typed kcal, estimated kcal and unknown count separately** (the stripes need the split), km or none, future / today;
week totals and "has estimate"; last week's kcal, km and "has estimate"; whether a body weight exists; 14 days of
{date, workouts, minutes}; total minutes and workouts; 7 muscle counts.

## 12. Resolved "(per designer spec)" criteria

| Task, criterion | Resolution |
|---|---|
| T45, Quality: "Layout of the fields" | Section 10; mockup "T45 fields" |
| T47, Content: "Layout, type and colours" | Sections 3-6 |
| T47, Little or no data: "Look of these states" | Section 8; mockup Thin, Empty, Monday, No body weight, Read error |
| T47, Motion: "order, times and curves" | Section 7 |

Two other T47 lines to adjust: motion starts when a row is on screen (section 7), and `stroke-dashoffset` is not used.

## 13. UI acceptance criteria

- [ ] At 320, 390 and 1280, `#/dashboard` matches `docs/designs/dashboard.html` in layout, spacing, type and colour,
      and every state of section 8 is implemented.
- [ ] The tab bar and sidebar show Home, Workout, Dashboard, Profile with the path of section 2; no label is cut at 320.
- [ ] On opening, marks and numbers start at zero and end within 2.5 s with all rows on screen; a row below the fold
      starts when scrolled to; leaving and returning replays.
- [ ] While bars rise, the kcal, time and sets totals match what has risen; each ends at the T46 value.
- [ ] No element changes layout position while counting or filling.
- [ ] Only `transform` and `opacity` change on marks; no `transition: all`, width or height animation.
- [ ] With reduced motion the final screen shows on the first frame.
- [ ] Estimated, typed and unknown kcal are told apart in greyscale.
- [ ] Each chart's accessible name lists all its values; a screen reader never reads an in-between number.
- [ ] Marks are at least 3:1 and text at least 4.5:1 on `--surface` (existing tokens; `npm test` passes).
- [ ] The T45 fields match section 10 in the three screens, with keyboard focus and errors announced.
- [ ] **Needs a real iPhone:** the fill is smooth with `seed(600)`, and scrolling works during it.
