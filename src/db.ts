import { openDB, type DBSchema } from 'idb'
import { live, merge, photoPull, SCHEMA_VERSION, stamp, stripSync, tombstone, type Active, type Backup, type Exercise, type Routine, type Sync, type Workout } from './logic.ts'

// To add one: append ['Name', 'Muscle', N] with N = the current DB_VERSION + 1 (existing devices get it on next open).
const BUILTINS: [name: string, muscle: string, since?: number][] = [
  ['Bench Press', 'Chest'], ['Incline Bench Press', 'Chest'], ['Dumbbell Fly', 'Chest'], ['Push-Up', 'Chest'],
  ['Deadlift', 'Back'], ['Barbell Row', 'Back'], ['Pull-Up', 'Back'], ['Lat Pulldown', 'Back'], ['Seated Cable Row', 'Back'],
  ['Overhead Press', 'Shoulders'], ['Lateral Raise', 'Shoulders'], ['Face Pull', 'Shoulders'], ['Rear Delt Fly', 'Shoulders'],
  ['Barbell Curl', 'Biceps'], ['Dumbbell Curl', 'Biceps'], ['Hammer Curl', 'Biceps'],
  ['Triceps Pushdown', 'Triceps'], ['Skull Crusher', 'Triceps'], ['Dip', 'Triceps'],
  ['Squat', 'Legs'], ['Front Squat', 'Legs'], ['Leg Press', 'Legs'], ['Lunge', 'Legs'], ['Leg Extension', 'Legs'],
  ['Romanian Deadlift', 'Hamstrings'], ['Leg Curl', 'Hamstrings'], ['Hip Thrust', 'Glutes'],
  ['Standing Calf Raise', 'Calves'], ['Plank', 'Core'], ['Crunch', 'Core'], ['Hanging Leg Raise', 'Core'],
  ['Overhead Walking Lunge', 'Legs', 4], // shown as 'Walking Lunge': the upgrade to 5 renames it; this name still gives its id
  ['Kettlebell Thruster', 'Legs', 6],
  ['Mountain Climber (Slow)', 'Core', 7], ['Mountain Climber (Fast)', 'Core', 7],
  ['Bulgarian Split Squat', 'Legs', 8], ['Reverse Lunge', 'Legs', 8], ['Side Lunge', 'Legs', 8], ['Cossack Squat', 'Legs', 8],
  ['Step-Up', 'Legs', 8], ['Step-Down', 'Legs', 8], ['Jump Squat', 'Legs', 8],
  ['Kettlebell Swing', 'Glutes', 8],
  ['TRX Row', 'Back', 8], ['Chest-Supported Dumbbell Row', 'Back', 8], ['Single-Arm Kettlebell Row', 'Back', 8], ['Renegade Row', 'Back', 8],
  ['Seated Single-Arm Front Raise', 'Shoulders', 8], ['Kettlebell Clean and Push Press', 'Shoulders', 8], ['Dumbbell Snatch', 'Shoulders', 8],
  ['Overhead Cable Triceps Extension', 'Triceps', 8],
  ['Hollow Hold', 'Core', 8], ['Side Plank', 'Core', 8], ['Side Plank with Hip Abduction', 'Core', 8], ['Plank Up-Down', 'Core', 8],
  ['V-Up', 'Core', 8], ['Medicine Ball Sit-Up', 'Core', 8], ['Pallof Press', 'Core', 8],
  ['Treadmill Walk', 'Other', 8], ['Treadmill Run', 'Other', 8], ['Rowing Machine', 'Other', 8], ['Bike Erg', 'Other', 8],
  ['Manmaker', 'Other', 8], ['Burpee Over the Line', 'Other', 8],
]
const DB_VERSION = Math.max(5, ...BUILTINS.map(([, , since = 1]) => since)) // 5 = last hand-written upgrade step
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Other']

