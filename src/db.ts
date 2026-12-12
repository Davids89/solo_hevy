import { openDB, type DBSchema } from 'idb'
import { SCHEMA_VERSION, type Active, type Backup, type Exercise, type Routine, type Workout } from './logic.ts'

const BUILTINS: [string, string][] = [
  ['Bench Press', 'Chest'], ['Incline Bench Press', 'Chest'], ['Dumbbell Fly', 'Chest'], ['Push-Up', 'Chest'],
  ['Deadlift', 'Back'], ['Barbell Row', 'Back'], ['Pull-Up', 'Back'], ['Lat Pulldown', 'Back'], ['Seated Cable Row', 'Back'],
  ['Overhead Press', 'Shoulders'], ['Lateral Raise', 'Shoulders'], ['Face Pull', 'Shoulders'], ['Rear Delt Fly', 'Shoulders'],
  ['Barbell Curl', 'Biceps'], ['Dumbbell Curl', 'Biceps'], ['Hammer Curl', 'Biceps'],
  ['Triceps Pushdown', 'Triceps'], ['Skull Crusher', 'Triceps'], ['Dip', 'Triceps'],
  ['Squat', 'Legs'], ['Front Squat', 'Legs'], ['Leg Press', 'Legs'], ['Lunge', 'Legs'], ['Leg Extension', 'Legs'],
  ['Romanian Deadlift', 'Hamstrings'], ['Leg Curl', 'Hamstrings'], ['Hip Thrust', 'Glutes'],
  ['Standing Calf Raise', 'Calves'], ['Plank', 'Core'], ['Crunch', 'Core'], ['Hanging Leg Raise', 'Core'],
]
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Other']

interface Schema extends DBSchema {
  exercises: { key: string; value: Exercise }
  routines: { key: string; value: Routine }
  workouts: { key: string; value: Workout; indexes: { startedAt: number; importKey: string } }
  active: { key: string; value: Active }
  meta: { key: string; value: unknown }
  photos: { key: string; value: string }
}

export const dbp = openDB<Schema>('solo-hevy', 2, {
  upgrade(db, old, _new, tx) {
    if (old < 1) {
      db.createObjectStore('exercises', { keyPath: 'id' })
      db.createObjectStore('routines', { keyPath: 'id' })
      const w = db.createObjectStore('workouts', { keyPath: 'id' })
      w.createIndex('startedAt', 'startedAt')
      w.createIndex('importKey', 'importKey', { unique: true }) // for the Hevy import (T7)
      db.createObjectStore('active') // single key: 'current'
      db.createObjectStore('meta')
      for (const [name, muscle] of BUILTINS) tx.objectStore('exercises').put({ id: slug(name), name, muscle, builtin: true })
    }
    if (old < 2) db.createObjectStore('photos') // key = exerciseId, value = JPEG data URL
    tx.objectStore('meta').put(SCHEMA_VERSION, 'schemaVersion')
  },
})

export const uid = () => crypto.randomUUID()

export const getMeta = async <T,>(k: string) => (await (await dbp).get('meta', k)) as T | undefined
export const setMeta = async (k: string, v: unknown) => void (await (await dbp).put('meta', v, k))

export const getActive = async () => (await dbp).get('active', 'current')
// Called on every edit: no debounce, so a killed app loses nothing.
export const saveActive = (a: Active) => dbp.then((d) => d.put('active', a, 'current'))
export const clearActive = async () => (await dbp).delete('active', 'current')

export async function finishActive(w: Workout) {
  const tx = (await dbp).transaction(['workouts', 'active'], 'readwrite')
  tx.objectStore('workouts').put(w)
  tx.objectStore('active').delete('current')
  await tx.done
}

export async function usage(exerciseId: string) {
  const d = await dbp
  const routines = (await d.getAll('routines')).filter((r) => r.items.some((i) => i.exerciseId === exerciseId)).length
  let workouts = 0
  for await (const c of d.transaction('workouts').store) if (c.value.exercises.some((e) => e.exerciseId === exerciseId)) workouts++
  return { routines, workouts }
}

export async function exportData(): Promise<Backup> {
  const d = await dbp
  const tx = d.transaction(['exercises', 'routines', 'workouts', 'photos'])
  const [exercises, routines, workouts, keys, urls] = await Promise.all([
    tx.objectStore('exercises').getAll(), tx.objectStore('routines').getAll(), tx.objectStore('workouts').getAll(),
    tx.objectStore('photos').getAllKeys(), tx.objectStore('photos').getAll(),
  ])
  const photos = keys.map((k, i) => ({ exerciseId: k, dataUrl: urls[i] }))
  return { app: 'solo-hevy', schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), exercises, routines, workouts, photos }
}

/** Replaces everything in ONE transaction; call only with validated data. */
export async function replaceAll(b: Backup) {
  const tx = (await dbp).transaction(['exercises', 'routines', 'workouts', 'photos'], 'readwrite')
  const parts = [['exercises', b.exercises], ['routines', b.routines], ['workouts', b.workouts]] as const
  for (const [name, rows] of parts) {
    const s = tx.objectStore(name) as any
    s.clear()
    for (const r of rows) s.put(r)
  }
  tx.objectStore('photos').clear()
  for (const p of b.photos) tx.objectStore('photos').put(p.dataUrl, p.exerciseId)
  await tx.done
  await loadPhotos()
}

/** All photos in memory (a few KB each), loaded in one pass; Thumb listens to the 'photos' event. */
export const photos = new Map<string, string>()
export async function loadPhotos() {
  const tx = (await dbp).transaction('photos')
  const [keys, urls] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()])
  photos.clear()
  keys.forEach((k, i) => photos.set(k, urls[i]))
  dispatchEvent(new Event('photos'))
}
export async function setPhoto(id: string, url?: string) {
  const tx = (await dbp).transaction('photos', 'readwrite')
  if (url) tx.store.put(url, id)
  else tx.store.delete(id)
  await tx.done
  if (url) photos.set(id, url)
  else photos.delete(id)
  dispatchEvent(new Event('photos'))
}
