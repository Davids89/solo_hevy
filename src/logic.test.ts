import test from 'node:test'
import assert from 'node:assert/strict'
import { exerciseHistory, fmtDay, routineChanges, unticked, updateRoutine, merge, photoPull, fitSize, buildActive, cleanNum, collectLast, finishWorkout, toNum, validateBackup, backupDue, volume, setCount, fmtLive, fmtDuration, fmtKg, fmtRelDate, recentExercises, weekSummary, errText, isNotFound, syncOverdue } from './logic.ts'
import { blockLabel, group, resize, routineItems, validMinutes, validRest } from './logic.ts'
import { firstUnticked } from './logic.ts'
import { counter, dashboard, estimateKcal, fmtNum, isMeasure, readMeasure } from './logic.ts'
import type { Active, Block, Exercise, Fact, Workout, Routine } from './logic.ts'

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

test('counter ends in the final text, with its decimals all the way', () => {
  for (const locale of ['en-GB', 'es-ES']) {
    for (let c = 1; c <= 30000; c++) for (const max of [1, 2]) assert.equal(counter(c / 100, max, locale)(c / 100), fmtNum(c / 100, max, 0, locale))
  }
  assert.deepEqual([2.05, 3.05, 4.05].map((v) => counter(v, 1, 'en-GB')(v)), ['2.1', '3.1', '4.1'])
  assert.equal(counter(2.05, 1, 'es-ES')(2.05), '2,1')
  assert.deepEqual([0, 1].map(counter(9.8, 1, 'en-GB')), ['0.0', '1.0'])
  assert.equal(counter(60, 2, 'en-GB')(12.34), '12')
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

// ---- Exercise blocks (T40-T42) ----
const X: Block = { id: 'x', name: 'Superset', description: 'one\ntwo', rest: 20, roundRest: 90 }
const Y: Block = { id: 'y', name: 'Superset' }
const T: Block = { id: 't', name: 'AMRAP', minutes: 12 }
/** Routine from [exercise, sets, block?]. */
const broutine = (blocks: Block[], ...l: [string, number, string?][]): Routine => ({
  ...rout(), blocks, items: l.map(([exerciseId, n, blockId]) => ({ exerciseId, sets: Array(n).fill({ reps: 5 }), ...(blockId && { blockId }) })),
})
const ids = (l: { exerciseId: string; sets: unknown[]; blockId?: string }[]) => l.map((e) => [e.exerciseId, e.sets.length, e.blockId])
/** Same workout with other rounds in a block. */
const rounds = (a: Active, id: string, n: number): Active => ({ ...a, exercises: a.exercises.map((e) => (e.blockId === id ? { ...e, sets: resize(e.sets, n, () => ({ reps: '', kg: '', done: false })) } : e)) })
const drop = (a: Active, ...at: number[]): Active => ({ ...a, exercises: a.exercises.filter((_, i) => !at.includes(i)) })
const tick = (a: Active): Active => ({ ...a, exercises: a.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: true })) })) })

test('blocks: missing block = loose, empty block ignored, every exercise once, highest set count wins', () => {
  const r = broutine([X, Y], ['a', 2, 'x'], ['b', 1, 'gone'], ['c', 3, 'x'], ['a', 1])
  assert.deepEqual(group(r.items, r.blocks).map((g) => [g.block?.id, g.items.map((i) => i.exerciseId)]), [['x', ['a', 'c']], [undefined, ['b']], [undefined, ['a']]])
  assert.deepEqual(ids(routineItems(r)), [['a', 3, 'x'], ['c', 3, 'x'], ['b', 1, undefined], ['a', 1, undefined]])
  assert.deepEqual(routineItems(r)[0].sets[2], {}) // filled with a blank set
  assert.deepEqual(routineItems(rout(['a', 2])), rout(['a', 2]).items) // no blocks: as stored
})

test('block labels: name, repeated name, no name', () => {
  const l = [Y, { name: ' ' }, X, { name: 'Block' }, { name: 'Core' }]
  assert.deepEqual(l.map((_, i) => blockLabel(l, i)), ['Superset (block 1)', 'Block 2', 'Superset (block 3)', 'Block 4', 'Core'])
})

