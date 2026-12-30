import { Fragment } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { delRow, getLive, getRow, putRow, uid } from './db.ts'
import { blockLabel, cleanNum, group, MAX_MINUTES, MAX_REST, MAX_ROUNDS, prefill, resize, roundsOf, routineItems, toNum, validMinutes, validRest, type Block, type Routine, type RoutineItem, type WSet } from './logic.ts'
import { ExerciseHistory, NameLink, Picker, Thumb, useExercises } from './exercises.tsx'
import { loadLast, startWorkout } from './workout.tsx'
import { EmptyState, Header, Icon, Menu, Sheet, SwipeRow, selectAll, type MenuItem } from './ui.tsx'
import { useSynced } from './sync.ts'

export function Routines({ id }: { id?: string }) {
  return id ? <Editor id={id} /> : <List />
}

function List() {
  const [rs, setRs] = useState<Routine[]>([])
  const [ex] = useExercises()
  const reload = () => getLive('routines').then((l) => setRs(l.sort((a, b) => a.order - b.order)))
  useEffect(() => void reload(), [])
  useSynced(reload)
  const names = new Map(ex.map((e) => [e.id, e.name]))
  const add = () => (location.hash = '#/routines/new')
  async function del(r: Routine) {
    if (!confirm(`Delete routine "${r.name}"? Past workouts are not affected.`)) return
    await delRow('routines', r.id)
    setRs((l) => l.filter((x) => x.id !== r.id))
  }
  return (
    <>
      <Header title="Workout" />
      <button class="wide" onClick={() => startWorkout()}>+ Start Empty Workout</button>
      <h2 class="sect">Routines</h2>
      <button class="wide" onClick={add}><Icon name="clipboard" size={20} /> New Routine</button>
      {rs.length === 0 ? (
        <EmptyState title="No routines yet" text="Save your usual exercises as a routine to start it in one tap." action={{ label: 'New Routine', onClick: add }} />
      ) : (
        <>
          <h2 class="sect">My Routines ({rs.length})</h2>
          <div class="rgrid">
          {rs.map((r) => (
            <div class="card rcard" key={r.id}>
              <header>
                <h2>{r.name}</h2>
                <Menu label={`Options for ${r.name}`} items={[
                  { label: 'Edit', onClick: () => (location.hash = `#/routines/${r.id}`) },
                  { label: 'Delete', onClick: () => del(r), danger: true },
                ]} />
              </header>
              <div class="dim names">{r.items.map((i) => names.get(i.exerciseId)).filter(Boolean).join(', ')}</div>
              <button class="pri wide" onClick={() => startWorkout(r)}>Start Routine</button>
            </div>
          ))}
          </div>
        </>
      )}
    </>
  )
}

// Edits are kept in local state and saved with the Save button.
// `key` is stable, so a moved card keeps its DOM (and its focus); for a block it is its id.
type DItem = { key: string; exerciseId: string; sets: { reps: string; kg: string }[] }
// A time block (`timed`) has 1 round; `minutes` is kept while Goal is Rounds, but not saved.
type DBlock = { key: string; name: string; description: string; rest: string; roundRest: string; timed: boolean; minutes: string; rounds: number; items: DItem[] }
type Unit = DItem | DBlock
type Draft = { name: string; units: Unit[] }
const isBlock = (u: Unit): u is DBlock => 'items' in u
const blankSet = () => ({ reps: '', kg: '' })
const RESTS = [['rest', 'Rest between exercises (s)'], ['roundRest', 'Rest between rounds (s)']] as const

