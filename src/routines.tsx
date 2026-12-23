import { useEffect, useState } from 'preact/hooks'
import { delRow, getLive, getRow, putRow, uid } from './db.ts'
import { cleanNum, prefill, toNum, type Routine, type WSet } from './logic.ts'
import { ExerciseHistory, NameLink, Picker, Thumb, useExercises } from './exercises.tsx'
import { loadLast, startWorkout } from './workout.tsx'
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
  const [list, , loaded] = useExercises()
  const [d, setD] = useState<Draft>({ name: '', items: [] })
  const [init, setInit] = useState(JSON.stringify(d)) // snapshot to detect unsaved changes
  const [orig, setOrig] = useState<Routine>()
  const [picking, setPicking] = useState(false)
  const [hist, setHist] = useState<{ id: string; name: string }>()
  // Last sets per exercise id: no key = still loading, undefined = no history (or it could not be read)
  const [last, setLast] = useState(new Map<string, WSet[] | undefined>())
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

  useEffect(() => {
    const ids = d.items.map((it) => it.exerciseId).filter((x) => !last.has(x))
    if (!ids.length) return
    const add = (m?: Map<string, WSet[]>) => setLast((l) => new Map([...l, ...ids.map((x) => [x, m?.get(x)] as const)]))
    loadLast(ids).then(add, () => add())
  }, [d.items.map((it) => it.exerciseId).join()])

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
      {d.items.length === 0 && <EmptyState title="Get started" text="Get started by adding an exercise to your routine." />}
      {d.items.map((it, i) => {
        const known = names.has(it.exerciseId)
        const name = names.get(it.exerciseId) ?? '?'
        // a deleted exercise is skipped when a workout starts, so its history is not used
        const prev = known ? last.get(it.exerciseId) : undefined
        const ro = prev || !loaded || (known && !last.has(it.exerciseId)) // read-only kg / reps: from history, or empty while it loads
        const from = prefill<Partial<WSet>>(it.sets.map(() => ({})), prev)
        return (
          <div class="card" key={i}>
            <header>
              <Thumb id={it.exerciseId} name={name} />
              <h2 class={known ? 'wname' : ''}>{known ? <NameLink name={name} onClick={() => setHist({ id: it.exerciseId, name })} /> : name}</h2>
              <Menu label={`Options for ${name}`} items={[
                ...(i > 0 ? [{ label: 'Move up', onClick: () => move(i, -1) }] : []),
                ...(i < d.items.length - 1 ? [{ label: 'Move down', onClick: () => move(i, 1) }] : []),
                { label: 'Remove', onClick: () => setD({ ...d, items: d.items.filter((_, j) => j !== i) }), danger: true },
              ]} />
            </header>
            {prev && <div class="dim fromlast">Kg and reps come from your last workout.</div>}
            <div class="wset rset whead dim"><span>SET</span><span>KG</span><span>REPS</span></div>
            {it.sets.map((s, k) => (
              <SwipeRow class="wset rset" key={k} onDelete={() => delSet(i, k)}>
                <Menu label={`Set ${k + 1} options`} text={String(k + 1)} items={[{ label: 'Delete set', onClick: () => delSet(i, k), danger: true }]} />
                {ro ? (
                  <>
                    <span class="ro">{prev && <><span class="sr">Set {k + 1}, </span>{from[k].kg}<span class="sr"> kg</span></>}</span>
                    <span class="ro">{prev && <>{from[k].reps}<span class="sr"> reps</span></>}</span>
                  </>
                ) : (
                  <>
                    <input aria-label={`Set ${k + 1} kg`} placeholder="kg" inputMode="decimal" onFocus={selectAll} value={s.kg} onInput={(e) => setSet(i, k, { kg: cleanNum(e.currentTarget.value, true) })} />
                    <input aria-label={`Set ${k + 1} reps`} placeholder="reps" inputMode="numeric" onFocus={selectAll} value={s.reps} onInput={(e) => setSet(i, k, { reps: cleanNum(e.currentTarget.value, false) })} />
                  </>
                )}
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
      {hist && <ExerciseHistory {...hist} onClose={() => setHist(undefined)} />}
    </Sheet>
  )
}