interface Schema extends DBSchema {
  exercises: { key: string; value: Exercise }
  routines: { key: string; value: Routine }
  workouts: { key: string; value: Workout; indexes: { startedAt: number; importKey: string } }
  active: { key: string; value: Active }
  meta: { key: string; value: unknown }
  photos: { key: string; value: PhotoRec }
}

/** Photo store value (key = exerciseId). A removed photo is a tombstone with an empty dataUrl. */
export type PhotoRec = { dataUrl: string } & Sync
type Store = 'exercises' | 'routines' | 'workouts' | 'photos'

export const dbp = openDB<Schema>('solo-hevy', DB_VERSION, {
  async upgrade(db, old, _new, tx) {
    if (old < 1) {
      db.createObjectStore('exercises', { keyPath: 'id' })
      db.createObjectStore('routines', { keyPath: 'id' })
      const w = db.createObjectStore('workouts', { keyPath: 'id' })
      w.createIndex('startedAt', 'startedAt')
      w.createIndex('importKey', 'importKey', { unique: true }) // for the Hevy import (T7)
      db.createObjectStore('active') // single key: 'current'
      db.createObjectStore('meta')
    }
    if (old < 2) db.createObjectStore('photos') // key = exerciseId
    tx.objectStore('meta').put(SCHEMA_VERSION, 'schemaVersion')
    if (old < 3) {
      // Existing rows: updatedAt 0 (a cloud copy of the same id wins) and dirty (a first sync uploads them).
      for (const name of ['exercises', 'routines', 'workouts', 'photos'] as const) {
        for (let c = await tx.objectStore(name).openCursor(); c; c = await c.continue()) {
          const v: any = c.value
          await c.update({ ...(typeof v === 'string' ? { dataUrl: v } : v), updatedAt: 0, deleted: false, dirty: true })
        }
      }
    }
    // Built-ins newer than this device, same stamps. A row that already has the id (edited, synced or deleted) is kept.
    const ex = tx.objectStore('exercises')
    for (const [name, muscle, since = 1] of BUILTINS) {
      const id = slug(name)
      if (old < since && !(await ex.getKey(id))) await ex.put({ id, name, muscle, builtin: true, updatedAt: 0, deleted: false, dirty: true })
    }
    if (old < 5) {
      // Rename, also for the row just added. updatedAt + 1: beats the cloud copy with the old name, loses to any real edit or delete.
      const r = await ex.get('overhead-walking-lunge')
      if (r && !r.deleted && r.name === 'Overhead Walking Lunge') await ex.put({ ...r, name: 'Walking Lunge', updatedAt: (r.updatedAt ?? 0) + 1, dirty: true })
    }
  },
})

/** Tells the sync engine (T16) that local data changed. */
const wrote = () => dispatchEvent(new Event('sh-write'))

export const uid = () => crypto.randomUUID()

export const getMeta = async <T,>(k: string) => (await (await dbp).get('meta', k)) as T | undefined
export const setMeta = async (k: string, v: unknown) => void (await (await dbp).put('meta', v, k))

/** The only way screens write: stamps updatedAt + dirty. */
export const putRow = async (store: Exclude<Store, 'photos'>, row: Exercise | Routine | Workout) => {
  await (await dbp).put(store as any, stamp(row, Date.now()) as any)
  wrote()
}
/** Delete = keep the row as a tombstone. */
export async function delRow(store: Exclude<Store, 'photos'>, id: string) {
  const d = await dbp
  const r = await d.get(store as any, id)
  if (r) await d.put(store as any, tombstone(r as object, Date.now()) as any)
  wrote()
}
/** What the dashboard reads: all workouts, exercises with the deleted ones, and the body weight (T46). */
export async function readDashboard() {
  const d = await dbp
  return Promise.all([d.getAll('workouts'), d.getAll('exercises'), getMeta<number>('bodyKg')])
}
/** All rows of a store that are not tombstones. */
export const getLive = async <S extends Exclude<Store, 'photos'>>(store: S) => live((await (await dbp).getAll(store)) as Sync[]) as Schema[S]['value'][]
/** One row, or undefined if missing or deleted. */
export async function getRow<S extends Exclude<Store, 'photos'>>(store: S, id: string) {
  const r = (await (await dbp).get(store, id)) as (Sync & Schema[S]['value']) | undefined
  return r && !r.deleted ? (r as Schema[S]['value']) : undefined
}

