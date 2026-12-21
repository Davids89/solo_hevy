import { useEffect, useState } from 'preact/hooks'
import { delRow, getLive, getRow, putRow, uid } from './db.ts'
import { cleanNum, toNum, type Routine } from './logic.ts'
import { Picker, Thumb, useExercises } from './exercises.tsx'
import { startWorkout } from './workout.tsx'
import { EmptyState, Header, Icon, Menu, Sheet, SwipeRow, selectAll } from './ui.tsx'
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
type Draft = { name: string; items: { exerciseId: string; sets: { reps: string; kg: string }[] }[] }

function Editor({ id }: { id: string }) {
  const isNew = id === 'new'
  const [list] = useExercises()
  const [d, setD] = useState<Draft>({ name: '', items: [] })
  const [init, setInit] = useState(JSON.stringify(d)) // snapshot to detect unsaved changes
  const [orig, setOrig] = useState<Routine>()
  const [picking, setPicking] = useState(false)
  const names = new Map(list.map((e) => [e.id, e.name]))
  const dirty = JSON.stringify(d) !== init
  const valid = d.name.trim() !== ''

  useEffect(() => {
    if (isNew) return
    getRow('routines', id).then((r) => {
      if (!r) return void (location.hash = '#/routines')
      const draft: Draft = { name: r.name, items: r.items.map((i) => ({ exerciseId: i.exerciseId, sets: i.sets.map((s) => ({ reps: String(s.reps ?? ''), kg: String(s.kg ?? '') })) })) }
      setOrig(r)
      setD(draft)
      setInit(JSON.stringify(draft))
    })
  }, [id])

  const setItem = (i: number, f: (it: Draft['items'][0]) => Draft['items'][0]) =>
    setD({ ...d, items: d.items.map((it, j) => (j === i ? f(it) : it)) })
  const setSet = (i: number, k: number, p: Partial<{ reps: string; kg: string }>) =>
    setItem(i, (x) => ({ ...x, sets: x.sets.map((y, m) => (m === k ? { ...y, ...p } : y)) }))
  const delSet = (i: number, k: number) => setItem(i, (x) => ({ ...x, sets: x.sets.filter((_, m) => m !== k) }))
  const move = (i: number, by: number) => {
    const items = [...d.items]
    ;[items[i], items[i + by]] = [items[i + by], items[i]]
    setD({ ...d, items })
  }
  async function save() {
    if (!valid) return
    const order = orig?.order ?? (await getLive('routines')).reduce((m, r) => Math.max(m, r.order + 1), 0)
    const r: Routine = {
      id: orig?.id ?? uid(), name: d.name.trim(), order,
      items: d.items.map((it) => ({ exerciseId: it.exerciseId, sets: it.sets.map((s) => ({ reps: toNum(s.reps), kg: toNum(s.kg) })) })),
    }
    await putRow('routines', r)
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
  const addBtn = <button class="pri" onClick={() => setPicking(true)}><Icon name="plus" size={20} /> Add exercise</button>

  return (
    <Sheet label={isNew ? 'Create Routine' : 'Edit Routine'} onClose={picking ? undefined : cancel}>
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
      {d.items.length === 0 && <EmptyState title="Get started" text="Get started by adding an exercise to your routine." />}
      {d.items.map((it, i) => {
        const name = names.get(it.exerciseId) ?? '?'
        return (
          <div class="card" key={i}>
            <header>
              <Thumb id={it.exerciseId} name={name} />
              <h2 class="wname">{name}</h2>
              <Menu label={`Options for ${name}`} items={[
                ...(i > 0 ? [{ label: 'Move up', onClick: () => move(i, -1) }] : []),
                ...(i < d.items.length - 1 ? [{ label: 'Move down', onClick: () => move(i, 1) }] : []),
                { label: 'Remove', onClick: () => setD({ ...d, items: d.items.filter((_, j) => j !== i) }), danger: true },
              ]} />
            </header>
            <div class="wset rset whead dim"><span>SET</span><span>KG</span><span>REPS</span></div>
            {it.sets.map((s, k) => (
              <SwipeRow class="wset rset" key={k} onDelete={() => delSet(i, k)}>
                <Menu label={`Set ${k + 1} options`} text={String(k + 1)} items={[{ label: 'Delete set', onClick: () => delSet(i, k), danger: true }]} />
                <input aria-label={`Set ${k + 1} kg`} placeholder="kg" inputMode="decimal" onFocus={selectAll} value={s.kg} onInput={(e) => setSet(i, k, { kg: cleanNum(e.currentTarget.value, true) })} />
                <input aria-label={`Set ${k + 1} reps`} placeholder="reps" inputMode="numeric" onFocus={selectAll} value={s.reps} onInput={(e) => setSet(i, k, { reps: cleanNum(e.currentTarget.value, false) })} />
              </SwipeRow>
            ))}
            <button class="wadd ghost" onClick={() => setItem(i, (x) => ({ ...x, sets: [...x.sets, { reps: '', kg: '' }] }))}>+ Add Set</button>
          </div>
        )
      })}
      <div class="wacts col">{addBtn}</div>
      {picking && (
        <Picker
          onCancel={() => setPicking(false)}
          onPick={(e) => {
            setD({ ...d, items: [...d.items, { exerciseId: e.id, sets: [{ reps: '', kg: '' }, { reps: '', kg: '' }, { reps: '', kg: '' }] }] })
            setPicking(false)
          }}
        />
      )}
    </Sheet>
  )
}
