# Exercise blocks

Mockup: `docs/designs/exercise-blocks.html` (loads the real `src/style.css`; the rules marked NEW in its
`<style>` are the only CSS to add). Baseline: the shipped app. Dark only. No new token, route or
dependency. A block has no type: "Superset" is only a name the user types.

A routine can group exercises in a block that is repeated N rounds, or for a set time (T44), so supersets and circuits can be
planned and followed round by round.

## 1. The block

- One `section.card.block`: the existing card plus a 1 px `--line-strong` border. Loose exercises keep
  the plain card. Exercises inside are sections split by `--line` hairlines, never nested cards.
- Overline "Block N" (13/600 `--dim`), N = position among the blocks only, top to bottom.
- **Block label** (menus, finish sheet, confirms, aria-labels), one function:
  - name blank or `Block`: "Block 2" (and the visible heading is "Block 2", without overline);
  - name shared with another block: "Superset (block 2)";
  - else the name.

Fields:

| Field | Control | Limits |
|---|---|---|
| Name | `input.bname` (17/700), placeholder "Block name" | `maxlength=60`; blank saves as "Block" |
| Description | `textarea rows=3`, placeholder "Description (optional)" | `maxlength=500`, line breaks kept |
| Goal | native `select.goal` (104 px wide), label "Goal": "Rounds" or "Time" | new block: Rounds |
| Rounds (Goal = Rounds) | native `select`, 1 to 20, label "Rounds" | new block: 1 |
| Time (min) (Goal = Time) | `input inputmode=numeric`, placeholder "min"; dim text under it: "You add rounds during the workout." | a whole number from 1 to 120; anything else is refused on Save |
| Rest between exercises (s) | `input inputmode=numeric`, placeholder "0" | empty or a whole number from 0 to 600; anything else is kept as typed and refused on Save |
| Rest between rounds (s) | same | same |

Each row from Goal down is a `label.bfield`: text left, 72 px control right, 48 px high. Empty or 0
rest is not shown outside the editor. Exercise rest is also hidden outside the editor while the block
has one exercise.

## 2. Routine editor

Order: routine title, then loose cards and block cards in routine order, then the existing
`.wacts.col`: **Add exercise** (`.pri`, adds a loose exercise) and **Add block** (default button).

**Add block** appends an empty block (1 round), scrolls to it and focuses its name.

Block card, top to bottom: header (overline + name, kebab), description, Goal, Rounds or Time, both rests, exercises,
**+ Add exercise to block** (`.wadd.ghost`, opens the existing Picker; `aria-label="Add exercise to <label>"`).

Exercise inside a block: thumb 40, name (history link), kebab; the "from your last workout" note and
read-only cells as today; column head ROUND / KG / REPS (`.eset`, 52 px first column); one row per
round. The round number is plain text: no set menu, no swipe, no "+ Add Set".

Menus (`Menu`, destructive items `danger`):

| Menu | Items, in order |
|---|---|
| Block (`Options for <label>`) | Move block up, Move block down, Ungroup exercises, Delete block |
| Exercise in a block | Move up, Move down, Move out of block, Remove |
| Loose exercise | Move up, Move down, Move into `<label>` (one per block, in order), Remove |

- Move items that cannot apply are omitted (as today).
- A block moves past a whole neighbour; a loose "Move up/down" passes a whole block.
- Move into: goes to the end of the block; sets are padded or cut to its rounds.
- Move out: lands right after the block and keeps its sets.
- Ungroup: exercises stay in place as loose ones with their sets. No confirm (Cancel restores).
- Delete block: `confirm('Delete <label> and its 2 exercises?')` ("1 exercise"; empty: "Delete <label>?").
- Changing Rounds adds blank sets at the end or removes the last ones.
- Changing Goal leaves one round (the first row of each exercise) and keeps focus on the select. A time
  block always has one row per exercise. A typed time is kept while hidden, but saved only with Goal = Time.

Save: the existing title rule, plus
- Empty block: the block's border turns `--bad`, `.err.berr role=alert` "Add an exercise or delete this
  block." above its add button.
- Rest that is not a whole number from 0 to 600: "Use 0 to 600 seconds." under that field, `aria-invalid`, `aria-describedby`.
- Time that is not a whole number from 1 to 120: "Use 1 to 120 minutes.", the same way. Not checked while hidden.
- Nothing is saved; scroll to and focus the first problem. Errors clear as soon as they are fixed.

## 3. Workout

The block card: header (overline, name, "x3" chip, kebab), description, rest lines, one column head
(PREVIOUS / KG / REPS / tick), rounds, **+ Add Round** (`.wadd.ghost`).

Header rest lines (14 `--dim`): "Rest between exercises: 20 s", "Rest between rounds: 90 s".

**Time block:** "Time: 12 min" comes before the rest lines, in the same style. No "x3" chip, headings are
"Round 2" without "of N", and it starts with one round. The rest is the same. Text only: no countdown.

**Round** (`role=group`, named by its heading):
- Head: `h3` "Round 2 of 3" (14/600) and a kebab `<label>, round 2 options` with **Delete round 2**. No kebab
  when there is one round.
- Per exercise: a name row (thumb 40 + name as history link), then the value row `.wset.bset`:
  previous, kg, reps, tick. The name is on its own line so PREVIOUS stays readable at 320 px.
