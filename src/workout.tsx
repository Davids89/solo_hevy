import { Fragment } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import { clearActive, dbp, finishActive, getLive, getActive, getRow, putRow, saveActive, uid } from './db.ts'
import { blockLabel, buildActive, cleanNum, collectLast, finishWorkout, firstUnticked, fmtDuration, fmtKg, fmtLive, group, MAX_ROUNDS, routineChanges, setCount, unticked, updateRoutine, volume, type Active, type ASet, type Block, type Routine, type Workout as W } from './logic.ts'
import { ExerciseHistory, NameLink, Picker, Thumb } from './exercises.tsx'
import { BlockInfo, EmptyState, Header, Icon, measuresValid, Menu, PillAction, RoundButton, Sheet, StatBlock, SwipeRow, WatchFields, selectAll } from './ui.tsx'

/** Sets of the most recent finished workout per exercise id. */
export async function loadLast(ids: string[]) {
  const db = await dbp
  // newest-first cursor over the startedAt index
  const iter = (async function* () {
    for await (const c of db.transaction('workouts').store.index('startedAt').iterate(null, 'prev')) if (!c.value.deleted) yield c.value as W
  })()
  return collectLast(iter, ids)
}

/** Starts a workout (or just returns to the one in progress). */
export async function startWorkout(routine?: Routine) {
  if (!(await getActive())) {
    const db = await dbp
    const names = new Map((await getLive('exercises')).map((e) => [e.id, e.name]))
    const last = await loadLast(routine?.items.map((i) => i.exerciseId) ?? [])
    await saveActive(buildActive(routine, names, last, Date.now(), uid()))
  }
  location.hash = '#/workout'
}

// How the last Finish ended, for the message on the saved workout. In memory and read once, so it is gone after leaving or reloading.
type Finished = 'saved' | 'updated' | 'failed'
let finished: { id: string; how: Finished } | undefined
export function takeFinished(id: string): Finished | undefined {
  const how = finished?.id === id ? finished.how : undefined
  finished = undefined
  return how
}

/** The routine of the workout as it is now, and what the workout changed in it (empty = no offer). */
async function readChanges(a: Active) {
  const [routine, ex] = await Promise.all([getRow('routines', a.routineId!), getLive('exercises')])
  const names = new Map(ex.map((e) => [e.id, e.name]))
  return { routine, names, changes: routineChanges(a, routine, names) }
}

const NO_SETS = 'Tick at least one set as done, or discard the workout.'
const SAVE_ERR = 'Could not save. Your workout is still open, try again.'

