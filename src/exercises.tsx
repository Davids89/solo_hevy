import { useEffect, useState } from 'preact/hooks'
import { dbp, MUSCLES, uid, usage } from './db.ts'
import type { Exercise } from './logic.ts'

export function useExercises() {
  const [list, setList] = useState<Exercise[]>([])
  const reload = () => dbp.then((d) => d.getAll('exercises')).then((l) => setList(l.sort((a, b) => a.name.localeCompare(b.name))))
  useEffect(() => void reload(), [])
  return [list, reload] as const
}

const match = (e: Exercise, q: string) => e.name.toLowerCase().includes(q.trim().toLowerCase())

/** Search + tap to pick. Used by routines and workouts. */
export function Picker({ onPick, onCancel }: { onPick: (e: Exercise) => void; onCancel: () => void }) {
  const [list] = useExercises()
  const [q, setQ] = useState('')
  return (
    <div class="card">
      <div class="bar">
        <input placeholder="Search exercise" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
        <button onClick={onCancel}>Close</button>
      </div>
      {list.filter((e) => match(e, q)).map((e) => (
        <div class="row" key={e.id} onClick={() => onPick(e)}>
          <span class="grow">{e.name}</span>
          <span class="dim">{e.muscle}</span>
        </div>
      ))}
    </div>
  )
}

export function Exercises() {
  const [list, reload] = useExercises()
  const [q, setQ] = useState('')
  const [form, setForm] = useState<Exercise | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [err, setErr] = useState('')

  const open = (e: Exercise | null) => {
    setIsNew(!e)
    setForm(e ?? { id: uid(), name: '', muscle: MUSCLES[0], builtin: false })
    setErr('')
  }
  async function save() {
    if (!form) return
    const name = form.name.trim()
    if (!name) return setErr('Name is required')
    if (list.some((e) => e.id !== form.id && e.name.toLowerCase() === name.toLowerCase())) return setErr('An exercise with that name already exists')
    await (await dbp).put('exercises', { ...form, name })
    setForm(null)
    reload()
  }
  async function del(e: Exercise) {
    const u = await usage(e.id)
    const warn = u.routines || u.workouts
      ? `"${e.name}" is used in ${u.routines} routine(s) and ${u.workouts} workout(s). Past workouts keep the name; routines will show "?". Delete anyway?`
      : `Delete "${e.name}"?`
    if (!confirm(warn)) return
    await (await dbp).delete('exercises', e.id)
    reload()
  }

  return (
    <>
      <h1>Exercises</h1>
      {form ? (
        <div class="card">
          <input placeholder="Name" value={form.name} onInput={(e) => setForm({ ...form, name: e.currentTarget.value })} />
          <div class="bar">
            <select value={form.muscle} onChange={(e) => setForm({ ...form, muscle: e.currentTarget.value })}>
              {MUSCLES.map((m) => <option>{m}</option>)}
            </select>
            <button class="pri" onClick={save}>{isNew ? 'Add' : 'Save'}</button>
            <button onClick={() => setForm(null)}>Cancel</button>
          </div>
          {err && <div class="err">{err}</div>}
        </div>
      ) : (
        <div class="bar">
          <input placeholder="Search" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
          <button class="pri" onClick={() => open(null)}>New</button>
        </div>
      )}
      {list.filter((e) => match(e, q)).map((e) => (
        <div class="row" key={e.id}>
          <div class="grow">{e.name}<div class="dim">{e.muscle}</div></div>
          {!e.builtin && <button onClick={() => open(e)}>Edit</button>}
          {!e.builtin && <button class="bad" onClick={() => del(e)}>Delete</button>}
        </div>
      ))}
    </>
  )
}
