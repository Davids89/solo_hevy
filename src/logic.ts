// Pure logic (no DOM, no IndexedDB) so it can be tested with `node --test`.
export type Exercise = { id: string; name: string; muscle: string; builtin: boolean } & Sync
/** Exercises done in rounds (superset, circuit...). It has no type. Its rounds are the number of sets of its exercises. Rests in seconds, 0 = none.
 * `minutes` = done for that time instead of a number of rounds: the rounds are added during the workout. */
export type Block = { id: string; name: string; description?: string; rest?: number; roundRest?: number; minutes?: number }
// Items stay a flat list and point to their block, so older versions of the app can still read the row.
export type RoutineItem = { exerciseId: string; sets: { reps?: number; kg?: number }[]; blockId?: string }
export type Routine = { id: string; name: string; order: number; items: RoutineItem[]; blocks?: Block[] } & Sync
export type WSet = { reps: number; kg: number }
export type WExercise = { exerciseId: string; name: string; sets: WSet[]; blockId?: string }
export type Workout = {
  id: string
  startedAt: number
  endedAt: number
  title: string
  routineId?: string
  exercises: WExercise[]
  blocks?: Block[] // own copy: later routine edits do not change it
  importKey?: string
} & Sync
// Active workout keeps raw strings so typing "12." or "" works; converted on finish.
export type ASet = { reps: string; kg: string; done: boolean }
export type Active = {
  id: string // fixed at start, so Finish is idempotent (same id = same record)
  startedAt: number
  title: string
  routineId?: string
  exercises: { exerciseId: string; name: string; sets: ASet[]; blockId?: string }[]
  blocks?: Block[] // as at the start; one whose exercises were all removed or deleted from the library stays here, so numbers and labels do not change
  base?: [exerciseId: string, sets: number, blockId?: string][] // what a routine workout started with (T37); missing in older ones
}

export const SCHEMA_VERSION = 2 // backup file format (the IndexedDB version is separate, in db.ts)

// Sync fields kept on exercises, routines, workouts and photo records (see T14). Optional in the types
// so code that builds rows does not have to set them; db.ts stamps them on every write.
export type Sync = { updatedAt?: number; deleted?: boolean; dirty?: boolean }
const SYNC_KEYS = ['updatedAt', 'deleted', 'dirty'] as const
/** Row ready to save: client time, not deleted, to upload. */
export const stamp = <T extends object>(row: T, now: number): T & Required<Sync> => ({ ...row, updatedAt: now, deleted: false, dirty: true })
/** Deleted row kept as a tombstone so the delete can reach other devices. */
export const tombstone = <T extends object>(row: T, now: number): T & Required<Sync> => ({ ...row, updatedAt: now, deleted: true, dirty: true })
/** Rows a screen may show. */
export const live = <T extends Sync>(rows: T[]): T[] => rows.filter((r) => !r.deleted)
/** Row as written in a backup: no sync fields. */
export function stripSync<T extends Sync>(row: T): Omit<T, keyof Sync> {
  const r: any = { ...row }
  for (const k of SYNC_KEYS) delete r[k]
  return r
}
/** Sync rule for one id: the strictly higher updatedAt wins, a tie keeps the cloud copy, a row missing on one side is copied. */
export function merge<T extends Sync>(local: T | undefined, cloud: T | undefined): { row: T | undefined; from: 'local' | 'cloud' } {
  if (!local || (cloud && (cloud.updatedAt ?? 0) >= (local.updatedAt ?? 0))) return { row: cloud, from: 'cloud' }
  return { row: local, from: 'local' }
}
/** What a pulled photo row means for the local copy: the sync rule, plus 'same' (this version is already here, don't download it again). */
export function photoPull(local: Sync | undefined, cloud: { updatedAt: number; deleted: boolean }): 'keep' | 'same' | 'delete' | 'download' {
  if (merge(local, cloud).from === 'local') return 'keep'
  if (local && !local.dirty && (local.updatedAt ?? 0) === cloud.updatedAt && !!local.deleted === cloud.deleted) return 'same'
  return cloud.deleted ? 'delete' : 'download'
}
export type Photo = { exerciseId: string; dataUrl: string }
export const PHOTO_MAX_PX = 800
export const PHOTO_MAX_BYTES = 200_000

