import test from 'node:test'
import assert from 'node:assert/strict'
import { exerciseHistory, fmtDay, routineChanges, unticked, updateRoutine, merge, photoPull, fitSize, buildActive, cleanNum, collectLast, finishWorkout, toNum, validateBackup, backupDue, volume, setCount, fmtLive, fmtDuration, fmtKg, fmtRelDate, recentExercises, weekSummary, errText, isNotFound, syncOverdue } from './logic.ts'
import type { Active, Workout, Routine } from './logic.ts'

const w = (id: string, t: number, exId: string, reps: number, kg: number): Workout => ({
  id, startedAt: t, endedAt: t + 1, title: 't', exercises: [{ exerciseId: exId, name: exId, sets: [{ reps, kg }] }],
})

test('numbers: comma, negatives, junk', () => {
  assert.equal(cleanNum('52,5', true), '52.5')
  assert.equal(cleanNum('-5', true), '5')
  assert.equal(cleanNum('1.2.3', true), '1.23')
  assert.equal(cleanNum('1.5', false), '15')
  assert.equal(toNum(''), undefined)
  assert.equal(toNum('7,5'), 7.5)
})

test('prefill: the routine decides the sets, last time gives kg and reps', async () => {
  const routine: Routine = {
    id: 'r', name: 'Push', order: 0,
    items: [{ exerciseId: 'gone', sets: [{}] }, { exerciseId: 'a', sets: [{ reps: 5, kg: 20 }, { reps: 5 }] }, { exerciseId: 'b', sets: [{ reps: 8 }] }],
  }
  const last = await collectLast([w('2', 20, 'a', 10, 60), w('1', 10, 'a', 1, 1)], ['a', 'b'])
  const act = buildActive(routine, new Map([['a', 'A'], ['b', 'B']]), last, 0, 'id')
  assert.equal(act.exercises.length, 2) // deleted exercise skipped
  const set = (reps: string, kg: string) => ({ reps, kg, done: false })
  assert.deepEqual(act.exercises[0].sets, [set('10', '60'), set('10', '60')]) // extra set repeats the final one
  assert.deepEqual(act.exercises[1].sets, [set('8', '')]) // no history: routine values
  assert.deepEqual(act.base, [['a', 2], ['b', 1]])
  assert.equal('base' in buildActive(undefined, new Map(), last, 0, 'id'), false)

  const start = (n: number) => {
    const r = { ...routine, items: [{ exerciseId: 'a', sets: Array(n).fill({ reps: 1, kg: 1 }) }] }
    return buildActive(r, new Map([['a', 'A']]), new Map([['a', [{ reps: 8, kg: 40 }, { reps: 7, kg: 42.5 }]]]), 0, 'id').exercises[0].sets
  }
  assert.deepEqual(start(2), [set('8', '40'), set('7', '42.5')])
  assert.deepEqual(start(3), [set('8', '40'), set('7', '42.5'), set('7', '42.5')])
  assert.deepEqual(start(1), [set('8', '40')])
  assert.deepEqual(start(0), [])
})

const names = new Map([['a', 'A'], ['b', 'B'], ['c', 'C']])
const rout = (...l: [string, number][]): Routine => ({ id: 'r', name: 'Push', order: 3, items: l.map(([exerciseId, n]) => ({ exerciseId, sets: Array(n).fill({ reps: 5 }) })) })
const begin = (r: Routine) => buildActive(r, names, new Map(), 0, 'id')
/** The workout now has these exercises and set counts. */
const now = (a: Active, ...l: [string, number][]): Active => ({ ...a, exercises: l.map(([id, n]) => ({ exerciseId: id, name: names.get(id)!, sets: Array(n).fill({ reps: '5', kg: '', done: false }) })) })