export const getActive = async () => (await dbp).get('active', 'current')
// Called on every edit: no debounce, so a killed app loses nothing.
export const saveActive = (a: Active) => dbp.then((d) => d.put('active', a, 'current'))
export const clearActive = async () => (await dbp).delete('active', 'current')

export async function finishActive(w: Workout) {
  const tx = (await dbp).transaction(['workouts', 'active'], 'readwrite')
  tx.objectStore('workouts').put(stamp(w, Date.now()))
  tx.objectStore('active').delete('current')
  await tx.done
  wrote()
}

export async function usage(exerciseId: string) {
  const d = await dbp
  const routines = (await getLive('routines')).filter((r) => r.items.some((i) => i.exerciseId === exerciseId)).length
  let workouts = 0
  for await (const c of d.transaction('workouts').store) if (!c.value.deleted && c.value.exercises.some((e) => e.exerciseId === exerciseId)) workouts++
  return { routines, workouts }
}

export async function exportData(): Promise<Backup> {
  const d = await dbp
  const tx = d.transaction(['exercises', 'routines', 'workouts', 'photos', 'meta'])
  const [exercises, routines, workouts, keys, recs, bodyKg] = await Promise.all([
    tx.objectStore('exercises').getAll(), tx.objectStore('routines').getAll(), tx.objectStore('workouts').getAll(),
    tx.objectStore('photos').getAllKeys(), tx.objectStore('photos').getAll(),
    tx.objectStore('meta').get('bodyKg') as Promise<number | undefined>,
  ])
  const photos = keys.flatMap((k, i) => (recs[i].deleted ? [] : [{ exerciseId: k, dataUrl: recs[i].dataUrl }]))
  const out = <T extends Sync>(l: T[]) => live(l).map(stripSync)
  return { app: 'solo-hevy', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), exercises: out(exercises) as Exercise[], routines: out(routines) as Routine[], workouts: out(workouts) as Workout[], photos, bodyKg }
}

/** Import in ONE transaction; call only with validated data. Backup rows are stamped now; rows not in it become tombstones. */
export async function replaceAll(b: Backup) {
  const now = Date.now()
  const tx = (await dbp).transaction(['exercises', 'routines', 'workouts', 'photos', 'meta'], 'readwrite')
  const parts = [['exercises', b.exercises], ['routines', b.routines], ['workouts', b.workouts]] as const
  for (const [name, rows] of parts) {
    const s = tx.objectStore(name) as any
    const keep = new Set(rows.map((r) => r.id))
    for (const r of (await s.getAll()) as (Sync & { id: string })[]) if (!keep.has(r.id) && !r.deleted) s.put(tombstone(r, now))
    for (const r of rows) s.put(stamp(r, now))
  }
  const ps = tx.objectStore('photos')
  const keep = new Set(b.photos.map((p) => p.exerciseId))
  for (const k of await ps.getAllKeys()) {
    const r = await ps.get(k)
    if (r && !keep.has(k) && !r.deleted) ps.put(tombstone({ dataUrl: '' }, now), k)
  }
  for (const p of b.photos) ps.put(stamp({ dataUrl: p.dataUrl }, now), p.exerciseId)
  if (b.bodyKg !== undefined) tx.objectStore('meta').put(b.bodyKg, 'bodyKg') // a backup without it keeps the current one
  await tx.done
  wrote()
  await loadPhotos()
}