/** Size that fits in max x max keeping the aspect ratio; never upscales. */
export function fitSize(w: number, h: number, max = PHOTO_MAX_PX): { w: number; h: number } {
  const k = Math.min(1, max / Math.max(w, h))
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) }
}

/** Keeps only a non-negative number: comma -> dot, no sign, one separator. */
export function cleanNum(s: string, decimal: boolean): string {
  if (!decimal) return s.replace(/\D/g, '')
  const t = s.replace(',', '.').replace(/[^\d.]/g, '')
  const i = t.indexOf('.')
  return i < 0 ? t : t.slice(0, i + 1) + t.slice(i + 1).replace(/\./g, '')
}

/** Empty or invalid -> undefined. */
export function toNum(s: string): number | undefined {
  const n = parseFloat(cleanNum(s, true))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** Sets from the most recent workout (iterated newest first) per exercise id. */
export async function collectLast(
  newestFirst: Iterable<Workout> | AsyncIterable<Workout>,
  ids: string[],
): Promise<Map<string, WSet[]>> {
  const found = new Map<string, WSet[]>()
  for await (const w of newestFirst) {
    for (const e of w.exercises) {
      if (ids.includes(e.exerciseId) && !found.has(e.exerciseId) && e.sets.length) found.set(e.exerciseId, e.sets)
    }
    if (found.size >= new Set(ids).size) break
  }
  return found
}

const str = (n?: number) => (n === undefined ? '' : String(n))

/** The routine decides how many sets; kg and reps come from last time (extra sets repeat its final set), else from the routine. */
export const prefill = <T,>(targets: T[], last?: WSet[]): (T | WSet)[] => targets.map((t, i) => last?.[i] ?? last?.[last.length - 1] ?? t)

export const MAX_ROUNDS = 20
export const MAX_REST = 600
export const MAX_MINUTES = 120
/** Text of a rest field: empty or a whole number of seconds in range. */
export const validRest = (s: string) => /^\d*$/.test(s.trim()) && Number(s) <= MAX_REST

/** Text of the time of a block: a whole number of minutes in range. */
export const validMinutes = (s: string) => /^\d+$/.test(s.trim()) && Number(s) >= 1 && Number(s) <= MAX_MINUTES

/** Exercises in order, those of a block together where its first one is. A missing block = loose; an empty block is left out. */
export function group<T extends { blockId?: string }>(items: T[], blocks: Block[] = []): { block?: Block; items: T[] }[] {
  const made = new Map(blocks.map((block) => [block.id, { block, items: [] as T[] }]))
  const out: { block?: Block; items: T[] }[] = []
  for (const it of items) {
    const g = made.get(it.blockId ?? '')
    if (!g) out.push({ items: [it] })
    else if (g.items.push(it) === 1) out.push(g)
  }
  return out
}
/** Sets cut or filled with blank ones to match the rounds. */
export const resize = <T,>(sets: T[], n: number, blank: () => T): T[] => Array.from({ length: n }, (_, i) => sets[i] ?? blank())
/** Rounds of a block: the highest set count if they differ. */
export const roundsOf = (items: { sets: unknown[] }[]) => Math.max(1, ...items.map((it) => it.sets.length))
/** `{ blocks }` with the ones in use, in order; `{}` when there are none. */
const usedBlocks = (items: { blockId?: string }[], blocks?: Block[]): { blocks?: Block[] } => {
  const used = group(items, blocks).flatMap((g) => g.block ?? [])
  return used.length ? { blocks: used } : {}
}
const inBlock = (it: { blockId?: string }) => (it.blockId ? { blockId: it.blockId } : {})
/** Routine items as the app uses them: grouped, every exercise of a block with all its rounds (one in a time block, whatever is stored), no link to a missing block. */
export const routineItems = (r: Routine): RoutineItem[] =>
  group(r.items, r.blocks).flatMap(({ block, items }) =>
    items.map(({ blockId, ...it }) => (block ? { ...it, blockId, sets: resize(it.sets, block.minutes ? 1 : roundsOf(items), () => ({})) } : it)))

const unnamed = (b: { name: string }) => ['', 'Block'].includes(b.name.trim())
/** Name to tell a block apart in menus and messages: "Superset", "Superset (block 2)" if repeated, "Block 2" without a name. */
export function blockLabel(blocks: { name: string }[], i: number): string {
  if (unnamed(blocks[i])) return `Block ${i + 1}`
  const name = blocks[i].name.trim()
  return blocks.some((b, j) => j !== i && b.name.trim() === name) ? `${name} (block ${i + 1})` : name
}

/** Workout in progress, prefilled from the routine and the last sets (see prefill). */
export function buildActive(
  routine: Routine | undefined,
  names: Map<string, string>,
  last: Map<string, WSet[]>,
  now: number,
  id: string,
): Active {
  if (!routine) return { id, startedAt: now, title: 'Workout', exercises: [] }
  // items whose exercise was deleted are skipped
  const exercises = routineItems(routine).filter((it) => names.has(it.exerciseId)).map((it) => ({
    exerciseId: it.exerciseId,
    name: names.get(it.exerciseId)!,
    sets: prefill(it.sets, last.get(it.exerciseId)).map((s) => ({ reps: str(s.reps), kg: str(s.kg), done: false })),
    ...inBlock(it),
  }))
  return { id, startedAt: now, title: routine.name, routineId: routine.id, exercises, ...usedBlocks(routine.items, routine.blocks), base: shape(exercises) }
}

// the block goes in only for exercises that have one, so the `base` of older workouts still matches
const shape = (l: { exerciseId: string; sets: unknown[]; blockId?: string }[]) =>
  l.map((e): [string, number, string?] => (e.blockId ? [e.exerciseId, e.sets.length, e.blockId] : [e.exerciseId, e.sets.length]))
const nSets = (n: number) => `${n} ${n === 1 ? 'set' : 'sets'}`

/**
 * Exercises, set counts and block rounds changed since a routine workout started, one line each. Empty = nothing to offer:
 * no change, no `base`, or the exercises, sets, grouping or a block's goal (rounds or time) of the routine changed meanwhile. Rounds of a time block are not a change. A repeated exercise is matched by order of appearance.
 */
export function routineChanges(a: Active, routine: Routine | undefined, names: Map<string, string>): string[] {
  if (!a.base || !routine) return []
  if (JSON.stringify(shape(routineItems(routine).filter((it) => names.has(it.exerciseId)))) !== JSON.stringify(a.base)) return []
  if (a.blocks?.some((b) => routine.blocks?.some((r) => r.id === b.id && !r.minutes !== !b.minutes))) return []
  const left = [...a.base]
  const added: string[] = [], counts: string[] = []
  for (const e of a.exercises) {
    if (!names.has(e.exerciseId)) continue // deleted from the library during the workout
    const i = left.findIndex(([id, , block]) => id === e.exerciseId && block === e.blockId)
    if (i < 0) { added.push(`Added: ${e.name} (${nSets(e.sets.length)})`); continue }
    const [[, from]] = left.splice(i, 1)
    if (!e.blockId && from !== e.sets.length) counts.push(`${e.name}: ${from} to ${nSets(e.sets.length)}`)
  }
  const rounds: string[] = [], gone: string[] = []
  a.blocks?.forEach((b, i, all) => {
    const from = a.base!.find(([, , block]) => block === b.id)?.[1]
    const to = a.exercises.find((e) => e.blockId === b.id)?.sets.length
    if (to === undefined) gone.push(`Removed block: ${blockLabel(all, i)}`)
    else if (!b.minutes && from !== to) rounds.push(`${blockLabel(all, i)}: ${from} to ${to} ${to === 1 ? 'round' : 'rounds'}`)
  })
  const lines = [...added, ...left.map(([id]) => `Removed: ${names.get(id)}`), ...counts, ...rounds]
  // a block whose exercises were already deleted from the library is told, but is not a reason to offer the update
  return lines.length ? [...lines, ...gone] : []
}

/** The routine with every exercise (still in the library) and set of the workout, ticked or not (time blocks: only round 1). Blocks keep the routine's own texts, rests and time. */
export function updateRoutine({ blocks, ...r }: Routine, a: Active, names: Map<string, string>): Routine {
  const items = a.exercises.filter((e) => names.has(e.exerciseId)).map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.map((s) => ({ reps: toNum(s.reps), kg: toNum(s.kg) })), ...inBlock(e) }))
  const next: Routine = { ...r, items, ...usedBlocks(items, blocks) }
  return { ...next, items: routineItems(next) }
}

