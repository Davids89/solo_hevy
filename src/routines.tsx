import { useEffect, useState } from 'preact/hooks'
import { dbp, uid } from './db.ts'
import { cleanNum, toNum, type Routine } from './logic.ts'
import { Picker, Thumb, useExercises } from './exercises.tsx'
import { startWorkout } from './workout.tsx'

export function Routines({ id }: { id?: string }) {
  return id ? <Editor id={id} /> : <List />
}

function List() {
  const [rs, setRs] = useState<Routine[]>([])
  useEffect(() => void dbp.then((d) => d.getAll('routines')).then((l) => setRs(l.sort((a, b) => a.order - b.order))), [])
  return (
    <>
      <h1>Routines</h1>
      <div class="bar">
        <button class="pri" onClick={() => (location.hash = '#/routines/new')}>New routine</button>
        <button onClick={() => startWorkout()}>Empty workout</button>
      </div>
      {rs.map((r) => (
        <div class="row" key={r.id}>
          <div class="grow">{r.name}<div class="dim">{r.items.length} exercises</div></div>
          <button onClick={() => (location.hash = `#/routines/${r.id}`)}>Edit</button>
          <button class="pri" onClick={() => startWorkout(r)}>Start</button>
        </div>
      ))}
    </>
  )
}

// Edits are kept in local state and saved with the Save button.
type Draft = { name: string; items: { exerciseId: string; sets: { reps: string; kg: string }[] }[] }

function Editor({ id }: { id: string }) {
  const isNew = id === 'new'
  const [list] = useExercises()
  const [d, setD] = useState<Draft>({ name: '', items: [] })
  const [orig, setOrig] = useState<Routine>()
  const [picking, setPicking] = useState(false)
  const [err, setErr] = useState('')
  const names = new Map(list.map((e) => [e.id, e.name]))

  useEffect(() => {
    if (isNew) return
    dbp.then((db) => db.get('routines', id)).then((r) => {
      if (!r) return void (location.hash = '#/routines')
      setOrig(r)
      setD({ name: r.name, items: r.items.map((i) => ({ exerciseId: i.exerciseId, sets: i.sets.map((s) => ({ reps: String(s.reps ?? ''), kg: String(s.kg ?? '') })) })) })
    })
  }, [id])

  const setItem = (i: number, f: (it: Draft['items'][0]) => Draft['items'][0]) =>
    setD({ ...d, items: d.items.map((it, j) => (j === i ? f(it) : it)) })
  const move = (i: number, by: number) => {
    const items = [...d.items]
    const j = i + by
    if (j < 0 || j >= items.length) return
    ;[items[i], items[j]] = [items[j], items[i]]
    setD({ ...d, items })
  }
  async function save() {
    const name = d.name.trim()
    if (!name) return setErr('Name is required')
    const db = await dbp
    const order = orig?.order ?? (await db.getAll('routines')).reduce((m, r) => Math.max(m, r.order + 1), 0)
    const r: Routine = {
      id: orig?.id ?? uid(), name, order,
      items: d.items.map((it) => ({ exerciseId: it.exerciseId, sets: it.sets.map((s) => ({ reps: toNum(s.reps), kg: toNum(s.kg) })) })),
    }
    await db.put('routines', r)
    location.hash = '#/routines'
  }
  async function del() {
    if (!confirm(`Delete routine "${d.name}"? Past workouts are not affected.`)) return
    await (await dbp).delete('routines', id)
    location.hash = '#/routines'
  }

  return (
    <>
      <h1>{isNew ? 'New routine' : 'Edit routine'}</h1>
      <input placeholder="Routine name" value={d.name} onInput={(e) => setD({ ...d, name: e.currentTarget.value })} />
      {err && <div class="err">{err}</div>}
      {d.items.map((it, i) => (
        <div class="card" key={i}>
          <header>
            <Thumb id={it.exerciseId} name={names.get(it.exerciseId) ?? '?'} />
            <h2>{names.get(it.exerciseId) ?? '?'}</h2>
            <button onClick={() => move(i, -1)}>↑</button>
            <button onClick={() => move(i, 1)}>↓</button>
            <button class="bad" onClick={() => setD({ ...d, items: d.items.filter((_, j) => j !== i) })}>✕</button>
          </header>
          {it.sets.map((s, k) => (
            <div class="set" style="grid-template-columns:28px 1fr 1fr 44px" key={k}>
              <span class="dim">{k + 1}</span>
              <input placeholder="kg" inputMode="decimal" value={s.kg} onInput={(e) => setItem(i, (x) => ({ ...x, sets: x.sets.map((y, m) => (m === k ? { ...y, kg: cleanNum(e.currentTarget.value, true) } : y)) }))} />
              <input placeholder="reps" inputMode="numeric" value={s.reps} onInput={(e) => setItem(i, (x) => ({ ...x, sets: x.sets.map((y, m) => (m === k ? { ...y, reps: cleanNum(e.currentTarget.value, false) } : y)) }))} />
              <button class="bad" onClick={() => setItem(i, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))}>−</button>
            </div>
          ))}
          <button onClick={() => setItem(i, (x) => ({ ...x, sets: [...x.sets, { reps: '', kg: '' }] }))}>+ Set</button>
        </div>
      ))}
      {picking ? (
        <Picker
          onCancel={() => setPicking(false)}
          onPick={(e) => {
            setD({ ...d, items: [...d.items, { exerciseId: e.id, sets: [{ reps: '', kg: '' }, { reps: '', kg: '' }, { reps: '', kg: '' }] }] })
            setPicking(false)
          }}
        />
      ) : (
        <div class="bar"><button onClick={() => setPicking(true)}>+ Add exercise</button></div>
      )}
      <div class="bar">
        <button class="pri" onClick={save}>Save</button>
        <button onClick={() => (location.hash = '#/routines')}>Cancel</button>
        {!isNew && <button class="bad" onClick={del}>Delete</button>}
      </div>
    </>
  )
}