/** The one confirmation of Finish: kcal and km, what will not be saved and the offer to update the routine. */
function FinishSheet({ a, endedAt, changes, saving, err, onEdit, onSave, onBack }: { a: Active; endedAt: number; changes: string[]; saving: boolean; err: string; onEdit: (p: { kcal?: string; km?: string }) => void; onSave: (update: boolean) => void; onBack: () => void }) {
  const lost = unticked(a)
  const n = lost.reduce((s, e) => s + e.n, 0)
  const [check, setCheck] = useState(false)
  const typed = { kcal: a.kcal ?? '', km: a.km ?? '' }
  const submit = (update: boolean) => {
    setCheck(true)
    if (measuresValid(typed)) onSave(update)
  }
  return (
    <Sheet label="Finish workout" onClose={saving ? undefined : onBack}>
      <Header title="Finish workout" left={<button class="pill ghost" disabled={saving} onClick={onBack}>Back</button>} right={<span class="sp" />} />
      <div class="card fstats">
        <StatBlock label="Time" value={fmtDuration(endedAt - a.startedAt)} />
        <StatBlock label="Volume" value={fmtKg(volume(a))} />
        <StatBlock label="Sets" value={setCount(a)} />
      </div>
      <WatchFields {...typed} check={check} disabled={saving} kcalHelp="Use total calories" onEdit={onEdit} />
      {n > 0 && (
        <>
          <h2 class="fh warn">{n} {n === 1 ? 'set' : 'sets'} not ticked</h2>
          <div class="dim">Only ticked sets are saved.</div>
          {lost.map((e, i) => (
            <div class="list-row" key={i}>
              <Thumb id={e.exerciseId} name={e.name} />
              <span class="grow">{e.name}<span class="dim">{e.text}</span></span>
            </div>
          ))}
        </>
      )}
      {changes.length > 0 && (
        <>
          <h2 class="fh">Routine changes</h2>
          <ul class="chg">{changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
          {n > 0 && <div class="dim">Sets you did not tick stay in the routine.</div>}
        </>
      )}
      <div class="finact">
        {err && <div class="err" role="alert">{err}</div>}
        <button class="pri full" disabled={saving} onClick={() => submit(changes.length > 0)}>{changes.length ? 'Finish and update routine' : 'Finish workout'}</button>
        {changes.length > 0 && <button class="ghost full" disabled={saving} onClick={() => submit(false)}>Finish without updating</button>}
      </div>
    </Sheet>
  )
}

export function Workout() {
  const [a, setA] = useState<Active>()
  const [picking, setPicking] = useState(false)
  const [hist, setHist] = useState<{ id: string; name: string }>()
  const [msg, setMsg] = useState({ text: '', n: 0 }) // n re-mounts the alert, so it is announced again
  const [changes, setChanges] = useState<string[]>() // set = the Finish sheet is open
  const [saving, setSaving] = useState(false)
  const tapped = useRef(0) // when Finish was tapped: the workout ends then, not when the sheet is confirmed
  const busy = useRef(false) // a second tap can land before `saving` renders
  const live = useRef<Active | undefined>(undefined) // the workout on screen while Finish reads the routine; undefined = discarded or left
  const [last, setLast] = useState(new Map<string, { kg: number; reps: number }[]>())
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    getActive().then((x) => (x ? setA(x) : void (location.hash = '#/history')))
  }, [])
  useEffect(() => () => void (live.current = undefined), [])
  const idKey = a?.exercises.map((e) => e.exerciseId).join()
  useEffect(() => {
    if (idKey) loadLast(idKey.split(',')).then(setLast)
  }, [idKey])
  if (!a) return null

  // Every edit goes straight to IndexedDB (no debounce, iOS may kill the app silently).
  const edit = (f: (a: Active) => Active) => {
    const n = f(a)
    live.current = n
    setA(n)
    saveActive(n)
  }
  const setEx = (i: number, f: (e: Active['exercises'][0]) => Active['exercises'][0]) =>
    edit((a) => ({ ...a, exercises: a.exercises.map((e, j) => (j === i ? f(e) : e)) }))
  const setSet = (i: number, k: number, p: Partial<Active['exercises'][0]['sets'][0]>) =>
    setEx(i, (e) => ({ ...e, sets: e.sets.map((s, m) => (m === k ? { ...s, ...p } : s)) }))

  const say = (text: string) => setMsg((m) => ({ text, n: m.n + 1 }))

  async function finish() {
    if (busy.current) return
    if (!setCount(a!)) return say(NO_SETS)
    say('')
    tapped.current = Date.now()
    busy.current = true
    live.current = a
    // no offer if the routine cannot be read: finishing is never blocked
    const r = a!.routineId ? await readChanges(a!).catch(() => undefined) : undefined
    busy.current = false
    // it may have been edited, discarded or minimised during the read
    const w = live.current
    if (!w) return
    if (!setCount(w)) return say(NO_SETS)
    setChanges(r ? routineChanges(w, r.routine, r.names) : [])
  }
  async function save(update: boolean) {
    if (busy.current) return
    const w = a!
    busy.current = true
    setSaving(true)
    say('')
    try {
      await finishActive(finishWorkout(w, tapped.current))
    } catch {
      busy.current = false
      setSaving(false)
      return say(SAVE_ERR)
    }
    let how: Finished = 'saved'
    if (update) {
      try {
        // read again: it may have been deleted or edited (sync) while the sheet was open
        const { routine, names, changes } = await readChanges(w)
        if (changes.length) await putRow('routines', updateRoutine(routine!, w, names))
        how = changes.length ? 'updated' : 'failed'
      } catch {
        how = 'failed'
      }
    }
    finished = { id: w.id, how }
    location.hash = `#/history/${w.id}`
  }
  async function discard() {
    if (!confirm('Discard this workout? Nothing will be saved.')) return
    live.current = undefined
    await clearActive()
    location.hash = '#/history'
  }

  type Ex = Active['exercises'][0] & { i: number } // with its place in a.exercises
  const removeEx = (i: number) => edit((a) => ({ ...a, exercises: a.exercises.filter((_, j) => j !== i) }))
  /** Changes the sets of every exercise of a block. */
  const setRounds = (id: string, f: (sets: ASet[]) => ASet[]) =>
    edit((a) => ({ ...a, exercises: a.exercises.map((e) => (e.blockId === id ? { ...e, sets: f(e.sets) } : e)) }))
  const nextSet = (sets: ASet[]): ASet => ({ ...(sets[sets.length - 1] ?? { kg: '', reps: '' }), done: false })

  const next = firstUnticked(a)
  const rowClass = (e: Ex, k: number) => (e.sets[k].done ? 'done' : next === `${e.i}-${k}` ? 'next' : '')

  /** Previous, kg, reps and tick of one set. */
  const cells = (e: Ex, k: number, row: string) => {
    const s = e.sets[k]
    const p = last.get(e.exerciseId)?.[k]
    return (
      <>
        <span class="wprev dim">{p ? `${p.kg} kg x ${p.reps}` : '-'}</span>
        <input aria-label={`${row} kg`} placeholder="kg" inputMode="decimal" onFocus={selectAll} value={s.kg} onInput={(ev) => setSet(e.i, k, { kg: cleanNum(ev.currentTarget.value, true) })} />
        <input aria-label={`${row} reps`} placeholder="reps" inputMode="numeric" onFocus={selectAll} value={s.reps} onInput={(ev) => setSet(e.i, k, { reps: cleanNum(ev.currentTarget.value, false) })} />
        <button class="wck" aria-label={`${row} done`} aria-pressed={s.done} onClick={() => { setSet(e.i, k, { done: !s.done }); if (!s.done) say('') }}><Icon name="check" /></button>
      </>
    )
  }
  const nameLink = (e: Ex, label?: string) => <NameLink name={e.name} label={label} onClick={() => setHist({ id: e.exerciseId, name: e.name })} />

  const blockCard = (b: Block, items: Ex[]) => {
    const n = a.blocks!.indexOf(b)
    const label = blockLabel(a.blocks!, n)
    const over = `Block ${n + 1}`
    const total = items[0].sets.length
    const addId = `add-${b.id}`
    // the same exercise twice in the block: "Bench Press (2)"
    const names = items.map((e, j) => {
      const nth = items.slice(0, j + 1).filter((x) => x.exerciseId === e.exerciseId).length
      return nth > 1 ? `${e.name} (${nth})` : e.name
    })
    return (
      <section class="card block" key={b.id} aria-label={label}>
        <header class="bhead">
          <div>
            {label !== over && <span class="over">{over}</span>}
            <h2>{label === over ? over : b.name}</h2>
          </div>
          {!b.minutes && <span class="x">x{total}<span class="sr"> {total === 1 ? 'round' : 'rounds'}</span></span>}
          <Menu label={`Options for ${label}`} items={items.map((e, j) => ({ label: `Remove ${names[j]}`, danger: true, onClick: () => {
            removeEx(e.i)
            if (items.length === 1) setTimeout(() => document.getElementById('add-exercise')?.focus()) // the block goes, and its menu with it
          } }))} />
        </header>
        <BlockInfo block={b} count={items.length} />
        <div class="wset bset whead dim"><span>PREVIOUS</span><span>KG</span><span>REPS</span><span><Icon name="check" size={16} /></span></div>
        {items[0].sets.map((_, k) => (
          <Fragment key={k}>
            {k > 0 && !!b.roundRest && <div class="rr">Rest {b.roundRest} s before round {k + 1}</div>}
            <div class="rnd" role="group" aria-labelledby={`${b.id}-${k}`}>
              <div class="rh">
                <h3 id={`${b.id}-${k}`}>Round {k + 1}{!b.minutes && ` of ${total}`}</h3>
                {total > 1 && (
                  <Menu label={`${label}, round ${k + 1} options`} items={[{
                    label: `Delete round ${k + 1}`, danger: true,
                    onClick: () => {
                      setRounds(b.id, (sets) => sets.filter((_, m) => m !== k))
                      setTimeout(() => document.getElementById(addId)?.focus()) // after the render: at the maximum the button was disabled
                    },
                  }]} />
                )}
              </div>
              {items.map((e, j) => {
                const row = `${label}, ${names[j]}, round ${k + 1}`
                return <Fragment key={j}>
                  {j > 0 && !!b.rest && <div class="rx">Rest {b.rest} s before the next exercise</div>}
                  <div class="wx">
                    <div class="wxn"><Thumb id={e.exerciseId} name={e.name} /><h4 class="wname">{nameLink(e, row)}</h4></div>
                    <div class={`wset bset ${rowClass(e, k)}`}>{cells(e, k, row)}</div>
                  </div>
                </Fragment>
              })}
            </div>
          </Fragment>
        ))}
        <button class="wadd ghost" id={addId} aria-label={`Add round to ${label}`} disabled={total >= MAX_ROUNDS} onClick={() => setRounds(b.id, (sets) => [...sets, nextSet(sets)])}>+ Add Round</button>
      </section>
    )
  }

  const addBtn = <button class="pri" id="add-exercise" onClick={() => setPicking(true)}>+ Add Exercise</button>
  const discardBtn = <button class="bad" onClick={discard}>Discard Workout</button>

  return (
    <>
      <div class="wtop">
        <Header
          title={a.routineId ? a.title : 'Log Workout'}
          left={<RoundButton label="Minimise workout" icon="chevron-down" onClick={() => void (location.hash = '#/history')} />}
          right={<PillAction onClick={finish}>Finish</PillAction>}
        />
        <div class="wstats">
          <span class="wdur"><StatBlock label="Duration" value={fmtLive(now - a.startedAt)} /></span>
          <StatBlock label="Volume" value={fmtKg(volume(a))} />
          <StatBlock label="Sets" value={setCount(a)} />
        </div>
        {msg.text && !changes && <div class="err werr" role="alert" key={msg.n}>{msg.text}</div>}
      </div>
      {a.exercises.length === 0 && !picking && (
        <>
          <EmptyState title="Get started" text="Add an exercise to start your workout" />
          <div class="wacts col">{addBtn}{discardBtn}</div>
        </>
      )}
      {group(a.exercises.map((e, i): Ex => ({ ...e, i })), a.blocks).map(({ block, items }) => {
        if (block) return blockCard(block, items)
        const e = items[0]
        const delSet = (k: number) => setEx(e.i, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))
        return (
          <div class="card" key={e.i}>
            <header>
              <Thumb id={e.exerciseId} name={e.name} />
              <h2 class="wname">{nameLink(e)}</h2>
              <Menu label={`Options for ${e.name}`} items={[{ label: 'Remove exercise', onClick: () => removeEx(e.i), danger: true }]} />
            </header>
            <div class="wset whead dim"><span>SET</span><span>PREVIOUS</span><span>KG</span><span>REPS</span><span><Icon name="check" size={16} /></span></div>
            {e.sets.map((_, k) => (
              <SwipeRow class={`wset ${rowClass(e, k)}`} key={k} onDelete={() => delSet(k)}>
                <Menu label={`Set ${k + 1} options`} text={String(k + 1)} items={[{ label: 'Delete set', onClick: () => delSet(k), danger: true }]} />
                {cells(e, k, `Set ${k + 1}`)}
              </SwipeRow>
            ))}
            <button class="wadd ghost" onClick={() => setEx(e.i, (x) => ({ ...x, sets: [...x.sets, nextSet(x.sets)] }))}>+ Add Set</button>
          </div>
        )
      })}
      {a.exercises.length > 0 && <div class="wacts col">{addBtn}{discardBtn}</div>}
      {picking && (
        <Picker
          onCancel={() => setPicking(false)}
          onPick={(x) => {
            edit((a) => ({ ...a, exercises: [...a.exercises, { exerciseId: x.id, name: x.name, sets: [{ kg: '', reps: '', done: false }] }] }))
            setPicking(false)
          }}
        />
      )}
      {hist && <ExerciseHistory {...hist} onClose={() => setHist(undefined)} />}
      {changes && <FinishSheet a={a} endedAt={tapped.current} changes={changes} saving={saving} err={msg.text} onEdit={(p) => edit((a) => ({ ...a, ...p }))} onSave={save} onBack={() => { setChanges(undefined); say('') }} />}
    </>
  )
}
