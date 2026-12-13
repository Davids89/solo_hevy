import { useEffect, useState } from 'preact/hooks'
import { clearActive, dbp, finishActive, getActive, saveActive, uid } from './db.ts'
import { buildActive, cleanNum, collectLast, finishWorkout, type Active, type Routine, type Workout as W } from './logic.ts'
import { Picker, Thumb } from './exercises.tsx'

/** Starts a workout (or just returns to the one in progress). */
export async function startWorkout(routine?: Routine) {
  if (!(await getActive())) {
    const db = await dbp
    const ids = routine?.items.map((i) => i.exerciseId) ?? []
    const names = new Map((await db.getAll('exercises')).map((e) => [e.id, e.name]))
    // newest-first cursor over the startedAt index
    const iter = (async function* () {
      for await (const c of db.transaction('workouts').store.index('startedAt').iterate(null, 'prev')) yield c.value as W
    })()
    const last = await collectLast(iter, ids)
    await saveActive(buildActive(routine, names, last, Date.now(), uid()))
  }
  location.hash = '#/workout'
}

export function Workout() {
  const [a, setA] = useState<Active>()
  const [picking, setPicking] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    getActive().then((x) => (x ? setA(x) : void (location.hash = '#/history')))
  }, [])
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

  return (
    <>
      <h1>{a.title}</h1>
      {a.exercises.map((e, i) => (
        <div class="card" key={i}>
          <header>
            <Thumb id={e.exerciseId} name={e.name} />
            <h2>{e.name}</h2>
            <button class="bad" onClick={() => edit((a) => ({ ...a, exercises: a.exercises.filter((_, j) => j !== i) }))}>✕</button>
          </header>
          {e.sets.map((s, k) => (
            <div class={`set ${s.done ? 'done' : ''}`} key={k}>
              <span class="dim">{k + 1}</span>
              <input placeholder="kg" inputMode="decimal" value={s.kg} onInput={(ev) => setSet(i, k, { kg: cleanNum(ev.currentTarget.value, true) })} />
              <input placeholder="reps" inputMode="numeric" value={s.reps} onInput={(ev) => setSet(i, k, { reps: cleanNum(ev.currentTarget.value, false) })} />
              <button class={s.done ? 'pri' : ''} onClick={() => setSet(i, k, { done: !s.done })}>✓</button>
              <button class="bad" onClick={() => setEx(i, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))}>−</button>
            </div>
          ))}
          <button onClick={() => setEx(i, (x) => {
            const p = x.sets[x.sets.length - 1]
            return { ...x, sets: [...x.sets, { kg: p?.kg ?? '', reps: p?.reps ?? '', done: false }] }
          })}>+ Set</button>
        </div>
      ))}
      {picking ? (
        <Picker
          onCancel={() => setPicking(false)}
          onPick={(x) => {
            edit((a) => ({ ...a, exercises: [...a.exercises, { exerciseId: x.id, name: x.name, sets: [{ kg: '', reps: '', done: false }] }] }))
            setPicking(false)
          }}
        />
      ) : (
        <div class="bar"><button onClick={() => setPicking(true)}>+ Add exercise</button></div>
      )}
      {msg && <div class="err">{msg}</div>}
      <div class="bar">
        <button class="pri" onClick={finish}>Finish</button>
        <button class="bad" onClick={discard}>Discard</button>
      </div>
    </>
  )
}