test('routine changes: sets and exercises added, removed or undone', () => {
  const r = rout(['a', 3], ['b', 2])
  const ch = (...l: [string, number][]) => routineChanges(now(begin(r), ...l), r, names)
  assert.deepEqual(ch(['a', 3], ['b', 2]), [])
  assert.deepEqual(ch(['a', 4], ['b', 1]), ['A: 3 to 4 sets', 'B: 2 to 1 set'])
  assert.deepEqual(ch(['a', 0], ['b', 2]), ['A: 3 to 0 sets'])
  assert.deepEqual(ch(['a', 4], ['c', 1]), ['Added: C (1 set)', 'Removed: B', 'A: 3 to 4 sets'])
  assert.deepEqual(ch(['b', 2], ['a', 3]), []) // removed and added again: order only
  const rep = rout(['a', 3], ['b', 2], ['a', 1])
  assert.deepEqual(routineChanges(begin(rep), rep, names), [])
  assert.deepEqual(routineChanges(now(begin(rep), ['a', 3], ['b', 2], ['a', 2]), rep, names), ['A: 1 to 2 sets'])
  assert.deepEqual(routineChanges(now(begin(rep), ['a', 3], ['b', 2]), rep, names), ['Removed: A'])
})

test('routine changes: no offer when the routine changed, is gone, or there is no base', () => {
  const r = rout(['a', 3], ['b', 2])
  const a = now(begin(r), ['a', 4], ['b', 2])
  assert.deepEqual(routineChanges(a, undefined, names), [])
  assert.deepEqual(routineChanges(a, rout(['a', 3], ['b', 3]), names), [])
  assert.deepEqual(routineChanges(a, rout(['a', 3]), names), [])
  assert.deepEqual(routineChanges({ ...a, base: undefined }, r, names), [])
  // an exercise already gone from the library is ignored; the update drops it
  const old = rout(['gone', 2], ['a', 3])
  const b = now(begin(old), ['a', 4])
  assert.deepEqual(routineChanges(b, old, names), ['A: 3 to 4 sets'])
  assert.deepEqual(updateRoutine(old, b, names).items.map((i) => i.exerciseId), ['a'])
})

test('exercise added and then deleted from the library: not offered, not written, still saved', () => {
  const r = rout(['a', 1])
  const x = { exerciseId: 'x', name: 'X', sets: [{ reps: '5', kg: '10', done: true }] }
  const only = { ...begin(r), exercises: [...begin(r).exercises, x] }
  assert.deepEqual(routineChanges(only, r, names), [])
  const more = { ...now(begin(r), ['a', 2]) }
  more.exercises.push(x)
  assert.deepEqual(routineChanges(more, r, names), ['A: 1 to 2 sets'])
  assert.deepEqual(updateRoutine(r, more, names).items.map((i) => i.exerciseId), ['a'])
  assert.deepEqual(finishWorkout(more, 1).exercises, [{ exerciseId: 'x', name: 'X', sets: [{ reps: 5, kg: 10 }] }])
})

test('update routine: every set, ticked or not; id, name and order kept', () => {
  const r = rout(['a', 1])
  const a = { ...begin(r), exercises: [{ exerciseId: 'c', name: 'C', sets: [{ reps: '5', kg: '10,5', done: true }, { reps: '', kg: '', done: false }] }] }
  assert.deepEqual(updateRoutine(r, a, names), { id: 'r', name: 'Push', order: 3, items: [{ exerciseId: 'c', sets: [{ reps: 5, kg: 10.5 }, { reps: undefined, kg: undefined }] }] })
})

test('unticked sets: only those with data, with the text per exercise', () => {
  const s = (kg: string, reps: string, done = false) => ({ kg, reps, done })
  const text = (...sets: ReturnType<typeof s>[]) => unticked({ id: '', startedAt: 0, title: '', exercises: [{ exerciseId: 'a', name: 'A', sets }] }).map((e) => `${e.n}: ${e.text}`)
  const gone = ' The exercise will not be in this workout.'
  assert.deepEqual(text(s('1', '1', true), s('', '')), [])
  assert.deepEqual(text(s('', ''), s('', '')), [])
  assert.deepEqual(text(s('1', '1', true), s('1', ''), s('', '1'), s('', '')), ['2: 2 of 4 sets not saved'])
  assert.deepEqual(text(s('1', '1'), s('1', '1')), ['2: All 2 sets not saved.' + gone])
  assert.deepEqual(text(s('1', '1'), s('1', '1'), s('', '')), ['2: 2 sets not saved.' + gone])
  assert.deepEqual(text(s('1', '1')), ['1: 1 set not saved.' + gone])
})