/** All photos in memory (a few KB each), loaded in one pass; Thumb listens to the 'photos' event. */
export const photos = new Map<string, string>()
export async function loadPhotos() {
  const tx = (await dbp).transaction('photos')
  const [keys, urls] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()])
  photos.clear()
  keys.forEach((k, i) => !urls[i].deleted && photos.set(k, urls[i].dataUrl))
  dispatchEvent(new Event('photos'))
}
export async function setPhoto(id: string, url?: string) {
  const tx = (await dbp).transaction('photos', 'readwrite')
  if (url) tx.store.put(stamp({ dataUrl: url }, Date.now()), id)
  else if (await tx.store.get(id).then((r) => r && !r.deleted)) tx.store.put(tombstone({ dataUrl: '' }, Date.now()), id)
  await tx.done
  wrote()
  if (url) photos.set(id, url)
  else photos.delete(id)
  dispatchEvent(new Event('photos'))
}

const TABLES = ['exercises', 'routines', 'workouts'] as const
/** Dirty rows per synced table (photos: getDirtyPhotos). */
export async function getDirty(store: (typeof TABLES)[number]) {
  return ((await (await dbp).getAll(store)) as ({ id: string } & Sync)[]).filter((r) => r.dirty)
}
export async function countDirty() {
  return (await Promise.all(TABLES.map(getDirty))).reduce((n, l) => n + l.length, (await getDirtyPhotos()).length)
}
/** Marks rows clean, but only if they were not edited since they were uploaded. */
export async function markClean(store: (typeof TABLES)[number], sent: { id: string; updatedAt?: number }[]) {
  const tx = (await dbp).transaction(store, 'readwrite')
  for (const r of sent) {
    const cur = (await tx.store.get(r.id)) as (Sync & { id: string }) | undefined
    if (cur && cur.updatedAt === r.updatedAt) tx.store.put({ ...cur, dirty: false } as any)
  }
  await tx.done
}
/** Applies a page of cloud rows with the sync rule. Returns true if local data changed. */
export async function applyCloud(store: (typeof TABLES)[number], rows: { id: string; data: object; updated_at: number; deleted: boolean }[]) {
  const tx = (await dbp).transaction(store, 'readwrite')
  let changed = false
  for (const c of rows) {
    const cloud = { ...c.data, id: c.id, updatedAt: c.updated_at, deleted: c.deleted, dirty: false } as Sync & { id: string }
    const m = merge((await tx.store.get(c.id)) as (Sync & { id: string }) | undefined, cloud)
    if (m.from === 'cloud') tx.store.put(cloud as any), (changed = true)
  }
  await tx.done
  return changed
}

// ---- Photos (T18): the store has no id in its values (key = exerciseId), so they get their own helpers.
export async function getDirtyPhotos() {
  const tx = (await dbp).transaction('photos')
  const [keys, recs] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()])
  return keys.flatMap((id, i) => (recs[i].dirty ? [{ id, ...recs[i] }] : []))
}
export const getPhotoRec = async (id: string) => (await dbp).get('photos', id)
/** Marks a photo clean, but only if it was not changed since it was uploaded. */
export async function markPhotoClean(id: string, updatedAt?: number) {
  const tx = (await dbp).transaction('photos', 'readwrite')
  const cur = await tx.store.get(id)
  if (cur && cur.updatedAt === updatedAt) tx.store.put({ ...cur, dirty: false }, id)
  await tx.done
}
/** Applies pulled photos (downloaded images in dataUrl) with the sync rule. Returns true if local photos changed. */
export async function applyCloudPhotos(rows: { id: string; updatedAt: number; deleted: boolean; dataUrl: string }[]) {
  const tx = (await dbp).transaction('photos', 'readwrite')
  let changed = false
  for (const c of rows) {
    // Checked again: the local photo may have changed while the image downloaded.
    const act = photoPull(await tx.store.get(c.id), c)
    if (act === 'keep' || act === 'same' || (act === 'download' && !c.dataUrl)) continue
    tx.store.put({ dataUrl: act === 'delete' ? '' : c.dataUrl, updatedAt: c.updatedAt, deleted: c.deleted, dirty: false }, c.id)
    changed = true
  }
  await tx.done
  if (changed) await loadPhotos()
  return changed
}
