import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { registerSW } from 'virtual:pwa-register'
import { getActive, getMeta, setMeta } from './db.ts'
import { Exercises, Lightbox } from './exercises.tsx'
import { Routines } from './routines.tsx'
import { Workout } from './workout.tsx'
import { History } from './history.tsx'
import { Settings } from './settings.tsx'
import { Profile } from './profile.tsx'
import { Icon, type IconName } from './ui.tsx'
import './style.css'

const standalone = matchMedia('(display-mode: standalone)').matches

// A new service worker is never applied automatically (it would reload mid-workout).
function useUpdate() {
  const [apply, setApply] = useState<(() => void) | null>(null)
  useEffect(() => {
    const update = registerSW({ onNeedRefresh: () => setApply(() => () => update(true)) })
  }, [])
  return apply
}

async function askPersist() {
  if (!standalone || (await getMeta('persistAsked'))) return
  const ok = (await navigator.storage?.persist?.()) ?? false
  await setMeta('persistAsked', true)
  await setMeta('persisted', ok)
}

function App() {
  const [hash, setHash] = useState(location.hash)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const update = useUpdate()

  useEffect(() => {
    addEventListener('hashchange', () => setHash(location.hash))
    askPersist()
    // Reopen an unfinished workout on launch.
    getActive().then((a) => {
      if (a) location.hash = '#/workout'
      setBusy(!!a)
      setReady(true)
    })
    if (import.meta.env.DEV) import('./seed.ts').then((m) => ((window as any).seed = m.seed))
  }, [])
  useEffect(() => {
    getActive().then((a) => setBusy(!!a))
  }, [hash])

  if (!ready) return null
  const [, page = 'history', arg] = hash.split('/')
  const tab = page === 'exercises' || page === 'settings' ? 'profile' : page === 'routines' || page === 'profile' ? page : page === 'workout' ? '' : 'history'
  const showTabs = page !== 'workout' && !(page === 'routines' && arg)
  const nav = (p: string, label: string, icon: IconName) => (
    <a href={`#/${p}`} class={tab === p ? 'on' : ''} aria-current={tab === p ? 'page' : undefined}>
      <Icon name={icon} />
      {label}
    </a>
  )
  return (
    <>
      {!standalone && (
        <div class="banner">
          Add this app to the Home Screen first (Share, then Add to Home Screen). Data in a Safari tab is separate from the installed app.
        </div>
      )}
      {update && (
        <div class="banner">
          Update available. <button onClick={update}>Update now</button> (reloads the page)
        </div>
      )}
      {busy && page !== 'workout' && (
        <a class="banner" href="#/workout">Workout in progress: tap to return</a>
      )}
      <main>
        {page === 'workout' ? <Workout /> : page === 'routines' ? <Routines id={arg} /> : page === 'exercises' ? <Exercises /> : page === 'settings' ? <Settings /> : page === 'profile' ? <Profile /> : <History id={arg} />}
      </main>
      <Lightbox />
      {showTabs && (
        <nav>
          {nav('history', 'Home', 'home')}
          {nav('routines', 'Workout', 'dumbbell')}
          {nav('profile', 'Profile', 'person')}
        </nav>
      )}
    </>
  )
}

render(<App />, document.getElementById('app')!)
