import { useEffect, useRef, useState } from 'preact/hooks'
import { dbp, getMeta } from './db.ts'
import { backupDue, cleanNum, toNum, type Workout } from './logic.ts'
import { Thumb } from './exercises.tsx'
import { startWorkout } from './workout.tsx'

const PAGE = 50
const mins = (w: Workout) => Math.max(1, Math.round((w.endedAt - w.startedAt) / 60000))

export function History({ id }: { id?: string }) {
  return id ? <Detail id={id} /> : <List />
}

function List() {
  const [rows, setRows] = useState<Workout[]>([])
  const [more, setMore] = useState(false)
  const [due, setDue] = useState(false)

  const loading = useRef(false)
  async function load(offset: number) {
    if (loading.current) return
    loading.current = true
    try {
    const db = await dbp
    const got: Workout[] = []
    let c = await db.transaction('workouts').store.index('startedAt').openCursor(null, 'prev')
    if (c && offset) c = await c.advance(offset)
    while (c && got.length < PAGE) {
      got.push(c.value)
      c = await c.continue()
    }
    setRows((r) => (offset ? [...r, ...got] : got))
    setMore(got.length === PAGE)
    if (!offset) setDue(backupDue(got.length > 0, await getMeta<number>('lastBackupAt'), Date.now()))
    } finally {
      loading.current = false
    }
  }
  useEffect(() => void load(0), [])

  return (
    <>
      <h1>History</h1>
      {due && (
        <div class="banner">
          No backup in the last 7 days. <a href="#/settings">Export now</a> <button onClick={() => setDue(false)}>Dismiss</button>
        </div>
      )}
      <div class="bar"><button class="pri" onClick={() => startWorkout()}>Start empty workout</button></div>
      {!rows.length && <p class="dim">No workouts yet.</p>}
      {rows.map((w) => (
        <div class="row" key={w.id} onClick={() => (location.hash = `#/history/${w.id}`)}>
          <div class="grow">
            {w.title}
            <div class="dim">{new Date(w.startedAt).toLocaleDateString()} · {mins(w)} min · {w.exercises.length} exercises</div>
          </div>
        </div>
      ))}
      {more && <button onClick={() => load(rows.length)}>Load more</button>}
    </>
  )
}

function Detail({ id }: { id: string }) {
  const [w, setW] = useState<Workout>()
  // Raw strings while editing; written on Save.
  const [edit, setEdit] = useState<{ kg: string; reps: string }[][]>([])
  useEffect(() => {
    dbp.then((d) => d.get('workouts', id)).then((x) => {
      if (!x) return void (location.hash = '#/history')
      setW(x)
      setEdit(x.exercises.map((e) => e.sets.map((s) => ({ kg: String(s.kg), reps: String(s.reps) }))))
    })
  }, [id])
  if (!w) return null

  async function save() {
    const n: Workout = {
      ...w!,
      exercises: w!.exercises.map((e, i) => ({ ...e, sets: e.sets.map((_, k) => ({ kg: toNum(edit[i][k].kg) ?? 0, reps: toNum(edit[i][k].reps) ?? 0 })) })),
    }
    await (await dbp).put('workouts', n)
    setW(n)
  }
  async function del() {
    if (!confirm('Delete this workout?')) return
    await (await dbp).delete('workouts', id)
    location.hash = '#/history'
  }
  const upd = (i: number, k: number, p: Partial<{ kg: string; reps: string }>) =>
    setEdit(edit.map((r, a) => (a === i ? r.map((s, b) => (b === k ? { ...s, ...p } : s)) : r)))

  return (
    <>
      <h1>{w.title}</h1>
      <p class="dim">{new Date(w.startedAt).toLocaleString()} · {mins(w)} min</p>
      {w.exercises.map((e, i) => (
        <div class="card" key={i}>
          <header><Thumb id={e.exerciseId} name={e.name} /><h2>{e.name}</h2></header>
          {e.sets.map((_, k) => (
            <div class="set" style="grid-template-columns:28px 1fr 1fr" key={k}>
              <span class="dim">{k + 1}</span>
              <input inputMode="decimal" value={edit[i]?.[k]?.kg} onInput={(ev) => upd(i, k, { kg: cleanNum(ev.currentTarget.value, true) })} />
              <input inputMode="numeric" value={edit[i]?.[k]?.reps} onInput={(ev) => upd(i, k, { reps: cleanNum(ev.currentTarget.value, false) })} />
            </div>
          ))}
        </div>
      ))}
      <div class="bar">
        <button class="pri" onClick={save}>Save changes</button>
        <button onClick={() => (location.hash = '#/history')}>Back</button>
        <button class="bad" onClick={del}>Delete</button>
      </div>
    </>
  )
}
