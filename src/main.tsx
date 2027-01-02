import { render } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import { registerSW } from 'virtual:pwa-register'
import { clearActive, getActive, getMeta, setMeta } from './db.ts'
import { Exercises, Lightbox } from './exercises.tsx'
import { Routines } from './routines.tsx'
import { Workout } from './workout.tsx'
import { History } from './history.tsx'
import { Settings } from './settings.tsx'
import { Profile } from './profile.tsx'
import { Dashboard } from './dashboard.tsx'
import { Login, SidebarSync } from './login.tsx'
import { startSync, syncEnabled } from './sync.ts'
import { Brand, Icon, type IconName } from './ui.tsx'
import { fmtLive, type Active } from './logic.ts'
import './style.css'

const standalone = matchMedia('(display-mode: standalone)').matches
const BANNER_KEY = 'hideInstallBanner'
const bannerHidden = () => { try { return sessionStorage.getItem(BANNER_KEY) === '1' } catch { return false } }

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

// Floating pill for the open workout. Owns the 1s tick so only it re-renders.
function MiniBar({ lifted, onDiscard }: { lifted: boolean; onDiscard: () => void }) {
  const [a, setA] = useState<Active | null>(null)
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    getActive().then((x) => setA(x ?? null))
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  if (!a) return null
  const n = a.exercises.length
  async function discard() {
    if (!confirm('Discard this workout? Nothing will be saved.')) return
    await clearActive()
    onDiscard()
  }
  return (
    <div class={'minibar' + (lifted ? ' lifted' : '') + (syncEnabled ? ' oversync' : '')}>
      <a href="#/workout">
        <span class="dot" />
        <b>Workout</b>
        <span class="mtime">{fmtLive(now - a.startedAt)}</span>
        <span class="mdim">{n ? `${n} exercise${n > 1 ? 's' : ''}` : 'No exercise'}</span>
      </a>
      <button aria-label="Discard workout" onClick={discard}>
        <Icon name="trash" />
      </button>
    </div>
  )
}

function App() {
  const [hash, setHash] = useState(location.hash)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const update = useUpdate()
  const [hideInstall, setHideInstall] = useState(bannerHidden)

  useEffect(() => {
    addEventListener('hashchange', () => setHash(location.hash))
    askPersist()
    startSync()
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
  const [, p0 = 'history', arg] = hash.split('/')
  const page = p0 === 'login' && !syncEnabled ? 'history' : p0
  const tab = page === 'exercises' || page === 'settings' ? 'profile' : page === 'routines' || page === 'profile' || page === 'dashboard' ? page : page === 'workout' ? '' : 'history'
  const showTabs = page !== 'workout' && page !== 'login' && !(page === 'routines' && arg)
  const nav = (p: string, label: string, icon: IconName) => (
    <a href={`#/${p}`} class={tab === p ? 'on' : ''} aria-current={tab === p ? 'page' : undefined}>
      <Icon name={icon} />
      {label}
    </a>
  )
  return (
    <>
      <a class="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>
        Skip to content
      </a>
      {!standalone && !hideInstall && (
        <div class="banner install">
          <span>Add this app to the Home Screen first (Share, then Add to Home Screen). Data in a Safari tab is separate from the installed app.</span>
          <button class="close" aria-label="Dismiss" onClick={() => { try { sessionStorage.setItem(BANNER_KEY, '1') } catch {} setHideInstall(true) }}>
            <Icon name="close" />
          </button>
        </div>
      )}
      {update && (
        <div class="banner">
          Update available. <button onClick={update}>Update now</button> (reloads the page)
        </div>
      )}
      {/* keyed by route so each screen fades in (T36); screens keep drafts in IndexedDB or reload them on mount */}
      <main key={page + (arg ?? '')} id="main" tabIndex={-1} class={(busy && page !== 'workout' ? 'withbar ' : '') + (showTabs ? 'side' : '') + (page === 'login' ? 'plain' : '')}>
        {page === 'workout' ? <Workout /> : page === 'login' ? <Login /> : page === 'routines' ? <Routines id={arg} /> : page === 'exercises' ? <Exercises /> : page === 'settings' ? <Settings /> : page === 'profile' ? <Profile /> : page === 'dashboard' ? <Dashboard /> : <History id={arg} />}
      </main>
      <Lightbox />
      {busy && page !== 'workout' && <MiniBar lifted={showTabs} onDiscard={() => setBusy(false)} />}
      {showTabs && (
        <nav aria-label="Main">
          <a class="brand" href="#/history"><Brand /></a>
          {nav('history', 'Home', 'home')}
          {nav('routines', 'Workout', 'dumbbell')}
          {nav('dashboard', 'Dashboard', 'dashboard')}
          {nav('profile', 'Profile', 'person')}
          <SidebarSync />
        </nav>
      )}
    </>
  )
}

render(<App />, document.getElementById('app')!)
