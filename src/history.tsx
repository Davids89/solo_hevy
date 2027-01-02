import { useEffect, useRef, useState } from 'preact/hooks'
import { dbp, delRow, getMeta, getRow, putRow } from './db.ts'
import { backupDue, cleanNum, estimateKcal, fmtDuration, fmtKg, fmtRelDate, group, readMeasure, setCount, toNum, validDuration, volume, type WExercise, type Workout } from './logic.ts'
import { BlockInfo, EmptyState, Header, Icon, measuresValid, Menu, RoundButton, StatBlock, WatchFields, selectAll } from './ui.tsx'
import { useSynced } from './sync.ts'
import { ExerciseHistory, NameLink, Thumb } from './exercises.tsx'
import { takeFinished } from './workout.tsx'
import { SyncNotice } from './login.tsx'

const PAGE = 50
const open = (id: string) => (location.hash = `#/history/${id}`)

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
    let seen = 0 // tombstones are skipped, so the offset counts live rows only
    for (let c = await db.transaction('workouts').store.index('startedAt').openCursor(null, 'prev'); c && got.length < PAGE; c = await c.continue()) {
      if (c.value.deleted || seen++ < offset) continue
      got.push(c.value)
    }
    setRows((r) => (offset ? [...r, ...got] : got))
    setMore(got.length === PAGE)
    if (!offset) setDue(backupDue(got.length > 0, await getMeta<number>('lastBackupAt'), Date.now()))
    } finally {
      loading.current = false
    }
  }
  useEffect(() => void load(0), [])
  useSynced(() => void load(0))

  return (
    <>
      <Header title="Home" />
      <SyncNotice />
      {due && (
        <div class="card notice">
          <span>No backup in the last 7 days.</span>
          <a href="#/settings">Export now</a>
          <button onClick={() => setDue(false)}>Dismiss</button>
        </div>
      )}
      {!rows.length && (
        <EmptyState title="No workouts yet" text="Start a workout from the Workout tab" action={{ label: 'Go to Workout', onClick: () => (location.hash = '#/routines') }} />
      )}
      {rows.map((w) => (
        <div class="card wcard" key={w.id} role="link" tabIndex={0} onClick={() => open(w.id)} onKeyDown={(ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === ev.currentTarget) { ev.preventDefault(); open(w.id) } }}>
          <h2>{w.title}</h2>
          <div class="dim">{fmtRelDate(w.startedAt, Date.now())}</div>
          <div class="stats">
            <StatBlock label="Time" value={fmtDuration(w.endedAt - w.startedAt)} />
            <StatBlock label="Volume" value={fmtKg(volume(w))} />
            <StatBlock label="Sets" value={setCount(w)} />
          </div>
          {w.exercises.slice(0, 3).map((e, i) => (
            <div class="ex" key={i}>
              <Thumb id={e.exerciseId} name={e.name} size={56} />
              <span>{e.sets.length} {e.sets.length === 1 ? 'set' : 'sets'} {e.name}</span>
            </div>
          ))}
          {w.exercises.length > 3 && <div class="dim">See {w.exercises.length - 3} more exercise{w.exercises.length === 4 ? '' : 's'}</div>}
        </div>
      ))}
      {more && <button class="full" onClick={() => load(rows.length)}>Load more</button>}
    </>
  )
}

const SAVED = {
  saved: 'Workout saved',
  updated: 'Workout saved and routine updated',
  failed: 'Workout saved. The routine could not be updated.',
}