test('exercise history: one entry per workout, order kept, repeated exercise merged', () => {
  const twice: Workout = { ...w('2', 20, 'a', 8, 40), exercises: [...w('', 0, 'a', 8, 40).exercises, ...w('', 0, 'b', 1, 1).exercises, ...w('', 0, 'a', 7, 40).exercises] }
  assert.deepEqual(exerciseHistory([w('3', 30, 'a', 9, 40), twice, w('1', 10, 'b', 1, 1), w('0', 5, 'a', 5, 5)], 'a'), [
    { id: '3', startedAt: 30, title: 't', sets: [{ reps: 9, kg: 40 }] },
    { id: '2', startedAt: 20, title: 't', sets: [{ reps: 8, kg: 40 }, { reps: 7, kg: 40 }] },
    { id: '0', startedAt: 5, title: 't', sets: [{ reps: 5, kg: 5 }] },
  ])
  assert.deepEqual(exerciseHistory([], 'a'), [])
})

test('history date: today, yesterday, this year, another year', () => {
  const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()
  const t = at(2026, 12, 22, 0)
  assert.equal(fmtDay(at(2026, 12, 22, 23), t), 'Today')
  assert.equal(fmtDay(at(2026, 12, 21, 23), t), 'Yesterday')
  assert.match(fmtDay(at(2026, 12, 20), t), /^Sun,? 20 Dec$/)
  assert.match(fmtDay(at(2025, 12, 20), t), /^Sat,? 20 Dec 2025$/)
})

test('finish keeps only done sets and drops empty exercises', () => {
  const act: Active = {
    id: 'id', startedAt: 1000, title: 'x', base: [['a', 2], ['b', 1]],
    exercises: [
      { exerciseId: 'a', name: 'A', sets: [{ reps: '5', kg: '10,5', done: true }, { reps: '5', kg: '10', done: false }] },
      { exerciseId: 'b', name: 'B', sets: [{ reps: '5', kg: '10', done: false }] },
    ],
  }
  const f = finishWorkout(act, 5000)
  assert.equal('base' in f, false)
  assert.equal(f.exercises.length, 1)
  assert.deepEqual(f.exercises[0].sets, [{ reps: 5, kg: 10.5 }])
  assert.equal(f.endedAt - f.startedAt, 4000)
})

test('backup validation', () => {
  const ok = { app: 'solo-hevy', schemaVersion: 1, exportedAt: '', exercises: [], routines: [], workouts: [w('1', 1, 'a', 1, 1)] }
  assert.ok(validateBackup(JSON.stringify(ok)))
  assert.throws(() => validateBackup('nope'))
  assert.throws(() => validateBackup(JSON.stringify({ ...ok, app: 'x' })))
  assert.throws(() => validateBackup(JSON.stringify({ ...ok, schemaVersion: 3 })))
  assert.throws(() => validateBackup(JSON.stringify({ ...ok, workouts: [{ id: 1 }] })))
  assert.throws(() => validateBackup(JSON.stringify({ ...ok, routines: undefined })))
  const bad = (p: object) => JSON.stringify({ ...ok, ...p })
  const rt = (sets: unknown[]) => [{ id: 'r', name: 'r', order: 0, items: [{ exerciseId: 'a', sets }] }]
  assert.ok(validateBackup(bad({ routines: rt([{}, { reps: 5 }]) })))
  assert.throws(() => validateBackup(bad({ routines: rt([null]) })))
  assert.throws(() => validateBackup(bad({ routines: rt([{ reps: 'x' }]) })))
  assert.throws(() => validateBackup(bad({ routines: rt([{ kg: -1 }]) })))
  const wk = (s: unknown) => [{ ...w('1', 1, 'a', 1, 1), exercises: [{ exerciseId: 'a', name: 'a', sets: [s] }] }]
  assert.throws(() => validateBackup(bad({ workouts: wk({ reps: -1, kg: 1 }) })))
  assert.throws(() => validateBackup(bad({ workouts: wk({ reps: '5', kg: 1 }) })))
  assert.throws(() => validateBackup(bad({ workouts: wk(null) })))
})