/** Exercises with unticked sets that have kg or reps: what Finish would drop. Blank sets don't count. */
export function unticked(a: Active) {
  const kept = new Set(a.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => e.exerciseId))
  return a.exercises.flatMap((e) => {
    const n = e.sets.filter((s) => !s.done && (s.kg || s.reps)).length
    if (!n) return []
    const text = kept.has(e.exerciseId)
      ? `${n} of ${nSets(e.sets.length)} not saved`
      : `${n > 1 && n === e.sets.length ? 'All ' : ''}${nSets(n)} not saved. The exercise will not be in this workout.`
    return [{ exerciseId: e.exerciseId, name: e.name, n, text }]
  })
}

/** Keeps only done sets; exercises without any done set are dropped. */
export function finishWorkout(a: Active, now: number): Workout {
  const exercises = a.exercises
    .map((e) => ({
      exerciseId: e.exerciseId,
      name: e.name,
      sets: e.sets.filter((s) => s.done).map((s) => ({ reps: toNum(s.reps) ?? 0, kg: toNum(s.kg) ?? 0 })),
      ...inBlock(e),
    }))
    .filter((e) => e.sets.length)
  const w: Workout = { id: a.id, startedAt: a.startedAt, endedAt: now, title: a.title, exercises, ...usedBlocks(exercises, a.blocks) }
  if (a.routineId) w.routineId = a.routineId
  return w
}