function toDraft(r: Routine): Draft {
  const item = (i: RoutineItem): DItem => ({ key: uid(), exerciseId: i.exerciseId, sets: i.sets.map((s) => ({ reps: String(s.reps ?? ''), kg: String(s.kg ?? '') })) })
  return {
    name: r.name,
    units: group(routineItems(r), r.blocks).map(({ block: b, items }) => (b ? {
      key: b.id, name: b.name, description: b.description ?? '', rest: String(b.rest ?? ''), roundRest: String(b.roundRest ?? ''), timed: !!b.minutes, minutes: String(b.minutes ?? ''), rounds: roundsOf(items), items: items.map(item),
    } : item(items[0]))),
  }
}
function fromDraft(d: Draft): Pick<Routine, 'items' | 'blocks'> {
  const item = (it: DItem): RoutineItem => ({ exerciseId: it.exerciseId, sets: it.sets.map((s) => ({ reps: toNum(s.reps), kg: toNum(s.kg) })) })
  const items = d.units.flatMap((u) => (isBlock(u) ? u.items.map((it) => ({ ...item(it), blockId: u.key })) : item(u)))
  const blocks = d.units.filter(isBlock).map((b): Block => ({
    id: b.key, name: b.name.trim() || 'Block', description: b.description.trim() ? b.description : undefined, rest: toNum(b.rest), roundRest: toNum(b.roundRest), ...(b.timed && { minutes: toNum(b.minutes) }),
  }))
  return blocks.length ? { items, blocks } : { items }
}

/** Runs once the change is on screen. */
const afterRender = (f: () => void) => void setTimeout(f)
const focusKebab = (key: string) => afterRender(() => document.getElementById(key)?.querySelector<HTMLElement>('.menu > button')?.focus())