test('backup reminder', () => {
  assert.equal(backupDue(false, undefined, 0), false)
  assert.equal(backupDue(true, undefined, 0), true)
  assert.equal(backupDue(true, 0, 6 * 864e5), false)
  assert.equal(backupDue(true, 0, 8 * 864e5), true)
})

test('backup v1 has no photos, v2 validates photos', () => {
  const v1 = { app: 'solo-hevy', schemaVersion: 1, exportedAt: '', exercises: [], routines: [], workouts: [] }
  assert.deepEqual(validateBackup(JSON.stringify(v1)).photos, [])
  const v2 = (photos: unknown) => JSON.stringify({ ...v1, schemaVersion: 2, photos })
  const good = { exerciseId: 'a', dataUrl: 'data:image/jpeg;base64,AAAA' }
  assert.equal(validateBackup(v2([good])).photos.length, 1)
  assert.equal(validateBackup(v2([])).photos.length, 0)
  assert.throws(() => validateBackup(v2(undefined)))
  assert.throws(() => validateBackup(v2([{ ...good, exerciseId: 1 }])))
  assert.throws(() => validateBackup(v2([{ ...good, dataUrl: 'http://x/y.jpg' }])))
  assert.throws(() => validateBackup(v2([{ ...good, dataUrl: 5 }])))
  assert.throws(() => validateBackup(v2([{ ...good, dataUrl: 'data:image/jpeg;base64,' + 'A'.repeat(400_000) }])))
  assert.throws(() => validateBackup(v2([null])))
})

test('fitSize: long side <= 800, keeps ratio, no upscale', () => {
  assert.deepEqual(fitSize(4000, 3000), { w: 800, h: 600 })
  assert.deepEqual(fitSize(3000, 4000), { w: 600, h: 800 })
  assert.deepEqual(fitSize(400, 300), { w: 400, h: 300 })
  assert.deepEqual(fitSize(10000, 1), { w: 800, h: 1 })
})

test('volume and set count: done sets only, junk = 0', () => {
  const act = { exercises: [{ sets: [
    { reps: '10', kg: '50,5', done: true }, { reps: '5', kg: '100', done: false }, { reps: '', kg: 'x', done: true },
  ] }] }
  assert.equal(volume(act), 505)
  assert.equal(setCount(act), 2)
  assert.equal(volume(w('1', 0, 'a', 8, 60)), 480)
  assert.equal(setCount(w('1', 0, 'a', 8, 60)), 1)
  assert.equal(volume({ exercises: [] }), 0)
  assert.equal(setCount({ exercises: [] }), 0)
})

test('formats: duration, kg', () => {
  assert.deepEqual([6e3, 59e3, 12 * 6e4, 65 * 6e4, 0].map(fmtLive), ['6s', '59s', '12m', '1h 05m', '0s'])
  assert.deepEqual([45 * 6e4, 70 * 6e4, 0].map(fmtDuration), ['45min', '1h 10min', '0min'])
  assert.equal(fmtKg(4311, 'es-ES'), '4.311 kg')
  assert.equal(fmtKg(0, 'es-ES'), '0 kg')
})

test('relative date under 7 days, else locale date', () => {
  const now = new Date(2026, 5, 15, 10).getTime() // Mon 15 Jun 2026
  const at = (day: number, h = 23) => new Date(2026, 5, day, h).getTime()
  assert.equal(fmtRelDate(at(15, 1), now, 'en'), 'today')
  assert.equal(fmtRelDate(at(14), now, 'en'), 'yesterday')
  assert.equal(fmtRelDate(at(10), now, 'en'), '5 days ago')
  assert.equal(fmtRelDate(at(8), now, 'en'), new Date(at(8)).toLocaleDateString('en'))
})