export type Backup = {
  app: 'solo-hevy'
  schemaVersion: number
  exportedAt: string
  exercises: Exercise[]
  routines: Routine[]
  workouts: Workout[]
  photos: Photo[]
}

const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
const isOpt = (x: unknown) => x === undefined || (isNum(x) && (x as number) >= 0)

const isRest = (x: unknown) => isOpt(x) && (x === undefined || (Number.isInteger(x) && (x as number) <= MAX_REST))
const isMinutes = (x: unknown) => x === undefined || (Number.isInteger(x) && (x as number) >= 1 && (x as number) <= MAX_MINUTES)
function validBlocks(blocks: unknown, items: Record<string, any>[]): boolean {
  if (!items.every((it) => it.blockId === undefined || typeof it.blockId === 'string')) return false
  if (blocks === undefined) return true
  if (!Array.isArray(blocks)) return false
  if (!blocks.every((b) => isObj(b) && typeof b.id === 'string' && b.id && typeof b.name === 'string' && (b.description === undefined || typeof b.description === 'string') && isRest(b.rest) && isRest(b.roundRest) && isMinutes(b.minutes))) return false
  const ids = new Set(blocks.map((b) => b.id))
  return ids.size === blocks.length && items.every((it) => !ids.has(it.blockId) || it.sets.length <= MAX_ROUNDS)
}