function Editor({ id }: { id: string }) {
  const isNew = id === 'new'
  const [list, , loaded] = useExercises()
  const [d, setD] = useState<Draft>({ name: '', units: [] })
  const [init, setInit] = useState(JSON.stringify(d)) // snapshot to detect unsaved changes
  const [orig, setOrig] = useState<Routine>()
  const [picking, setPicking] = useState<{ block?: string }>()
  const [hist, setHist] = useState<{ id: string; name: string }>()
  const [tried, setTried] = useState<string[]>([]) // problems found by the last Save; each shows until it is fixed
  const addBlock = useRef<HTMLButtonElement>(null)
  // Last sets per exercise id: no key = still loading, undefined = no history (or it could not be read)
  const [last, setLast] = useState(new Map<string, WSet[] | undefined>())
  const names = new Map(list.map((e) => [e.id, e.name]))
  const dirty = JSON.stringify(d) !== init
  const valid = d.name.trim() !== ''
  const blocks = d.units.filter(isBlock)
  const label = (b: DBlock) => blockLabel(blocks, blocks.indexOf(b))
  const problems = blocks.flatMap((b) => [
    ...(b.timed && !validMinutes(b.minutes) ? [`${b.key}-minutes`] : []),
    ...RESTS.filter(([f]) => !validRest(b[f])).map(([f]) => `${b.key}-${f}`),
    ...(b.items.length ? [] : [`${b.key}-empty`]),
  ])
  const shown = (p: string) => tried.includes(p) && problems.includes(p)

  useEffect(() => {
    if (isNew) return
    getRow('routines', id).then((r) => {
      if (!r) return void (location.hash = '#/routines')
      const draft = toDraft(r)
      setOrig(r)
      setD(draft)
      setInit(JSON.stringify(draft))
    })
  }, [id])

  const usedIds = d.units.flatMap((u) => (isBlock(u) ? u.items : [u])).map((it) => it.exerciseId)
  useEffect(() => {
    const ids = usedIds.filter((x) => !last.has(x))
    if (!ids.length) return
    const add = (m?: Map<string, WSet[]>) => setLast((l) => new Map([...l, ...ids.map((x) => [x, m?.get(x)] as const)]))
    loadLast(ids).then(add, () => add())
  }, [usedIds.join()])

  const setUnits = (units: Unit[]) => setD({ ...d, units })
  const setBlock = (key: string, p: Partial<DBlock>) => setUnits(d.units.map((u) => (u.key === key && isBlock(u) ? { ...u, ...p } : u)))
  const setItem = (key: string, f: (it: DItem) => DItem) => {
    const one = (it: DItem) => (it.key === key ? f(it) : it)
    setUnits(d.units.map((u) => (isBlock(u) ? { ...u, items: u.items.map(one) } : one(u))))
  }
  const setSet = (key: string, k: number, p: Partial<{ reps: string; kg: string }>) =>
    setItem(key, (x) => ({ ...x, sets: x.sets.map((y, m) => (m === k ? { ...y, ...p } : y)) }))
  const delSet = (key: string, k: number) => setItem(key, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))
  const without = (key: string) => d.units.filter((u) => u.key !== key)
  /** Move up / down items of a menu: a loose exercise or a whole block among the units, an exercise among those of its block. */
  const moves = <T extends { key: string }>(l: T[], i: number, set: (l: T[]) => void, what = ''): MenuItem[] => {
    const go = (by: number) => () => {
      const n = [...l]
      ;[n[i], n[i + by]] = [n[i + by], n[i]]
      set(n)
      focusKebab(l[i].key)
    }
    return [
      ...(i > 0 ? [{ label: `Move ${what}up`, onClick: go(-1) }] : []),
      ...(i < l.length - 1 ? [{ label: `Move ${what}down`, onClick: go(1) }] : []),
    ]
  }
  const newBlock = () => {
    const key = uid()
    setUnits([...d.units, { key, name: '', description: '', rest: '', roundRest: '', timed: false, minutes: '', rounds: 1, items: [] }])
    afterRender(() => {
      const el = document.getElementById(key)
      el?.scrollIntoView({ block: 'center' })
      el?.querySelector('input')?.focus({ preventScroll: true })
    })
  }
  const looseMenu = (it: DItem, i: number): MenuItem[] => [
    ...moves(d.units, i, setUnits),
    ...blocks.map((b) => ({
      label: `Move into ${label(b)}`,
      onClick: () => {
        const moved = { ...it, sets: resize(it.sets, b.rounds, blankSet) }
        setUnits(without(it.key).map((u) => (u === b ? { ...b, items: [...b.items, moved] } : u)))
        focusKebab(it.key)
      },
    })),
    { label: 'Remove', onClick: () => setUnits(without(it.key)), danger: true },
  ]
  const blockItemMenu = (b: DBlock, it: DItem, j: number): MenuItem[] => {
    const rest = b.items.filter((x) => x !== it)
    return [
      ...moves(b.items, j, (items) => setBlock(b.key, { items })),
      { label: 'Move out of block', onClick: () => { setUnits(d.units.flatMap((u) => (u === b ? [{ ...b, items: rest }, it] : [u]))); focusKebab(it.key) } },
      { label: 'Remove', onClick: () => setBlock(b.key, { items: rest }), danger: true },
    ]
  }
  const blockMenu = (b: DBlock, i: number): MenuItem[] => {
    const n = b.items.length
    return [
      ...moves(d.units, i, setUnits, 'block '),
      ...(n ? [{ label: 'Ungroup exercises', onClick: () => { setUnits(d.units.flatMap((u) => (u === b ? b.items : [u]))); addBlock.current?.focus() } }] : []),
      {
        label: 'Delete block', danger: true,
        onClick: () => {
          if (!confirm(`Delete ${label(b)}${n ? ` and its ${n} ${n === 1 ? 'exercise' : 'exercises'}` : ''}?`)) return
          setUnits(without(b.key))
          addBlock.current?.focus()
        },
      },
    ]
  }

  async function save() {
    if (!valid) return
    if (problems.length) {
      setTried(problems)
      return afterRender(() => {
        // first problem in page order: a time or rest field, or the add button of an empty block
        const el = document.querySelector<HTMLElement>('.block [aria-invalid], .block.invalid > .wadd')
        el?.scrollIntoView({ block: 'center' })
        el?.focus({ preventScroll: true })
      })
    }
    const order = orig?.order ?? (await getLive('routines')).reduce((m, r) => Math.max(m, r.order + 1), 0)
    await putRow('routines', { id: orig?.id ?? uid(), name: d.name.trim(), order, ...fromDraft(d) })
    location.hash = '#/routines'
  }
  async function del() {
    if (!confirm(`Delete routine "${d.name}"? Past workouts are not affected.`)) return
    await delRow('routines', id)
    location.hash = '#/routines'
  }
  const cancel = () => {
    if (dirty && !confirm('Discard changes?')) return
    location.hash = '#/routines'
  }

  /** Card of a loose exercise, or section of one in a block (`block` = its label): there each row is a round and rows cannot be added or deleted. */
  const exercise = (it: DItem, menu: MenuItem[], block = '') => {
    const known = names.has(it.exerciseId)
    const name = names.get(it.exerciseId) ?? '?'
    // a deleted exercise is skipped when a workout starts, so its history is not used
    const prev = known ? last.get(it.exerciseId) : undefined
    const ro = prev || !loaded || (known && !last.has(it.exerciseId)) // read-only kg / reps: from history, or empty while it loads
    const from = prefill<Partial<WSet>>(it.sets.map(() => ({})), prev)
    const H = block ? 'h3' : 'h2'
    const cells = (s: DItem['sets'][0], k: number) => {
      const row = block ? `${block}, ${name}, round ${k + 1}` : `Set ${k + 1}`
      return ro ? (
        <>
          <span class="ro">{prev && <>{!block && <span class="sr">Set {k + 1}, </span>}{from[k].kg}<span class="sr"> kg</span></>}</span>
          <span class="ro">{prev && <>{from[k].reps}<span class="sr"> reps</span></>}</span>
        </>
      ) : (
        <>
          <input aria-label={`${row} kg`} placeholder="kg" inputMode="decimal" onFocus={selectAll} value={s.kg} onInput={(e) => setSet(it.key, k, { kg: cleanNum(e.currentTarget.value, true) })} />
          <input aria-label={`${row} reps`} placeholder="reps" inputMode="numeric" onFocus={selectAll} value={s.reps} onInput={(e) => setSet(it.key, k, { reps: cleanNum(e.currentTarget.value, false) })} />
        </>
      )
    }
    return (
      <div class={block ? 'bex' : 'card'} key={it.key} id={it.key}>
        <header>
          <Thumb id={it.exerciseId} name={name} />
          <H class={known ? 'wname' : ''}>{known ? <NameLink name={name} onClick={() => setHist({ id: it.exerciseId, name })} /> : name}</H>
          <Menu label={`Options for ${name}`} items={menu} />
        </header>
        {prev && <div class="dim fromlast">Kg and reps come from your last workout.</div>}
        <div class={`wset ${block ? 'eset' : 'rset'} whead dim`}><span>{block ? 'ROUND' : 'SET'}</span><span>KG</span><span>REPS</span></div>
        {it.sets.map((s, k) => (block ? (
          <div class="wset eset" key={k}>
            <span class="dim wn"><span class="sr">Round </span>{k + 1}</span>
            {cells(s, k)}
          </div>
        ) : (
          <SwipeRow class="wset rset" key={k} onDelete={() => delSet(it.key, k)}>
            <Menu label={`Set ${k + 1} options`} text={String(k + 1)} items={[{ label: 'Delete set', onClick: () => delSet(it.key, k), danger: true }]} />
            {cells(s, k)}
          </SwipeRow>
        )))}
        {!block && <button class="wadd ghost" onClick={() => setItem(it.key, (x) => ({ ...x, sets: [...x.sets, blankSet()] }))}>+ Add Set</button>}
      </div>
    )
  }

  const blockCard = (b: DBlock, i: number) => {
    const title = `Block ${blocks.indexOf(b) + 1}`
    const empty = shown(`${b.key}-empty`)
    const setRounds = (rounds: number, p: Partial<DBlock> = {}) =>
      setBlock(b.key, { ...p, rounds, items: b.items.map((it) => ({ ...it, sets: resize(it.sets, rounds, blankSet) })) })
    const numField = (f: 'minutes' | 'rest' | 'roundRest', text: string, placeholder: string, error: string) => {
      const err = `${b.key}-${f}`
      const bad = shown(err)
      return (
        <Fragment key={f}>
          <label class="bfield">
            <span>{text}</span>
            <input inputMode="numeric" placeholder={placeholder} onFocus={selectAll} value={b[f]} aria-invalid={bad || undefined} aria-describedby={bad ? err : undefined} onInput={(e) => setBlock(b.key, { [f]: e.currentTarget.value })} />
          </label>
          {bad && <div class="err berr" id={err} role="alert">{error}</div>}
        </Fragment>
      )
    }
    return (
      <section class={'card block' + (empty ? ' invalid' : '')} key={b.key} id={b.key} aria-label={title}>
        <header class="bhead">
          <div>
            <h2><span class="over">{title}</span></h2>
            <input class="bname" aria-label={`${title} name`} placeholder="Block name" maxLength={60} value={b.name} onInput={(e) => setBlock(b.key, { name: e.currentTarget.value })} />
          </div>
          <Menu label={`Options for ${label(b)}`} items={blockMenu(b, i)} />
        </header>
        <textarea aria-label={`${title} description`} placeholder="Description (optional)" rows={3} maxLength={500} value={b.description} onInput={(e) => setBlock(b.key, { description: e.currentTarget.value })} />
        <label class="bfield">
          <span>Goal</span>
          <select class="goal" value={b.timed ? 'time' : 'rounds'} onChange={(e) => setRounds(1, { timed: e.currentTarget.value === 'time' })}>
            <option value="rounds">Rounds</option>
            <option value="time">Time</option>
          </select>
        </label>
        {b.timed ? (
          <>
            {numField('minutes', 'Time (min)', 'min', `Use 1 to ${MAX_MINUTES} minutes.`)}
            <div class="dim">You add rounds during the workout.</div>
          </>
        ) : (
          <label class="bfield">
            <span>Rounds</span>
            <select value={b.rounds} onChange={(e) => setRounds(Number(e.currentTarget.value))}>
              {Array.from({ length: MAX_ROUNDS }, (_, n) => <option key={n} value={n + 1}>{n + 1}</option>)}
            </select>
          </label>
        )}
        {RESTS.map(([f, text]) => numField(f, text, '0', `Use 0 to ${MAX_REST} seconds.`))}
        {b.items.map((it, j) => exercise(it, blockItemMenu(b, it, j), label(b)))}
        {!b.items.length && <p class="dim bex">No exercises yet.</p>}
        {empty && <div class="err berr" id={`${b.key}-empty`} role="alert">Add an exercise or delete this block.</div>}
        <button class="wadd ghost" aria-label={`Add exercise to ${label(b)}`} aria-describedby={empty ? `${b.key}-empty` : undefined} onClick={() => setPicking({ block: b.key })}>+ Add exercise to block</button>
      </section>
    )
  }

  return (
    <Sheet label={isNew ? 'Create Routine' : 'Edit Routine'} onClose={picking || hist ? undefined : cancel}>
      <Header
        title={isNew ? 'Create Routine' : 'Edit Routine'}
        left={<button class="pill ghost" onClick={cancel}>Cancel</button>}
        right={
          <>
            <button class="pill" disabled={!valid} onClick={save}>Save</button>
            {!isNew && <Menu label="Routine options" items={[{ label: 'Delete routine', onClick: del, danger: true }]} />}
          </>
        }
      />
      <input class="rtitle" aria-label="Routine title" placeholder="Routine title" autoFocus={isNew} value={d.name} onInput={(e) => setD({ ...d, name: e.currentTarget.value })} />
      {d.units.length === 0 && <EmptyState title="Get started" text="Get started by adding an exercise to your routine." />}
      {d.units.map((u, i) => (isBlock(u) ? blockCard(u, i) : exercise(u, looseMenu(u, i))))}
      <div class="wacts col">
        <button class="pri" onClick={() => setPicking({})}><Icon name="plus" size={20} /> Add exercise</button>
        <button ref={addBlock} onClick={newBlock}>Add block</button>
      </div>
      {picking && (
        <Picker
          onCancel={() => setPicking(undefined)}
          onPick={(e) => {
            const b = blocks.find((x) => x.key === picking.block)
            const it: DItem = { key: uid(), exerciseId: e.id, sets: resize([], b?.rounds ?? 1, blankSet) }
            if (b) setBlock(b.key, { items: [...b.items, it] })
            else setUnits([...d.units, it])
            setPicking(undefined)
          }}
        />
      )}
      {hist && <ExerciseHistory {...hist} onClose={() => setHist(undefined)} />}
    </Sheet>
  )
}