test('block start: order, rounds, prefill, copy of the blocks, base with the grouping', () => {
  const r = broutine([X], ['a', 2], ['b', 3, 'x'], ['a', 3, 'x'], ['c', 1])
  const a = buildActive(r, names, new Map([['b', [{ reps: 9, kg: 40 }]]]), 0, 'id')
  assert.deepEqual(ids(a.exercises), [['a', 2, undefined], ['b', 3, 'x'], ['a', 3, 'x'], ['c', 1, undefined]])
  assert.deepEqual(a.exercises[1].sets, Array(3).fill({ reps: '9', kg: '40', done: false }))
  assert.deepEqual(a.blocks, [X])
  assert.deepEqual(a.base, [['a', 2], ['b', 3, 'x'], ['a', 3, 'x'], ['c', 1]])
  // exercises deleted from the library are skipped; a block left with none has no exercises, but keeps its number
  const some = begin(broutine([X, Y], ['gone', 2, 'x'], ['b', 2, 'y'], ['gone', 2, 'y']))
  assert.deepEqual([ids(some.exercises), some.blocks], [[['b', 2, 'y']], [X, Y]])
  assert.equal('blocks' in begin(rout(['a', 1])), false)
})

test('block changes: one line per block, removed blocks, same exercise inside and outside', () => {
  const r = broutine([X, Y], ['a', 2], ['a', 3, 'x'], ['b', 3, 'x'], ['c', 1, 'y'], ['b', 1])
  const a = begin(r)
  const ch = (w: Active, rt = r) => routineChanges(w, rt, names)
  assert.deepEqual(ch(a), [])
  assert.deepEqual(ch(rounds(rounds(a, 'x', 4), 'y', 2)), ['Superset (block 1): 3 to 4 rounds', 'Superset (block 2): 1 to 2 rounds'])
  assert.deepEqual(ch(rounds(a, 'x', 1)), ['Superset (block 1): 3 to 1 round'])
  assert.deepEqual(ch(drop(a, 1)), ['Removed: A']) // the one in the block, not the loose one
  assert.deepEqual(ch(drop(rounds(a, 'x', 2), 1)), ['Removed: A', 'Superset (block 1): 3 to 2 rounds'])
  assert.deepEqual(ch(drop(a, 1, 2)), ['Removed: A', 'Removed: B', 'Removed block: Superset (block 1)'])
  const swapped = drop(a, 3)
  swapped.exercises.push({ exerciseId: 'c', name: 'C', sets: [{ reps: '', kg: '', done: false }] })
  assert.deepEqual(ch(swapped), ['Added: C (1 set)', 'Removed: C', 'Removed block: Superset (block 2)'])
  // grouping changed since the start: no offer. Only texts or rests changed: the offer stays
  const more = rounds(a, 'x', 4)
  assert.deepEqual(ch(more, { ...r, blocks: [X] }), [])
  assert.deepEqual(ch(more, { ...r, items: r.items.map((i, n) => (n === 4 ? { ...i, blockId: 'y' } : i)) }), [])
  assert.deepEqual(ch(more, { ...r, blocks: [{ ...X, name: 'New', rest: 5 }, Y] }), ['Superset (block 1): 3 to 4 rounds'])
  // stored with uneven sets: starts with the highest and that is not a change
  const uneven = broutine([X], ['a', 3, 'x'], ['b', 1, 'x'])
  assert.deepEqual(routineChanges(begin(uneven), uneven, names), [])
})

test('block update: new rounds and exercises, texts of the routine kept, empty blocks removed', () => {
  const r = broutine([X, Y], ['a', 2], ['a', 3, 'x'], ['b', 3, 'x'], ['c', 1, 'y'])
  const edited = { ...r, blocks: [{ ...X, name: 'New', rest: 5 }, Y] }
  const u = updateRoutine(edited, drop(rounds(begin(r), 'x', 4), 1, 3), names)
  assert.deepEqual(ids(u.items), [['a', 2, undefined], ['b', 4, 'x']])
  assert.deepEqual(u.blocks, [{ ...X, name: 'New', rest: 5 }])
  assert.equal('blocks' in updateRoutine(r, drop(begin(r), 1, 2, 3), names), false)
  assert.deepEqual([r.name, r.order, r.id], [u.name, u.order, u.id])
})