test('recent exercises: distinct, newest first, limited', () => {
  const ws = [w('3', 3, 'a', 1, 1), w('2', 2, 'b', 1, 1), w('1', 1, 'a', 1, 1)]
  assert.deepEqual(recentExercises(ws), ['a', 'b'])
  assert.deepEqual(recentExercises(ws, 1), ['a'])
  assert.deepEqual(recentExercises([]), [])
})

test('week summary: starts Monday local', () => {
  const now = new Date(2026, 5, 17, 12).getTime() // Wed
  const mk = (id: string, d: number, h: number, mins: number): Workout => {
    const t = new Date(2026, 5, d, h).getTime()
    return { ...w(id, t, 'a', 10, 10), endedAt: t + mins * 6e4 }
  }
  const s = weekSummary([mk('1', 17, 9, 30), mk('2', 15, 0, 60), mk('3', 14, 23, 99)], now) // Sun is last week
  assert.deepEqual(s, { workouts: 2, ms: 90 * 6e4, volume: 200, total: 3 })
  assert.deepEqual(weekSummary([], now), { workouts: 0, ms: 0, volume: 0, total: 0 })
})

test('edge: boundaries', () => {
  assert.deepEqual([59999, 60e3, 3599e3, 3600e3, -5].map(fmtLive), ['59s', '1m', '59m', '1h 00m', '0s'])
  assert.deepEqual([29e3, 30e3, 59 * 6e4, 3599e3, 60 * 6e4].map(fmtDuration), ['0min', '1min', '59min', '1h 00min', '1h 00min'])
  assert.equal(fmtKg(1234567.89, 'es-ES'), '1.234.567,9 kg')
  const now = new Date(2026, 5, 15, 10).getTime()
  const at = (day: number, h = 12) => new Date(2026, 5, day, h).getTime()
  assert.equal(fmtRelDate(at(9, 0), now, 'en'), '6 days ago')
  assert.equal(fmtRelDate(at(8, 23), now, 'en'), new Date(at(8, 23)).toLocaleDateString('en'))
  assert.equal(fmtRelDate(at(16), now, 'en'), new Date(at(16)).toLocaleDateString('en')) // future
  const a = { exercises: [{ sets: [{ reps: '-5', kg: '10', done: true }, { reps: '1e3', kg: 'abc', done: true }] }] }
  assert.equal(volume(a), 50) // toNum strips sign: '-5' -> 5, same as finishWorkout
  const mon = new Date(2026, 5, 15, 0, 0).getTime(), sun = new Date(2026, 5, 14, 23, 59).getTime()
  const mk = (id: string, t: number): Workout => ({ ...w(id, t, 'a', 1, 1), endedAt: t + 6e4 })
  assert.equal(weekSummary([mk('1', mon), mk('2', sun)], mon + 1).workouts, 1) // Monday now
  assert.equal(weekSummary([mk('1', sun)], new Date(2026, 5, 21, 23, 59).getTime()).workouts, 0) // Sunday now, week of 15th
  assert.equal(weekSummary([mk('1', mon)], new Date(2026, 5, 21, 23, 59).getTime()).workouts, 1)
})

test('sync stamping: stamp, tombstone, live, stripSync', async () => {
  const { stamp, tombstone, live, stripSync } = await import('./logic.ts')
  const row = { id: 'a', name: 'x' }
  assert.deepEqual(stamp(row, 5), { id: 'a', name: 'x', updatedAt: 5, deleted: false, dirty: true })
  const t = tombstone(stamp(row, 5), 9)
  assert.deepEqual(t, { id: 'a', name: 'x', updatedAt: 9, deleted: true, dirty: true })
  assert.deepEqual(live([stamp(row, 1), t, { id: 'old' } as typeof t]).map((r) => r.id), ['a', 'old']) // rows without the field are live
  assert.deepEqual(stripSync(t), row)
})