/** Throws Error with a readable message if the text is not a valid backup. */
export function validateBackup(text: string): Backup {
  let d: unknown
  try {
    d = JSON.parse(text)
  } catch {
    throw new Error('Not a JSON file')
  }
  if (!isObj(d) || d.app !== 'solo-hevy') throw new Error('Not a Solo Hevy backup')
  if (d.schemaVersion !== 1 && d.schemaVersion !== SCHEMA_VERSION) throw new Error(`Unsupported backup version: ${d.schemaVersion}`)
  if (!Array.isArray(d.exercises) || !Array.isArray(d.routines) || !Array.isArray(d.workouts))
    throw new Error('Backup is missing data')
  const bad = (what: string) => new Error(`Invalid ${what} in backup`)
  for (const e of d.exercises)
    if (!isObj(e) || typeof e.id !== 'string' || typeof e.name !== 'string' || typeof e.muscle !== 'string') throw bad('exercise')
  for (const r of d.routines) {
    if (!isObj(r) || typeof r.id !== 'string' || typeof r.name !== 'string' || !isNum(r.order) || !Array.isArray(r.items)) throw bad('routine')
    for (const it of r.items) if (!isObj(it) || typeof it.exerciseId !== 'string' || !Array.isArray(it.sets)) throw bad('routine')
    for (const it of r.items) for (const s of it.sets) if (!isObj(s) || !isOpt(s.reps) || !isOpt(s.kg)) throw bad('routine')
    if (!validBlocks(r.blocks, r.items)) throw bad('exercise block')
  }
  for (const w of d.workouts) {
    if (!isObj(w) || typeof w.id !== 'string' || !isNum(w.startedAt) || !isNum(w.endedAt) || typeof w.title !== 'string' || !Array.isArray(w.exercises))
      throw bad('workout')
    for (const e of w.exercises) {
      if (!isObj(e) || typeof e.exerciseId !== 'string' || typeof e.name !== 'string' || !Array.isArray(e.sets)) throw bad('workout')
      for (const s of e.sets) if (!isObj(s) || !isNum(s.reps) || !isNum(s.kg) || s.reps < 0 || s.kg < 0) throw bad('workout')
    }
    if (!validBlocks(w.blocks, w.exercises)) throw bad('exercise block')
  }
  if (d.schemaVersion === 1) d.photos = []
  if (!Array.isArray(d.photos)) throw new Error('Backup is missing data')
  for (const p of d.photos)
    if (!isObj(p) || typeof p.exerciseId !== 'string' || typeof p.dataUrl !== 'string' || !p.dataUrl.startsWith('data:image/') || p.dataUrl.length > 400_000)
      throw bad('photo')
  return d as Backup
}

export const pad = (n: number) => String(n).padStart(2, '0')
export const dateStr = (t: number | Date) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** True when a backup reminder is due: finished workouts exist and no export in 7 days. */
export function backupDue(hasWorkouts: boolean, lastBackupAt: number | undefined, now: number): boolean {
  return hasWorkouts && (lastBackupAt === undefined || now - lastBackupAt > 7 * 864e5)
}

type AnySet = { reps: number | string; kg: number | string; done?: boolean }
const num = (v: number | string) => (typeof v === 'number' ? v : toNum(v)) ?? 0
const doneSets = (w: { exercises: { sets: AnySet[] }[] }) =>
  w.exercises.flatMap((e) => e.sets).filter((s) => s.done !== false) // finished sets have no `done`: all count

/** Sum of kg x reps of done sets (finished or active workout); invalid strings count as 0. */
export const volume = (w: { exercises: { sets: AnySet[] }[] }) => doneSets(w).reduce((a, s) => a + num(s.kg) * num(s.reps), 0)
/** Number of done sets. */
export const setCount = (w: { exercises: { sets: AnySet[] }[] }) => doneSets(w).length