test('block finish: own copy of used blocks, same volume, sets and history as without blocks', () => {
  const r = broutine([X, Y], ['a', 2], ['a', 3, 'x'], ['b', 3, 'x'], ['c', 1, 'y'])
  const a = begin(r)
  const ticked = { ...a, exercises: a.exercises.map((e, i) => (i < 2 ? tick({ ...a, exercises: [e] }).exercises[0] : e)) }
  const f = finishWorkout(ticked, 9)
  assert.deepEqual([ids(f.exercises), f.blocks], [[['a', 2, undefined], ['a', 3, 'x']], [X]])
  const plain = finishWorkout({ ...ticked, blocks: undefined, exercises: ticked.exercises.map(({ blockId, ...e }) => e) }, 9)
  assert.equal('blocks' in plain, false)
  assert.deepEqual([volume(f), setCount(f), exerciseHistory([f], 'a')], [volume(plain), setCount(plain), exerciseHistory([plain], 'a')])
})

test('workout started before blocks: old base still gets the offer and finishes the same', () => {
  const r = rout(['a', 3], ['b', 2])
  const old: Active = { ...now(begin(r), ['a', 4], ['b', 2]), base: [['a', 3], ['b', 2]] }
  assert.deepEqual(routineChanges(old, r, names), ['A: 3 to 4 sets'])
  assert.equal('blocks' in updateRoutine(r, old, names), false)
  assert.deepEqual(routineChanges(old, { ...r, blocks: [X], items: r.items.map((i) => ({ ...i, blockId: 'x' })) }, names), []) // grouped since
  assert.deepEqual(ids(finishWorkout(tick(old), 1).exercises), [['a', 4, undefined], ['b', 2, undefined]])
})

test('backup with blocks: kept as they are, invalid ones rejected', () => {
  const r = broutine([X, Y], ['a', 3, 'x'], ['b', 1, 'gone'])
  const wk: Workout = { ...w('1', 1, 'a', 1, 1), blocks: [X], exercises: [{ exerciseId: 'a', name: 'A', sets: [{ reps: 1, kg: 1 }], blockId: 'x' }] }
  const file = (p: object) => JSON.stringify({ app: 'solo-hevy', schemaVersion: 2, exportedAt: '', exercises: [], routines: [r], workouts: [wk], photos: [], ...p })
  const got = validateBackup(file({}))
  assert.deepEqual([got.routines, got.workouts], [[r], [wk]])
  const bad: unknown[] = [{}, 'x', [null], [{ ...X, id: 1 }], [{ ...X, name: 5 }], [{ ...X, description: 5 }], [{ ...X, rest: 601 }], [{ ...X, rest: -1 }], [{ ...X, rest: '20' }], [{ ...X, roundRest: 1.5 }], [X, X]]
  for (const blocks of bad) {
    assert.throws(() => validateBackup(file({ routines: [{ ...r, blocks }] })), /Invalid exercise block in backup/)
    assert.throws(() => validateBackup(file({ workouts: [{ ...wk, blocks }] })), /Invalid exercise block in backup/)
  }
  assert.throws(() => validateBackup(file({ routines: [{ ...r, items: [{ ...r.items[0], blockId: 7 }] }] })), /exercise block/)
  assert.throws(() => validateBackup(file({ routines: [broutine([X], ['a', 21, 'x'])] })), /exercise block/)
})

test('time block: one set per exercise whatever is stored, starts with one round', () => {
  const r = broutine([T, Y], ['a', 4, 't'], ['b', 2, 't'], ['c', 3, 'y'])
  assert.deepEqual(ids(routineItems(r)), [['a', 1, 't'], ['b', 1, 't'], ['c', 3, 'y']])
  const a = buildActive(r, names, new Map([['b', [{ reps: 9, kg: 40 }, { reps: 8, kg: 40 }]]]), 0, 'id')
  assert.deepEqual(ids(a.exercises), [['a', 1, 't'], ['b', 1, 't'], ['c', 3, 'y']])
  assert.deepEqual(a.exercises[1].sets, [{ reps: '9', kg: '40', done: false }])
  assert.deepEqual([a.blocks, a.base], [[T, Y], [['a', 1, 't'], ['b', 1, 't'], ['c', 3, 'y']]])
  assert.deepEqual(routineChanges(a, r, names), [])
})

