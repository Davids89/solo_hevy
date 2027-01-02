import { useEffect, useRef, useState } from 'preact/hooks'
import { dbp, delRow, getLive, getRow, loadPhotos, putRow, MUSCLES, photos, setPhoto, uid, usage } from './db.ts'
import { exerciseHistory, fitSize, fmtDay, live, PHOTO_MAX_BYTES, recentExercises, type Exercise } from './logic.ts'
import { EmptyState, Header, Icon, Menu, PillAction, RoundButton, Sheet } from './ui.tsx'
import { useSynced } from './sync.ts'
import { CREDITS } from './credits.ts'

const HAS_IMG = new Set(CREDITS.map((c) => c.id))
const src = (id: string) => `${import.meta.env.BASE_URL}exercises/${id}.webp`

loadPhotos()

/** Thumbnail: my photo if any, else the built-in's bundled image, else the name's initial. Tap = full screen (see Lightbox). */
export function Thumb({ id, name, size = 40 }: { id: string; name: string; size?: 40 | 44 | 56 }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    addEventListener('photos', f)
    return () => removeEventListener('photos', f)
  }, [])
  const url = photos.get(id) ?? (HAS_IMG.has(id) ? src(id) : '')
  if (!url) return <span class="thumb" style={{ '--s': size + 'px' }} onClick={(ev) => ev.stopPropagation()}>{(name.trim()[0] ?? '?').toUpperCase()}</span>
  return <img class="thumb" style={{ '--s': size + 'px' }} src={url} alt="" onClick={(ev) => { ev.stopPropagation(); dispatchEvent(new CustomEvent('zoom', { detail: url })) }} />
}

/** Picked file -> JPEG data URL, <= 800 px, <= 200 KB. Throws if it is not a readable image. */
async function toJpeg(file: File): Promise<string> {
  let img: ImageBitmap | HTMLImageElement
  try {
    img = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Fallback: <img> (browsers apply EXIF orientation to it by default)
    const u = URL.createObjectURL(file)
    try {
      img = new Image()
      img.src = u
      await img.decode()
    } finally {
      URL.revokeObjectURL(u)
    }
  }
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height
  const t = fitSize(w, h)
  const c = document.createElement('canvas')
  c.width = t.w
  c.height = t.h
  const x = c.getContext('2d')!
  x.fillStyle = '#fff' // PNG transparency would turn black in a JPEG
  x.fillRect(0, 0, t.w, t.h)
  x.drawImage(img, 0, 0, t.w, t.h)
  let q = 0.75
  let url = c.toDataURL('image/jpeg', q)
  while (url.length * 0.75 > PHOTO_MAX_BYTES && q > 0.3) url = c.toDataURL('image/jpeg', (q -= 0.1))
  if (!url.startsWith('data:image/jpeg')) throw new Error('no jpeg')
  return url
}

/** Mounted once in App: content-visibility on rows would clip a fixed overlay rendered inside them. */
export function Lightbox() {
  const [url, setUrl] = useState('')
  useEffect(() => {
    const f = (ev: Event) => setUrl((ev as CustomEvent<string>).detail)
    addEventListener('zoom', f)
    return () => removeEventListener('zoom', f)
  }, [])
  return url ? <img class="zoom" src={url} alt="" onClick={() => setUrl('')} /> : null
}

/** Exercise name in a card header: opens its history. `label` when the name alone is repeated on the screen. */
export function NameLink({ name, label = name, onClick }: { name: string; label?: string; onClick: () => void }) {
  // focus() because Safari does not focus a tapped button, and the sheet returns focus to its opener
  return <button class="namelink" aria-haspopup="dialog" aria-label={`${label}, history`} onClick={(ev) => { ev.currentTarget.focus(); onClick() }}>{name}</button>
}

const HIST_PAGE = 20

