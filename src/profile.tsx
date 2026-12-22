import { useEffect, useState } from 'preact/hooks'
import { getLive, getMeta } from './db.ts'
import { backupDue, fmtDuration, fmtKg, weekSummary } from './logic.ts'
import { Account, SyncButton } from './login.tsx'
import { Header, RoundButton, StatBlock } from './ui.tsx'
import { useSynced } from './sync.ts'

export function Profile() {
  const [s, setS] = useState({ workouts: 0, ms: 0, volume: 0, total: 0 })
  const [last, setLast] = useState<number>()
  const [due, setDue] = useState(false)
  async function load() {
    const all = await getLive('workouts')
    const lastAt = await getMeta<number>('lastBackupAt')
    setS(weekSummary(all, Date.now()))
    setLast(lastAt)
    setDue(backupDue(all.length > 0, lastAt, Date.now()))
  }
  useEffect(() => void load(), [])
  useSynced(load)
  return (
    <>
      <Header title="Profile" right={<><SyncButton /><RoundButton label="Settings" icon="gear" onClick={() => (location.hash = '#/settings')} /></>} />
      <div class="card summary">
        <StatBlock label="Total workouts" value={s.total} />
        <StatBlock label="Workouts this week" value={s.workouts} />
        <StatBlock label="Time this week" value={fmtDuration(s.ms)} />
        <StatBlock label="Volume this week" value={fmtKg(s.volume)} />
      </div>
      <Account />
      <div class="tiles">
        <a class="tile" href="#/exercises">Exercises</a>
        <a class="tile" href="#/settings">
          Backup
          <small class={due ? 'warn' : 'dim'}>{due ? 'Backup overdue. ' : ''}{last ? `Last export: ${new Date(last).toLocaleDateString()}` : 'Never exported'}</small>
        </a>
      </div>
    </>
  )
}
