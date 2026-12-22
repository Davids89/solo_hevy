import { useEffect, useState } from 'preact/hooks'
import { clearActive, dbp, finishActive, getLive, getActive, saveActive, uid } from './db.ts'
import { buildActive, cleanNum, collectLast, finishWorkout, fmtKg, fmtLive, setCount, volume, type Active, type Routine, type Workout as W } from './logic.ts'
import { Picker, Thumb } from './exercises.tsx'
import { EmptyState, Header, Icon, Menu, PillAction, RoundButton, StatBlock, SwipeRow, selectAll } from './ui.tsx'

/** Sets of the most recent finished workout per exercise id. */
async function loadLast(ids: string[]) {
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

export function Workout() {
  const [a, setA] = useState<Active>()
  const [picking, setPicking] = useState(false)
  const [msg, setMsg] = useState('')
  const [last, setLast] = useState(new Map<string, { kg: number; reps: number }[]>())
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    getActive().then((x) => (x ? setA(x) : void (location.hash = '#/history')))
  }, [])
  const idKey = a?.exercises.map((e) => e.exerciseId).join()
  useEffect(() => {
    if (idKey) loadLast(idKey.split(',')).then(setLast)
  }, [idKey])
  if (!a) return null

  // Every edit goes straight to IndexedDB (no debounce, iOS may kill the app silently).
  const edit = (f: (a: Active) => Active) => {
    const n = f(a)
    setA(n)
    saveActive(n)
  }
  const setEx = (i: number, f: (e: Active['exercises'][0]) => Active['exercises'][0]) =>
    edit((a) => ({ ...a, exercises: a.exercises.map((e, j) => (j === i ? f(e) : e)) }))
  const setSet = (i: number, k: number, p: Partial<Active['exercises'][0]['sets'][0]>) =>
    setEx(i, (e) => ({ ...e, sets: e.sets.map((s, m) => (m === k ? { ...s, ...p } : s)) }))

  async function finish() {
    const w = finishWorkout(a!, Date.now())
    if (!w.exercises.length) return setMsg('Tick at least one set as done, or discard the workout.')
    await finishActive(w)
    location.hash = '#/history'
  }
  async function discard() {
    if (!confirm('Discard this workout? Nothing will be saved.')) return
    await clearActive()
    location.hash = '#/history'
  }

  const addBtn = <button class="pri" onClick={() => setPicking(true)}>+ Add Exercise</button>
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
      </div>
      {msg && <div class="err">{msg}</div>}
      {a.exercises.length === 0 && !picking && (
        <>
          <EmptyState title="Get started" text="Add an exercise to start your workout" />
          <div class="wacts col">{addBtn}{discardBtn}</div>
        </>
      )}
      {a.exercises.map((e, i) => (
        <div class="card" key={i}>
          <header>
            <Thumb id={e.exerciseId} name={e.name} />
            <h2 class="wname">{e.name}</h2>
            <Menu label={`Options for ${e.name}`} items={[{ label: 'Remove exercise', onClick: () => edit((a) => ({ ...a, exercises: a.exercises.filter((_, j) => j !== i) })), danger: true }]} />
          </header>
          <div class="wset whead dim"><span>SET</span><span>PREVIOUS</span><span>KG</span><span>REPS</span><span><Icon name="check" size={16} /></span></div>
          {e.sets.map((s, k) => {
            const p = last.get(e.exerciseId)?.[k]
            return (
              <SwipeRow class={`wset ${s.done ? 'done' : ''}`} key={k} onDelete={() => setEx(i, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))}>
                <Menu label={`Set ${k + 1} options`} text={String(k + 1)} items={[{ label: 'Delete set', onClick: () => setEx(i, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) })), danger: true }]} />
                <span class="wprev dim">{p ? `${p.kg} kg x ${p.reps}` : '-'}</span>
                <input aria-label={`Set ${k + 1} kg`} placeholder="kg" inputMode="decimal" onFocus={selectAll} value={s.kg} onInput={(ev) => setSet(i, k, { kg: cleanNum(ev.currentTarget.value, true) })} />
                <input aria-label={`Set ${k + 1} reps`} placeholder="reps" inputMode="numeric" onFocus={selectAll} value={s.reps} onInput={(ev) => setSet(i, k, { reps: cleanNum(ev.currentTarget.value, false) })} />
                <button class="wck" aria-label={`Set ${k + 1} done`} aria-pressed={s.done} onClick={() => setSet(i, k, { done: !s.done })}><Icon name="check" /></button>
              </SwipeRow>
            )
          })}
          <button class="wadd ghost" onClick={() => setEx(i, (x) => {
            const p = x.sets[x.sets.length - 1]
            return { ...x, sets: [...x.sets, { kg: p?.kg ?? '', reps: p?.reps ?? '', done: false }] }
          })}>+ Add Set</button>
        </div>
      ))}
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
    </>
  )
}