/** Sheet with the past sets of one exercise, newest first. An overlay: the screen below keeps its state and scroll. */
export function ExerciseHistory({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const [muscle, setMuscle] = useState('')
  const [rows, setRows] = useState<ReturnType<typeof exerciseHistory>>()
  const [err, setErr] = useState(false)
  const [max, setMax] = useState(HIST_PAGE)
  useEffect(() => {
    getRow('exercises', id).then((e) => setMuscle(e?.muscle ?? ''), () => {})
    dbp.then((d) => d.getAllFromIndex('workouts', 'startedAt')).then((w) => setRows(exerciseHistory(live(w).reverse(), id))).catch(() => setErr(true))
  }, [])
  return (
    <Sheet label={`${name}, history`} onClose={onClose}>
      <Header title={name} left={<RoundButton label="Close" icon="close" onClick={onClose} />} right={<span class="sp" />} />
      <div class="hmeta dim">
        <Thumb id={id} name={name} size={56} />
        <div>
          {muscle && <div>{muscle}</div>}
          {!!rows?.length && <div>{rows.length} {rows.length === 1 ? 'workout' : 'workouts'}</div>}
        </div>
      </div>
      {err && <div class="err" role="alert">Could not read your history. Close and try again.</div>}
      {rows?.length === 0 && <EmptyState title="No history yet" text="Finish a workout with this exercise to see its sets here." />}
      {rows?.slice(0, max).map((w) => (
        <div class="card sess" key={w.id}>
          <h2>{fmtDay(w.startedAt, Date.now())}</h2>
          <div class="dim">{w.title}</div>
          <ol>{w.sets.map((s, k) => <li key={k}><span class="dim">{k + 1}</span>{s.kg} kg x {s.reps}</li>)}</ol>
        </div>
      ))}
      {rows && rows.length > max && <button class="full" onClick={() => setMax(max + HIST_PAGE)}>Load more</button>}
    </Sheet>
  )
}

/** The library sorted by name, a reload, and whether it has been read yet. */
export function useExercises() {
  const [list, setList] = useState<Exercise[]>()
  const reload = () => getLive('exercises').then((l) => setList(l.sort((a, b) => a.name.localeCompare(b.name))))
  useEffect(() => void reload(), [])
  useSynced(reload)
  return [list ?? [], reload, !!list] as const
}

const match = (e: Exercise, q: string) => e.name.toLowerCase().includes(q.trim().toLowerCase())

/** Name + muscle form shared by the Picker and the Exercises screen. Validates, saves, then calls onSaved. */
function ExerciseForm({ start, isNew, list, onSaved, onCancel, modal }: { start: Exercise; isNew: boolean; list: Exercise[]; onSaved: (e: Exercise) => void; onCancel: () => void; modal?: boolean }) {
  const [form, setForm] = useState(start)
  const [err, setErr] = useState('')
  async function save() {
    const name = form.name.trim()
    if (!name) return setErr('Name is required')
    if (list.some((e) => e.id !== form.id && e.name.toLowerCase() === name.toLowerCase())) return setErr('An exercise with that name already exists')
    const saved = { ...form, name }
    await putRow('exercises', saved)
    onSaved(saved)
  }
  const cancel = () => {
    if (modal && JSON.stringify(form) !== JSON.stringify(start) && !confirm('Discard changes?')) return
    onCancel()
  }
  const card = (
    <div class="card">
      <input aria-label="Name" placeholder="Name" value={form.name} onInput={(e) => setForm({ ...form, name: e.currentTarget.value })} />
      <div class="bar">
        <select aria-label="Muscle" value={form.muscle} onChange={(e) => setForm({ ...form, muscle: e.currentTarget.value })}>
          {MUSCLES.map((m) => <option>{m}</option>)}
        </select>
        <button class="pri" onClick={save}>{isNew ? 'Add' : 'Save'}</button>
        <button onClick={cancel}>Cancel</button>
      </div>
      {err && <div class="err">{err}</div>}
    </div>
  )
  return modal ? <Sheet label={isNew ? 'New Exercise' : 'Edit Exercise'} onClose={cancel}><Header title={isNew ? 'New Exercise' : 'Edit Exercise'} />{card}</Sheet> : card
}

const blank = (name = ''): Exercise => ({ id: uid(), name, muscle: MUSCLES[0], builtin: false })

function PickRow({ e, onPick }: { e: Exercise; onPick: (e: Exercise) => void }) {
  return (
    <div class="list-row pick" role="button" tabIndex={0} onClick={() => onPick(e)} onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), onPick(e))}>
      <Thumb id={e.id} name={e.name} />
      <span class="grow">{e.name}<span class="dim">{e.muscle}</span></span>
    </div>
  )
}