test('time block changes: its rounds are never offered, another change is, goal or minutes edited meanwhile', () => {
  const r = broutine([T, Y], ['a', 1, 't'], ['b', 1, 't'], ['c', 1, 'y'])
  const ch = (a: Active, rt = r) => routineChanges(a, rt, names)
  const five = rounds(begin(r), 't', 5)
  assert.deepEqual(ch(five), [])
  assert.deepEqual(ch(drop(five, 1)), ['Removed: B'])
  assert.deepEqual(ch(drop(five, 0, 1)), ['Removed: A', 'Removed: B', 'Removed block: AMRAP'])
  const more = rounds(five, 'y', 2)
  assert.deepEqual(ch(more), ['Superset: 1 to 2 rounds'])
  // the update keeps the routine's current minutes and round 1
  const edited = { ...r, blocks: [{ ...T, minutes: 20 }, Y] }
  assert.deepEqual(ch(more, edited), ['Superset: 1 to 2 rounds'])
  more.exercises[0].sets[0] = { reps: '7', kg: '30', done: true }
  const u = updateRoutine(edited, more, names)
  assert.deepEqual([ids(u.items), u.blocks], [[['a', 1, 't'], ['b', 1, 't'], ['c', 2, 'y']], [{ ...T, minutes: 20 }, Y]])
  assert.deepEqual(u.items[0].sets, [{ reps: 7, kg: 30 }])
  // goal changed since the start: no offer, though with 1 round everything else is equal
  const { minutes, ...asRounds } = T
  assert.deepEqual(ch(more, { ...r, blocks: [asRounds, Y] }), [])
  assert.deepEqual(ch(more, { ...r, blocks: [T, { ...Y, minutes: 5 }] }), [])
})

test('time block finish: keeps its time and every ticked set', () => {
  const f = finishWorkout(tick(rounds(begin(broutine([T], ['a', 1, 't'], ['b', 1, 't'])), 't', 5)), 9)
  assert.deepEqual([ids(f.exercises), f.blocks, setCount(f)], [[['a', 5, 't'], ['b', 5, 't']], [T], 10])
})

test('time field: whole minutes from 1 to 120', () => {
  assert.ok(['1', ' 12 ', '120'].every(validMinutes))
  assert.ok(!['', ' ', '0', '121', '1.5', '-1', '1e1', 'x'].some(validMinutes))
})

test('backup with a time block: time kept, invalid ones rejected', () => {
  const r = broutine([T], ['a', 1, 't'])
  const wk: Workout = { ...w('1', 1, 'a', 1, 1), blocks: [T], exercises: [{ exerciseId: 'a', name: 'A', sets: [{ reps: 1, kg: 1 }], blockId: 't' }] }
  const file = (p: object) => JSON.stringify({ app: 'solo-hevy', schemaVersion: 2, exportedAt: '', exercises: [], routines: [r], workouts: [wk], photos: [], ...p })
  const got = validateBackup(file({}))
  assert.deepEqual([got.routines, got.workouts], [[r], [wk]])
  for (const minutes of [0, 121, -1, 1.5, '12', null]) {
    const blocks = [{ ...T, minutes }]
    assert.throws(() => validateBackup(file({ routines: [{ ...r, blocks }] })), /Invalid exercise block in backup/)
    assert.throws(() => validateBackup(file({ workouts: [{ ...wk, blocks }] })), /Invalid exercise block in backup/)
  }
})

test('blocks with exercises deleted from the library: changes, update and finish', () => {
  // one of the block deleted before the start: the rest works as usual and the update drops it, not listed (T38)
  const part = broutine([X], ['a', 3, 'x'], ['gone', 3, 'x'])
  const p = rounds(begin(part), 'x', 4)
  assert.deepEqual(routineChanges(begin(part), part, names), [])
  assert.deepEqual(routineChanges(p, part, names), ['Superset: 3 to 4 rounds'])
  const u = updateRoutine(part, p, names)
  assert.deepEqual([ids(u.items), u.blocks], [[['a', 4, 'x']], [X]])

  // all of block x deleted: told when the update is offered, never the only reason for it
  const all = broutine([X, Y], ['gone', 2, 'x'], ['b', 2, 'y'], ['c', 1])
  const a = begin(all)
  assert.deepEqual(routineChanges(a, all, names), [])
  const more = rounds(a, 'y', 3)
  assert.deepEqual(routineChanges(more, all, names), ['Superset (block 2): 2 to 3 rounds', 'Removed block: Superset (block 1)'])
  const v = updateRoutine(all, more, names)
  assert.deepEqual([ids(v.items), v.blocks], [[['b', 3, 'y'], ['c', 1, undefined]], [Y]])
  const f = finishWorkout(tick(more), 1)
  assert.deepEqual([ids(f.exercises), f.blocks], [ids(more.exercises), [Y]]) // the empty block is not saved

  // deleted during the workout: no offer, and what was done is still saved in its block
  const less = new Map([...names].filter(([id]) => id !== 'b'))
  assert.deepEqual(routineChanges(more, all, less), [])
  assert.deepEqual(finishWorkout(tick(more), 1).blocks, [Y])
})

