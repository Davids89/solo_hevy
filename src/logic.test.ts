import test from 'node:test'
import assert from 'node:assert/strict'
import { fitSize, buildActive, cleanNum, collectLast, finishWorkout, toNum, validateBackup, backupDue } from './logic.ts'
import type { Workout, Routine } from './logic.ts'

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

test('last-time prefill beats routine targets', async () => {
  const routine: Routine = {
    id: 'r', name: 'Push', order: 0,
    items: [{ exerciseId: 'gone', sets: [{}] }, { exerciseId: 'a', sets: [{ reps: 5, kg: 20 }, { reps: 5 }] }, { exerciseId: 'b', sets: [{ reps: 8 }] }],
  }
  const last = await collectLast([w('2', 20, 'a', 10, 60), w('1', 10, 'a', 1, 1)], ['a', 'b'])
  const act = buildActive(routine, new Map([['a', 'A'], ['b', 'B']]), last, 0, 'id')
  assert.equal(act.exercises.length, 2) // deleted exercise skipped
  assert.deepEqual(act.exercises[0].sets, [{ reps: '10', kg: '60', done: false }])
  assert.deepEqual(act.exercises[1].sets, [{ reps: '8', kg: '', done: false }])
})

test('finish keeps only done sets and drops empty exercises', () => {
  const act = {
    id: 'id', startedAt: 1000, title: 'x',
    exercises: [
      { exerciseId: 'a', name: 'A', sets: [{ reps: '5', kg: '10,5', done: true }, { reps: '5', kg: '10', done: false }] },
      { exerciseId: 'b', name: 'B', sets: [{ reps: '5', kg: '10', done: false }] },
    ],
  }
  const f = finishWorkout(act, 5000)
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
