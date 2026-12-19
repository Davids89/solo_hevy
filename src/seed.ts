// Dev only (dynamic import behind import.meta.env.DEV): run `seed(600)` in the browser console.
import { dbp, uid } from './db.ts'
import { stamp } from './logic.ts'

export async function seed(n = 600) {
  const db = await dbp
  const tx = db.transaction('workouts', 'readwrite')
  const ex = ['bench-press', 'squat', 'deadlift', 'overhead-press', 'barbell-row']
  for (let i = 0; i < n; i++) {
    const t = Date.now() - i * 864e5 * 1.5
    tx.store.put(stamp({
      id: uid(), startedAt: t, endedAt: t + 3600e3, title: `Seed workout ${i}`,
      exercises: ex.map((e) => ({ exerciseId: e, name: e, sets: [1, 2, 3].map(() => ({ reps: 8, kg: 40 + (i % 20) })) })),
    }, Date.now()))
  }
  await tx.done
  location.reload()
}