function Detail({ id }: { id: string }) {
  const [saved] = useState(() => takeFinished(id)) // only on arrival from Finish
  const [hist, setHist] = useState<{ id: string; name: string }>()
  const [w, setW] = useState<Workout>()
  // Raw strings while editing; written on Save.
  const [edit, setEdit] = useState<{ kg: string; reps: string }[][]>([])
  const [typed, setTyped] = useState({ kcal: '', km: '' })
  const [check, setCheck] = useState(false)
  const [body, setBody] = useState<number>()
  useEffect(() => {
    Promise.all([getRow('workouts', id), getMeta<number>('bodyKg')]).then(([x, kg]) => {
      if (!x) return void (location.hash = '#/history')
      setBody(kg)
      setTyped({ kcal: String(x.kcal ?? ''), km: String(x.km ?? '') })
      setW(x)
      setEdit(x.exercises.map((e) => e.sets.map((s) => ({ kg: String(s.kg), reps: String(s.reps) }))))
    })
  }, [id])
  if (!w) return null

  async function save() {
    setCheck(true)
    if (!measuresValid(typed)) return
    const { kcal: _, km: __, ...rest } = w!
    const kcal = readMeasure('kcal', typed.kcal), km = readMeasure('km', typed.km)
    const n: Workout = {
      ...rest,
      ...(kcal && { kcal }),
      ...(km && { km }),
      exercises: w!.exercises.map((e, i) => ({ ...e, sets: e.sets.map((_, k) => ({ kg: toNum(edit[i][k].kg) ?? 0, reps: toNum(edit[i][k].reps) ?? 0 })) })),
    }
    await putRow('workouts', n)
    setCheck(false)
    setW(n)
  }
  async function del() {
    if (!confirm('Delete this workout?')) return
    await delRow('workouts', id)
    location.hash = '#/history'
  }
  const upd = (i: number, k: number, p: Partial<{ kg: string; reps: string }>) =>
    setEdit(edit.map((r, a) => (a === i ? r.map((s, b) => (b === k ? { ...s, ...p } : s)) : r)))

  const kcalHelp = readMeasure('kcal', typed.kcal) !== undefined || !validDuration(w) ? undefined
    : body ? `≈ ${estimateKcal(w, body)!.toLocaleString()} kcal estimated` : <a href="#/settings">Add body weight in Settings</a>

  const exercise = (e: WExercise & { i: number }, block = false) => {
    const { i } = e
    const H = block ? 'h3' : 'h2'
    return (
      <div class={block ? 'bex' : 'card'} key={i}>
        <header><Thumb id={e.exerciseId} name={e.name} size={44} /><H class="wname"><NameLink name={e.name} onClick={() => setHist({ id: e.exerciseId, name: e.name })} /></H></header>
        {e.sets.map((_, k) => (
          <div class="wset rset" key={k}>
            <span class="dim wn">{k + 1}</span>
            <input aria-label={`Set ${k + 1} kg`} inputMode="decimal" onFocus={selectAll} value={edit[i]?.[k]?.kg} onInput={(ev) => upd(i, k, { kg: cleanNum(ev.currentTarget.value, true) })} />
            <input aria-label={`Set ${k + 1} reps`} inputMode="numeric" onFocus={selectAll} value={edit[i]?.[k]?.reps} onInput={(ev) => upd(i, k, { reps: cleanNum(ev.currentTarget.value, false) })} />
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <Header
        title={w.title}
        left={<RoundButton label="Back" icon="chevron-left" onClick={() => (location.hash = '#/history')} />}
        right={<Menu items={[{ label: 'Delete', onClick: del, danger: true }]} />}
      />
      {saved && <div class={'savedmsg' + (saved === 'failed' ? ' warn' : '')} role="status"><Icon name="check" size={20} /><span>{SAVED[saved]}</span></div>}
      <p class="dim">{new Date(w.startedAt).toLocaleString()} · {fmtDuration(w.endedAt - w.startedAt)}</p>
      <WatchFields {...typed} check={check} kcalHelp={kcalHelp} onEdit={(p) => setTyped((t) => ({ ...t, ...p }))} />
      {group(w.exercises.map((e, i) => ({ ...e, i })), w.blocks).map(({ block: b, items }) => (b ? (
        <section class="card block" key={b.id} aria-label={b.name || 'Block'}>
          {!['', 'Block'].includes(b.name) && <span class="over">Block</span>}
          <h2>{b.name || 'Block'}</h2>
          <BlockInfo block={b} count={items.length} />
          {items.map((e) => exercise(e, true))}
        </section>
      ) : exercise(items[0])))}
      <div class="bar">
        <button class="pri" onClick={save}>Save changes</button>
      </div>
      {hist && <ExerciseHistory {...hist} onClose={() => setHist(undefined)} />}
    </>
  )
}