test('rest field: empty or whole seconds from 0 to 600', () => {
  for (const s of ['', '0', '30', ' 90 ', '600', '0600']) assert.ok(validRest(s), s)
  for (const s of ['1.5', '1,5', '-5', '601', '1000', '1e2', '3 0', 'abc']) assert.ok(!validRest(s), s)
})

// ---- Dashboard (T45-T46). Invented data. "Now" is Wed 17 Jun 2026, 12:00, local.
const local = (y: number, mo: number, d: number, h = 9, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime()
const NOW = local(2026, 6, 17, 12)
const MIN = 6e4
type Ex = [id: string, sets: [reps: number, kg: number][]]
/** A workout of 60 minutes unless `p` says something else. */
const wo = (t: number, ex: Ex[] = [['squat', [[5, 100]]]], { min = 60, ...p }: Partial<Workout> & { min?: number } = {}): Workout => ({
  id: `${t}-${Math.random()}`, startedAt: t, endedAt: t + min * MIN, title: 't',
  exercises: ex.map(([exerciseId, sets]) => ({ exerciseId, name: `saved ${exerciseId}`, sets: sets.map(([reps, kg]) => ({ reps, kg })) })), ...p,
})
const lib = (...l: [id: string, muscle: string, deleted?: boolean][]): Exercise[] => l.map(([id, muscle, deleted]) => ({ id, name: `lib ${id}`, muscle, builtin: true, deleted }))
const dash = (ws: Workout[], body?: number, ex: Exercise[] = [], now = NOW) => dashboard(ws, ex, body, now)
const noBadNumbers = (x: unknown): void => {
  if (typeof x === 'number') assert.ok(Number.isFinite(x))
  else if (x && typeof x === 'object') Object.values(x).forEach(noBadNumbers)
}

test('kcal, km and body weight fields: limits, comma, empty and 0', () => {
  assert.deepEqual(['', ' ', '0', '1', '5000', '5001', '-5', '41.5', '1.000', 'x'].map((s) => readMeasure('kcal', s)), [undefined, undefined, undefined, 1, 5000, null, null, null, null, null])
  assert.deepEqual(['', '0', '0,00', '5,2', '.5', '5.', '300', '300.01', '12,345', '.', '1,2,3'].map((s) => readMeasure('km', s)), [undefined, undefined, undefined, 5.2, 0.5, 5, 300, null, null, null, null])
  assert.deepEqual(['', '30', '300', '78,5', '78.55', '29.9', '301', '0'].map((s) => readMeasure('bodyKg', s)), [undefined, 30, 300, 78.5, null, null, null, null])
  for (let c = 1; c <= 30000; c++) assert.ok(isMeasure('km', c / 100))
})

test('finish saves kcal and km only when typed and valid', () => {
  const act: Active = { id: 'id', startedAt: 0, title: 'x', exercises: [{ exerciseId: 'a', name: 'A', sets: [{ reps: '5', kg: '10', done: true }] }] }
  const f = finishWorkout({ ...act, kcal: '412', km: '5,25' }, 5000)
  assert.deepEqual([f.kcal, f.km, f.endedAt], [412, 5.25, 5000])
  for (const a of [act, { ...act, kcal: '', km: '0' }, { ...act, kcal: '9999', km: 'x' }]) {
    const none = finishWorkout(a, 5000)
    assert.equal('kcal' in none || 'km' in none, false)
  }
})

test('backup with kcal, km and body weight: kept, invalid ones rejected', () => {
  const b = (p: object, top: object = {}) => JSON.stringify({ app: 'solo-hevy', schemaVersion: 2, exportedAt: '', exercises: [], routines: [], photos: [], workouts: [{ ...wo(1), ...p }], ...top })
  const ok = validateBackup(b({ kcal: 412, km: 5.25 }, { bodyKg: 78.5 }))
  assert.deepEqual([ok.workouts[0].kcal, ok.workouts[0].km, ok.bodyKg], [412, 5.25, 78.5])
  assert.equal(validateBackup(b({})).bodyKg, undefined)
  for (const kcal of ['412', 0, -1, 5001, 1.5, null]) assert.throws(() => validateBackup(b({ kcal })), /kcal/)
  for (const km of ['5', 0, -1, 300.5, 1.234, null]) assert.throws(() => validateBackup(b({ km })), /distance/)
  for (const bodyKg of ['78', 0, 29, 301, 78.55, null]) assert.throws(() => validateBackup(b({}, { bodyKg })), /body weight/)
})

test('kcal estimate: each MET, body weight and valid durations', () => {
  const s: Ex[1] = [[1, 0]]
  const block = { id: 'b', name: 'Circuit' }
  const est = (ex: Ex[], p = {}) => estimateKcal(wo(0, ex, p), 100)
  assert.deepEqual(['treadmill-run', 'rowing-machine', 'bike-erg', 'treadmill-walk'].map((id) => est([[id, s]])), [800, 730, 680, 380])
  assert.equal(est([['treadmill-run', s], ['treadmill-walk', s]]), 590) // mean
  assert.equal(est([['treadmill-run', s], ['squat', s]]), 350)
  assert.equal(est([['squat', s]]), 350)
  assert.equal(est([]), 350)
  const circuit = wo(0, [['squat', s]], { blocks: [block] })
  assert.equal(estimateKcal(circuit, 100), 350) // no exercise in the block
  circuit.exercises[0].blockId = 'b'
  assert.equal(estimateKcal(circuit, 100), 500)
  assert.equal(estimateKcal(wo(0), undefined), undefined)
  assert.deepEqual([0, -5, 240, 240.1].map((min) => est([['squat', s]], { min })), [undefined, undefined, 1400, undefined])
})

test('dashboard streak: weeks in a row, best, strip of 13', () => {
  const st = (days: number[], now = NOW) => { const d = dash(days.map((t) => wo(t)), 0, [], now); return [d.streak, d.best] }
  const [w0, w1, w2, w3] = [16, 9, 2, -5].map((d) => local(2026, 6, d)) // Tuesdays
  assert.deepEqual(st([w0, w1, w2]), [3, 3])
  assert.deepEqual(st([w1, w2]), [2, 2]) // not trained yet this week
  assert.deepEqual(st([w2, w3]), [0, 2]) // last week missed
  assert.deepEqual(st([w0, w2, w3]), [1, 2]) // best longer than the current one
  assert.deepEqual(st([w0, w0 + 1, w0 + 2]), [1, 1])
  assert.deepEqual(st([local(2026, 6, 14, 23, 59)]), [1, 1])
  assert.deepEqual(st([local(2026, 6, 14, 23, 59), local(2026, 6, 15, 0, 0)]), [2, 2])
  assert.deepEqual(st([local(2026, 12, 23), local(2026, 12, 30), local(2027, 1, 5)], local(2027, 1, 6)), [3, 3])
  const d = dash([wo(w0), wo(w0), wo(w2), wo(local(2026, 3, 23, 0)), wo(local(2026, 3, 22, 23, 59))])
  assert.deepEqual(d.weeks, [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 2]) // the last one is a week too old
})

test('dashboard days and weeks over a clock change', () => {
  const tz = process.env.TZ
  process.env.TZ = 'Europe/Madrid'
  try {
    for (const [mo, day] of [[3, 29], [10, 25]]) { // Sundays with 23 and 25 hours
      const at = (plus: number, h: number, mi = 0) => new Date(2026, mo - 1, day + plus, h, mi).getTime()
      const d = dash([wo(at(-7, 23, 59)), wo(at(0, 0)), wo(at(0, 23, 59)), wo(at(1, 0))], 0, [], at(1, 12))
      assert.deepEqual([d.streak, ...d.weeks.slice(-3)], [3, 1, 2, 1])
      assert.deepEqual(d.time.days.map((x) => x.workouts), [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 2, 1])
      assert.deepEqual(d.week.days.map((x) => x.workouts), [1, 0, 0, 0, 0, 0, 0])
    }
  } finally {
    if (tz === undefined) delete process.env.TZ
    else process.env.TZ = tz
  }
})

test('dashboard heaviest set: tie, no reps, no kg, decimals, deleted exercise', () => {
  const [a, b, c] = [1, 2, 3].map((d) => local(2025, 1, d))
  const ex = lib(['bench', 'Chest'], ['gone', 'Chest', true])
  const top = (...ws: Workout[]) => dash(ws, 0, ex).heaviest
  assert.deepEqual(top(wo(b, [['x', [[5, 60]]]]), wo(a, [['bench', [[1, 60], [0, 90]]]])), { kg: 60, name: 'lib bench', date: a }) // tie: the earliest
  assert.deepEqual(top(wo(c, [['gone', [[3, 61.25]]]])), { kg: 61.25, name: 'saved gone', date: c })
  assert.equal(top(wo(a, [['bench', [[10, 0], [0, 50]]]])), undefined)
})

test('dashboard facts: minimums, ties, order, 13 weeks', () => {
  const facts = (...ws: Workout[]) => dash(ws, 0, lib(['a', 'Chest'], ['b', 'Back'])).facts
  const get = (fs: Fact[], kind: Fact['kind']) => fs.find((f) => f.kind === kind)
  const body: Ex = ['a', [[10, 0]]]
  const on = (d: number, ...ex: Ex[]) => wo(local(2026, 6, d), ex)

  assert.deepEqual(facts(on(16, ['a', [[10, 50]]])), [{ kind: 'lifted', kg: 500 }, { kind: 'distinct', exercises: 1 }])
  assert.deepEqual(facts(on(16, body)), [{ kind: 'distinct', exercises: 1 }])
  assert.deepEqual(facts(on(16, ['treadmill-walk', [[1800, 10]]], ['a', [[10, 599]]]))[0], { kind: 'lifted', kg: 5990 }) // timed: not lifted
  assert.deepEqual(facts(on(16, ['a', [[10, 900]]]))[0], { kind: 'lifted', kg: 9000, elephants: 1.5 })
  assert.deepEqual(facts(on(16, ['a', [[10, 600]]]))[0], { kind: 'lifted', kg: 6000, elephants: 1 })

  const common = (...ws: Workout[]) => get(facts(...ws), 'common')
  assert.equal(common(on(16, body, body)), undefined) // twice in one workout is one
  assert.deepEqual(common(on(16, body), on(15, body)), { kind: 'common', name: 'lib a', workouts: 2 })
  const b1: Ex = ['b', [[10, 0]]], b2: Ex = ['b', [[10, 0], [10, 0]]]
  assert.equal((common(on(16, body), on(15, body, b2), on(14, b1)) as any).name, 'lib b') // tie: more sets
  assert.equal((common(on(16, body), on(15, body, b1), on(14, b1)) as any).name, 'lib a') // then the most recent

  const day = (...days: number[]) => get(facts(...days.map((d) => on(d, body))), 'day')
  assert.equal(day(16, 9, 2), undefined)
  assert.deepEqual(day(16, 9, 2, 1), { kind: 'day', days: [1] })
  assert.deepEqual(day(16, 9, 5, 12), { kind: 'day', days: [1, 4] })
  assert.equal(day(15, 16, 11, 12), undefined)

  // all four available: the first three
  assert.deepEqual(facts(...[16, 9, 2, 1].map((d) => on(d, ['a', [[10, 50]]]))).map((f) => f.kind), ['lifted', 'common', 'day'])
  assert.deepEqual(facts(wo(local(2026, 3, 22, 23, 59))), [])
  assert.equal(facts(wo(local(2026, 3, 23, 0))).length, 2)
})

test('dashboard week: typed, estimated, mixed and unknown kcal, km', () => {
  const mon = local(2026, 6, 15), tue = local(2026, 6, 16), last = local(2026, 6, 10)
  const typed = (t: number, kcal: number, km?: number) => wo(t, undefined, { kcal, ...(km && { km }) })
  const open = (t: number) => wo(t, undefined, { min: 600 })
  const sum = (ws: Workout[], body?: number) => { const { kcal, estimated, unknown, workouts, km } = dash(ws, body).week; return [kcal, estimated, unknown, workouts, km] }
  assert.deepEqual(sum([]), [0, false, 0, 0, undefined])
  assert.deepEqual(sum([typed(mon, 400, 1.1), typed(tue, 300, 2.2)], 100), [700, false, 0, 2, 3.3])
  assert.deepEqual(sum([wo(mon)], 100), [350, true, 0, 1, undefined])
  assert.deepEqual(sum([typed(mon, 400), wo(tue)], 100), [750, true, 0, 2, undefined])
  assert.deepEqual(sum([typed(mon, 400), wo(tue)]), [400, false, 1, 2, undefined])
  assert.deepEqual(sum([wo(mon), open(tue)]), [undefined, false, 2, 2, undefined])

  const d = dash([typed(mon, 400), wo(mon + 1), wo(tue), open(tue + 1)], 100).week.days
  assert.deepEqual(d.map((x) => x.when), ['past', 'past', 'today', 'future', 'future', 'future', 'future'])
  assert.equal(d[0].date, local(2026, 6, 15, 0))
  assert.deepEqual([d[0].typed, d[0].est, d[0].unknown, d[0].kcal], [400, 350, 0, 750])
  assert.deepEqual([d[1].typed, d[1].est, d[1].unknown, d[1].kcal, d[1].workouts], [0, 350, 1, 350, 2])

  const prev = (ws: Workout[], body?: number) => { const { kcal, estimated, km } = dash(ws, body).lastWeek; return [kcal, estimated, km] }
  assert.deepEqual(prev([typed(last, 400, 5)]), [400, false, 5])
  assert.deepEqual(prev([typed(last, 400), wo(last)], 100), [750, true, undefined])
  assert.deepEqual(prev([wo(last)]), [undefined, false, undefined])
  assert.deepEqual(prev([wo(mon)]), [0, false, undefined])
  assert.deepEqual([dash([], 100).hasBodyKg, dash([]).hasBodyKg], [true, false])
})

test('dashboard 14 days: limits, unknown durations, muscle groups', () => {
  const first = local(2026, 6, 4, 0), today = local(2026, 6, 17, 11)
  const t = (...ws: Workout[]) => dash(ws).time
  const a = t(wo(first - 1), wo(first), wo(today, undefined, { min: 30 }), wo(today - 1, undefined, { min: 15 }))
  assert.deepEqual(a.days.map((d) => d.minutes), [60, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 45])
  assert.deepEqual([a.days[0].date, a.workouts, a.minutes], [first, 3, 105])
  const open = wo(first, undefined, { min: 600 })
  assert.deepEqual([t(open).days[0], t(open).minutes, t(open).workouts], [{ date: first, workouts: 1, minutes: undefined }, undefined, 1])
  assert.deepEqual([t(open, wo(first)).days[0].minutes, t(open, wo(first)).minutes], [60, 60])
  assert.deepEqual([t().minutes, t().workouts], [0, 0])

  const muscles = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs', 'Hamstrings', 'Glutes', 'Calves', 'Core', 'Other']
  const two: Ex[1] = [[1, 1], [1, 1]]
  const m = dash([wo(today, [...muscles, 'missing'].map((x): Ex => [x, two])), wo(first - 1)], 0, muscles.map((x) => lib([x, x, x === 'Chest'])[0])).muscles
  assert.deepEqual(m.map((x) => [x.name, x.sets]), [['Chest', 2], ['Back', 2], ['Shoulders', 2], ['Arms', 4], ['Legs', 8], ['Core', 2], ['Other', 4]])
})

test('dashboard: nothing, one workout, deleted and future ones', () => {
  const none = dash([])
  const future = dash([wo(NOW + 1), { ...wo(NOW - 1), deleted: true }], 78)
  for (const d of [none, future]) {
    noBadNumbers(d)
    assert.deepEqual([d.hasWorkouts, d.streak, d.best, d.heaviest, d.facts.length, d.week.workouts, d.time.workouts], [false, 0, 0, undefined, 0, 0, 0])
  }
  const one = dash([wo(NOW)], 78)
  noBadNumbers(one)
  assert.deepEqual([one.hasWorkouts, one.streak, one.week.workouts], [true, 1, 1])
})

test('next set: first unticked as shown, a block goes round by round', () => {
  const ex = (done: string, blockId?: string) => ({ exerciseId: 'a', name: 'a', blockId, sets: [...done].map((d) => ({ kg: '', reps: '', done: d === 'x' })) })
  const blocks: Block[] = [{ id: 'b', name: '' }]
  assert.equal(firstUnticked({ exercises: [ex('xx'), ex('x-')] }), '1-1')
  assert.equal(firstUnticked({ exercises: [ex(''), ex('xx')] }), undefined)
  // round 1 of both exercises comes before round 2 of the first
  assert.equal(firstUnticked({ exercises: [ex('x-', 'b'), ex('--', 'b')], blocks }), '1-0')
  // the third exercise is shown inside the block, above the second
  assert.equal(firstUnticked({ exercises: [ex('xx', 'b'), ex('-'), ex('x-', 'b')], blocks }), '2-1')
})