/** Live duration: `6s`, `59s`, `12m`, `1h 05m`. */
export function fmtLive(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${pad(m % 60)}m`
}

/** Finished-workout duration: `45min`, `1h 10min`. */
export function fmtDuration(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000))
  return m < 60 ? `${m}min` : `${Math.floor(m / 60)}h ${pad(m % 60)}min`
}

/** `4.311 kg` in es-ES (grouping forced: es drops it for 4 digits). */
export const fmtKg = (kg: number, locale?: string) =>
  `${new Intl.NumberFormat(locale, { useGrouping: 'always', maximumFractionDigits: 1 }).format(kg)} kg`

/** Calendar days from t to now (local time). */
function daysAgo(t: number, now: number): number {
  const day = (x: number) => { const d = new Date(x); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) }
  return Math.round((day(now) - day(t)) / 864e5)
}

/** "Today", "Yesterday", "Sun, 20 Dec", or with the year when it is not the current one. */
export function fmtDay(t: number, now: number): string {
  const days = daysAgo(t, now)
  if (days === 0 || days === 1) return days ? 'Yesterday' : 'Today'
  const year = new Date(t).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric'
  return new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year })
}

/** Relative ("today", "yesterday", "5 days ago") under 7 calendar days, else a locale date. */
export function fmtRelDate(t: number, now: number, locale?: string): string {
  const days = daysAgo(t, now)
  if (days >= 0 && days < 7) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day')
  return new Date(t).toLocaleDateString(locale)
}

/** Distinct exercise ids, most recently used first (workouts newest first). */
export function recentExercises(newestFirst: Workout[], limit = 10): string[] {
  const ids = new Set<string>()
  for (const w of newestFirst) for (const e of w.exercises) ids.add(e.exerciseId)
  return [...ids].slice(0, limit)
}

/** Workouts that have the exercise, with all its sets in each (order kept). */
export const exerciseHistory = (workouts: Workout[], exerciseId: string) =>
  workouts
    .map((w) => ({ id: w.id, startedAt: w.startedAt, title: w.title, sets: w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets) }))
    .filter((w) => w.sets.length)

/** Totals since Monday 00:00 local, plus the all-time workout count. */
export function weekSummary(workouts: Workout[], now: number) {
  const d = new Date(now)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime()
  const week = workouts.filter((w) => w.startedAt >= start && w.startedAt <= now)
  return {
    workouts: week.length,
    ms: week.reduce((a, w) => a + (w.endedAt - w.startedAt), 0),
    volume: week.reduce((a, w) => a + volume(w), 0),
    total: workouts.length,
  }
}

/** Loose email check for enabling "Send code" (the server is the real validator). */
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())

/** Keeps digits only, max 6 (the code field accepts pasted "123 456"). */
export const cleanCode = (s: string) => s.replace(/\D/g, '').slice(0, 6)

/** Generic sign-in error: never says whether an email exists. */
export function authError(e: { name?: string; status?: number } | null | undefined, online: boolean): string {
  if (!online || e?.name === 'AuthRetryableFetchError' || e?.status === 0 || e instanceof TypeError)
    return 'No connection. You can keep using the app without signing in.'
  return 'That did not work. Check the email and code, or try again in a minute.'
}

/** Readable text for any thrown or returned error (Supabase errors are not always Error objects; never "{}"). */
export function errText(e: any): string {
  if (typeof e === 'string') return e || 'Unknown error'
  const m = [e?.message, e?.error_description, e?.msg, e?.error].find((x) => typeof x === 'string' && x && x !== '{}')
  const code = e?.statusCode ?? e?.code ?? e?.status
  if (m) return code && !m.includes(String(code)) ? `${m} (${code})` : m
  return code ? `Error ${code}` : 'Unknown error'
}

/** Storage "object not found": answered as 400 with statusCode "404", or as a plain 404. */
export const isNotFound = (e: any) => e?.status === 404 || String(e?.statusCode) === '404' || /not.?found/i.test(e?.message ?? '')

/** Home notice (T19): sync keeps failing and the last success is over 24 h old, or the first sync never completed. Offline never counts. */
export function syncOverdue(status: string, lastOk: number | undefined, now: number): boolean {
  return status === 'error' && (lastOk === undefined || now - lastOk > 864e5)
}