test('sign-in helpers', async () => {
  const { validEmail, cleanCode, authError } = await import('./logic.ts')
  assert.ok(validEmail(' a@b.com '))
  assert.ok(!validEmail('a@b') && !validEmail('a b@c.d') && !validEmail(''))
  assert.equal(cleanCode('12a 34-5678'), '123456')
  assert.match(authError({ status: 400 }, true), /did not work/)
  assert.match(authError({ name: 'AuthRetryableFetchError', status: 0 }, true), /No connection/)
  assert.match(authError({ status: 400 }, false), /No connection/)
  assert.doesNotMatch(authError({ status: 422 }, true), /exist|registered|account/i)
})

test('sync merge: higher wins, tie = cloud, tombstones follow updatedAt, missing side is copied', () => {
  const a = (updatedAt: number, deleted = false, v = 'x') => ({ updatedAt, deleted, v })
  assert.equal(merge(a(2, false, 'L'), a(1, false, 'C')).from, 'local')
  assert.equal(merge(a(1, false, 'L'), a(2, false, 'C')).row?.v, 'C')
  assert.deepEqual(merge(a(5, false, 'L'), a(5, false, 'C')), { row: a(5, false, 'C'), from: 'cloud' })
  assert.equal(merge(a(3, true), a(2)).row?.deleted, true) // newer tombstone beats an edit
  assert.equal(merge(a(2, true), a(3)).row?.deleted, false) // newer edit beats a tombstone
  assert.equal(merge(undefined, a(1)).from, 'cloud')
  assert.equal(merge(a(1), undefined).from, 'local')
  assert.equal(merge<{ updatedAt?: number }>({}, { updatedAt: 0 }).from, 'cloud') // missing updatedAt counts as 0
})

test('photo pull: sync rule decides, the same version is not downloaded again', () => {
  const c = (updatedAt: number, deleted = false) => ({ updatedAt, deleted })
  assert.equal(photoPull(undefined, c(1)), 'download')
  assert.equal(photoPull(undefined, c(1, true)), 'delete')
  assert.equal(photoPull({ updatedAt: 5, deleted: false, dirty: true }, c(3)), 'keep') // newer local photo waits to upload
  assert.equal(photoPull({ updatedAt: 5, deleted: true, dirty: true }, c(3)), 'keep') // newer local removal wins
  assert.equal(photoPull({ updatedAt: 3, deleted: false }, c(5)), 'download') // newer photo from the other device
  assert.equal(photoPull({ updatedAt: 3, deleted: false }, c(5, true)), 'delete') // removed on the other device
  assert.equal(photoPull({ updatedAt: 5, deleted: false, dirty: false }, c(5)), 'same') // my own upload coming back
  assert.equal(photoPull({ updatedAt: 0, deleted: false, dirty: true }, c(0)), 'download') // tie: the cloud copy wins
})

test('sync errors: readable text, never "{}"', () => {
  assert.equal(errText({ message: 'Object not found', statusCode: '404', status: 400 }), 'Object not found (404)')
  assert.equal(errText({ message: '{}' }), 'Unknown error')
  assert.equal(errText({ status: 500 }), 'Error 500')
  assert.equal(errText(new Error('offline')), 'offline')
  assert.equal(errText({ code: '42501', message: 'permission denied for table photos' }), 'permission denied for table photos (42501)')
  assert.ok(isNotFound({ status: 400, statusCode: '404', message: 'Object not found' }))
  assert.ok(isNotFound({ status: 404 }))
  assert.ok(!isNotFound({ status: 413, statusCode: '413', message: 'Payload too large' }))
})

test('sync overdue: only errors, after 24 h or before the first success', () => {
  const now = 10 * 864e5
  assert.equal(syncOverdue('error', undefined, now), true) // first sync never completed
  assert.equal(syncOverdue('error', now - 864e5 - 1, now), true)
  assert.equal(syncOverdue('error', now - 3600e3, now), false)
  assert.equal(syncOverdue('offline', undefined, now), false) // offline never triggers it
  assert.equal(syncOverdue('idle', now - 5 * 864e5, now), false)
})