/** Full-screen sheet: search + muscle filter + recents + A-Z. One tap picks; Create adds a new exercise and picks it. */
export function Picker({ onPick, onCancel }: { onPick: (e: Exercise) => void; onCancel: () => void }) {
  const [list] = useExercises()
  const [recentIds, setRecentIds] = useState<string[]>([])
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState('')
  const [creating, setCreating] = useState(false)
  useEffect(() => {
    dbp.then((d) => d.getAllFromIndex('workouts', 'startedAt')).then((w) => setRecentIds(recentExercises(live(w).reverse(), Infinity)))
  }, [])
  const ok = (e: Exercise) => match(e, q) && (!muscle || e.muscle === muscle)
  const all = list.filter(ok)
  const byId = new Map(list.map((e) => [e.id, e]))
  const recent = recentIds.flatMap((id) => byId.get(id) ?? []).slice(0, 10).filter(ok)
  const rows = (l: Exercise[]) => l.map((e) => <PickRow key={e.id} e={e} onPick={onPick} />)
  return (
    <Sheet label="Add Exercise" onClose={onCancel}>
      <div class="hdr bar3">
        <PillAction class="ghost" onClick={onCancel}>Cancel</PillAction>
        <h1>Add Exercise</h1>
        <PillAction class="line" onClick={() => setCreating(true)}>Create</PillAction>
      </div>
      {creating ? (
        <ExerciseForm start={blank(q.trim())} isNew list={list} onSaved={onPick} onCancel={() => setCreating(false)} />
      ) : (
        <>
          <label class="search">
            <Icon name="search" size={20} />
            <input type="search" aria-label="Search exercise" placeholder="Search exercise" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
          </label>
          <select class="full" aria-label="Muscle" value={muscle} onChange={(e) => setMuscle(e.currentTarget.value)}>
            <option value="">All Muscles</option>
            {MUSCLES.map((m) => <option>{m}</option>)}
          </select>
          {recent.length > 0 && <><h2 class="sec">Recent Exercises</h2>{rows(recent)}</>}
          <h2 class="sec">All Exercises</h2>
          {all.length ? rows(all) : (
            <div class="empty">
              <p>No exercises match '{q.trim()}'</p>
              <button class="pri" onClick={() => setCreating(true)}>Create exercise</button>
            </div>
          )}
        </>
      )}
    </Sheet>
  )
}

export function Exercises() {
  const [list, reload] = useExercises()
  const [q, setQ] = useState('')
  const [form, setForm] = useState<Exercise | null>(null)
  const [isNew, setIsNew] = useState(false)
  const [msg, setMsg] = useState('')
  const [hist, setHist] = useState<Exercise>()
  const file = useRef<HTMLInputElement>(null)
  const target = useRef('')

  const open = (e: Exercise | null) => {
    setIsNew(!e)
    setForm(e ?? blank())
  }
  async function del(e: Exercise) {
    const u = await usage(e.id)
    const warn = u.routines || u.workouts
      ? `"${e.name}" is used in ${u.routines} routine(s) and ${u.workouts} workout(s). Past workouts keep the name; routines will show "?". Delete anyway?`
      : `Delete "${e.name}"?`
    if (!confirm(warn)) return
    await delRow('exercises', e.id)
    await setPhoto(e.id)
    reload()
  }

  async function onPhoto(ev: Event) {
    const input = ev.currentTarget as HTMLInputElement
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    try {
      await setPhoto(target.current, await toJpeg(f))
      setMsg('')
    } catch {
      setMsg('That file could not be read as a picture. Nothing changed.')
    }
  }

  const shown = list.filter((e) => match(e, q))
  return (
    <>
      <Header title="Exercises" left={<RoundButton label="Back" icon="chevron-left" onClick={() => { location.hash = '#/profile' }} />} right={<PillAction onClick={() => open(null)}>New</PillAction>} />
      <input ref={file} type="file" accept="image/*" hidden onChange={onPhoto} />
      {msg && <div class="err">{msg}</div>}
      {form ? (
        <ExerciseForm key={form.id} start={form} isNew={isNew} list={list} modal={matchMedia('(min-width:900px)').matches} onSaved={() => { setForm(null); reload() }} onCancel={() => setForm(null)} />
      ) : (
        <input type="search" aria-label="Search exercise" placeholder="Search" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
      )}
      {shown.map((e) => (
        <div class="list-row xrow" key={e.id}>
          <Thumb id={e.id} name={e.name} />
          <button class="grow rowbtn" aria-haspopup="dialog" aria-label={`${e.name}, history`} onClick={(ev) => { ev.currentTarget.focus(); setHist(e) }}>{e.name}<span class="dim">{e.muscle}</span></button>
          <Menu
            label={`Options for ${e.name}`}
            items={[
              { label: 'History', onClick: () => setHist(e) },
              { label: 'Photo', onClick: () => { target.current = e.id; file.current!.click() } },
              ...(photos.has(e.id) ? [{ label: 'Remove photo', onClick: () => void setPhoto(e.id) }] : []),
              ...(e.builtin ? [] : [{ label: 'Edit', onClick: () => open(e) }, { label: 'Delete', onClick: () => void del(e), danger: true }]),
            ]}
          />
        </div>
      ))}
      {!shown.length && q.trim() && <div class="empty"><p>No exercises match '{q.trim()}'</p></div>}
      {hist && <ExerciseHistory id={hist.id} name={hist.name} onClose={() => setHist(undefined)} />}
    </>
  )
}