- No set menu and no swipe in a block: a single set cannot be deleted.
- Done: `.wset.done` tint on the value row, as today.
- PREVIOUS = that exercise's i-th set of its last session, `-` if none.

Rests, as text, each saying what comes next:

| Rest | Where | Text | Look |
|---|---|---|---|
| Between exercises | between two exercises of a round | "Rest 20 s before the next exercise" | `.rx`: 14 `--dim`, indented 48 px |
| Between rounds | between rounds, not after the last | "Rest 90 s before round 2" | `.rr`: 14/600 `--fg`, centred between two lines |

Block menu (`Options for <label>`): one danger item per exercise, "Remove Bench Press" (same exercise
twice: "Remove Bench Press (2)" for the second). No confirm, as for loose exercises. Removing the last
one removes the block.

- **+ Add Round** appends a round with each exercise's previous round kg/reps, unticked.
- **Delete round N** removes that round's sets; later rounds renumber. No confirm, as "Delete set".
- The "x3" chip and "of 3" follow the current count (screen reader: "3 rounds").
- **+ Add Exercise** at the bottom still adds a loose exercise.

## 4. Finish sheet

Under the existing "Routine changes", `.chg` lines, in this order: Added, Removed, set counts (loose
exercises only), then blocks:

- "Superset: 3 to 4 rounds" ("3 to 1 round"); duplicates: "Superset (block 2): 3 to 4 rounds".
- All its exercises removed: "Removed block: Superset", besides the "Removed: <exercise>" lines.

No per-exercise "sets" line for block exercises. The "sets not ticked" list is unchanged. Updating the
routine keeps each block's name, description and rests, and takes the workout's rounds and exercises.
The rounds done in a time block are never listed as a change; updating keeps its time and one set per
exercise (round 1). No offer if a block changed between rounds and time after the workout started.

## 5. Finished workout detail

The block is the same outlined card: overline "Block" (no number), name, description, time and rest
lines (as in the workout header), then each exercise as a section with its saved sets (`.wset.rset`, editable as
today). The number column is the set number of that exercise, as for loose ones; there are no round
headings. A block with no saved set is not shown.

## 6. States

| State | Result |
|---|---|
| Empty block | editor only: "No exercises yet." plus the add button; Save refused |
| One exercise | no exercise rest anywhere outside the editor |
| 20 rounds | plain scroll, no collapsing |
| Long name | wraps in headings, menus and finish lines; the editor field scrolls inside itself |
| Long description | shown in full, `white-space: pre-wrap`; the textarea grows (`field-sizing`; 3 rows and scroll where unsupported) |
| Many blocks in a menu | menu max 264 px wide, 50vh high, scrolls, items wrap |
| Deleted exercise | editor: "?" without history link, still movable and removable. Workout: skipped as today; a block left with none is not shown; the finish sheet lists "Removed block: <label>" only when something else changed, as the update drops it. It keeps its number |
| Loading history | read-only cells empty, as today |

## 7. Interaction, accessibility, responsive, motion

- Buttons, kebabs and menu items use the existing default, hover (mouse), `:active` scale .97, 2 px
  `--acc-text` focus ring and disabled styles. Fields, including the new `textarea`, use the underline
  that turns 2 px white.
- Targets at least 44 x 44 px.
- Names in a block start with its label, so they are unique: "Superset, Bench Press, round 2 kg" / "reps" / "done" /
  "history", "Superset, round 2 options", "Add round to Superset"; block
  fields "Block 1 name", "Block 1 description".
- Headings: block `h2`, round or exercise `h3`, exercise under a round `h4`.
- Focus: give blocks and exercises stable keys, so focus stays on the moved item's kebab. After Ungroup
  or Delete block, focus **Add block**; after Delete round, **+ Add Round**.
- Contrast: block border 4.10:1 on `--surface`, 5.06:1 on `--bg`; invalid border 4.99:1; error text
  6.03:1. All other pairs are covered by `scripts/contrast.mjs`.
- 320 px to desktop: one column; >= 900 px the existing 560 px dialog and 720 px column.
- No new animation. The block card enters like any workout card; reduced motion as today.

## 8. UI acceptance criteria

- [ ] At 320, 390 and 1280 px, `/#/routines/<id>`, `/#/workout`, the Finish sheet and `/#/history/<id>`
      match `docs/designs/exercise-blocks.html` in layout, spacing, type and colour; no horizontal scroll.
- [ ] A block is told apart from a loose exercise by its border and heading; no type is offered.
- [ ] Every move, move in/out, ungroup and delete works from a menu with the wording of section 2, by
      keyboard, without drag and drop.
- [ ] With two blocks named "Superset", menu items and finish lines say "(block 1)" / "(block 2)".
- [ ] Saving an empty block, a rest over 600 or a time block without a valid time saves nothing and shows the message at that block, focused.
- [ ] In a workout, a block of A and B with 3 rounds shows A, B, A, B, A, B under "Round n of 3"
      ("Round n" in a time block).
- [ ] Exercise rest appears between exercises only; round rest after every round but the last; with one
      exercise no exercise rest is shown. No timer, sound or alert.
- [ ] Any round can be deleted except the only one; + Add Round copies the previous round, unticked.
- [ ] Removing the last exercise of a block removes the block, and Finish lists "Removed block: <label>".
- [ ] Every exercise in a block shows its avatar and its name opens its history.
- [ ] All controls are at least 44 x 44 px, have the accessible names of section 7 and a visible focus.
