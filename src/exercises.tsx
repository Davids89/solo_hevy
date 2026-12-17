import { useEffect, useRef, useState } from 'preact/hooks'
import { dbp, loadPhotos, MUSCLES, photos, setPhoto, uid, usage } from './db.ts'
import { fitSize, PHOTO_MAX_BYTES, type Exercise } from './logic.ts'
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

function ExRow({ e, onClick, children }: { e: Exercise; onClick?: () => void; children?: any }) {
  return (
    <div class="row" onClick={onClick}>
      <Thumb id={e.id} name={e.name} />
      <div class="grow">{e.name}<div class="dim">{e.muscle}</div></div>
      {children}
    </div>
  )
}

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
        <ExRow key={e.id} e={e} onClick={() => onPick(e)} />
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
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const target = useRef('')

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

  return (
    <>
      <h1>Exercises</h1>
      <input ref={file} type="file" accept="image/*" hidden onChange={onPhoto} />
      {msg && <div class="err">{msg}</div>}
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
        <ExRow key={e.id} e={e}>
          <button onClick={() => { target.current = e.id; file.current!.click() }}>Photo</button>
          {photos.has(e.id) && <button onClick={() => setPhoto(e.id)}>Remove photo</button>}
          {!e.builtin && <button onClick={() => open(e)}>Edit</button>}
          {!e.builtin && <button class="bad" onClick={() => del(e)}>Delete</button>}
        </ExRow>
      ))}
    </>
  )
}
