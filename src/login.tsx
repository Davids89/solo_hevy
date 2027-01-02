import { useEffect, useRef, useState } from 'preact/hooks'
import { authError, cleanCode, syncOverdue, validEmail } from './logic.ts'
import { sendCode, signOut, syncEnabled, syncNow, useSyncState, useUser, verifyCode } from './sync.ts'
import { Brand, Header, Icon, RoundButton, type IconName } from './ui.tsx'

const back = () => (history.length > 1 ? history.back() : (location.hash = '#/history'))

export function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.focus(), [sent])

  async function submit(e: Event) {
    e.preventDefault()
    if (busy || (sent ? code.length !== 6 : !validEmail(email))) return
    setBusy(true)
    setErr('')
    try {
      if (sent) {
        await verifyCode(email, code)
        back()
      } else {
        await sendCode(email)
        setSent(true)
      }
    } catch (x: any) {
      setErr(authError(x, navigator.onLine))
    }
    setBusy(false)
  }

  const ok = sent ? code.length === 6 : validEmail(email)
  return (
    <div class="login">
      <div class="lbrand"><Brand /></div>
      <div class="card lcard">
        <Header title="Sign in" left={<RoundButton label="Back" icon="chevron-left" onClick={back} />} />
        <form onSubmit={submit}>
        <p class="dim">Sign in to back up your data and use it in the browser. The app still works without an account.</p>
        {sent ? (
          <>
            <p>We sent a 6-digit code to {email.trim()}</p>
            <label class="dim" for="code">Code</label>
            <input key="code" id="code" ref={field} value={code} inputMode="numeric" autocomplete="one-time-code" maxLength={7} onInput={(e) => setCode(cleanCode(e.currentTarget.value))} />
          </>
        ) : (
          <>
            <label class="dim" for="email">Email</label>
            <input key="email" id="email" ref={field} type="email" autocomplete="email" value={email} onInput={(e) => setEmail(e.currentTarget.value)} />
          </>
        )}
        {err && <p class="err" role="alert">{err}</p>}
        <button class="pri full" type="submit" disabled={!ok || busy} aria-busy={busy}>
          {busy ? (sent ? 'Signing in...' : 'Sending...') : sent ? 'Sign in' : 'Send code'}
        </button>
        {sent && (
          <button type="button" class="full" onClick={() => (setSent(false), setCode(''), setErr(''))}>Use another email</button>
        )}
        </form>
      </div>
      <a class="lback dim" href="#/history" onClick={(e) => (e.preventDefault(), back())}>Back to app</a>
    </div>
  )
}

// ---- Sync status (T19, spec 8): one view of the sync state for the Account card, the Profile button and the sidebar.
type View = 'out' | 'wait' | 'ok' | 'busy' | 'off' | 'err'
const LOOK: Record<View, [IconName, string]> = {
  out: ['cloud-slash', 'Not signed in'],
  wait: ['cloud', 'Not synced yet'],
  ok: ['cloud-check', 'Synced'],
  busy: ['sync', 'Syncing...'],
  off: ['cloud-off', 'Offline'],
  err: ['cloud-alert', 'Sync failed'],
}
const changes = (n: number) => (n ? `${n} change${n > 1 ? 's' : ''} waiting` : '')
/** Time today, date + time otherwise. */
const when = (t: number) =>
  new Date(t).toDateString() === new Date().toDateString()
    ? new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })

/** "Syncing" shows only after 800 ms (no flicker); until then, and for screen readers always, the previous state stays. */
function useSyncView() {
  const user = useUser()
  const s = useSyncState()
  const raw: View = !user ? 'out' : s.status === 'syncing' ? 'busy' : s.status === 'offline' ? 'off' : s.status === 'error' ? 'err' : s.lastOk ? 'ok' : 'wait'
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (raw !== 'busy') return
    const t = setTimeout(() => setSlow(true), 800)
    return () => clearTimeout(t)
  }, [raw])
  const prev = useRef<View>(s.lastOk ? 'ok' : 'wait')
  if (raw !== 'busy') prev.current = raw
  return { user, s, view: raw === 'busy' && slow ? 'busy' : prev.current, said: prev.current }
}

/** Icon + text. The visible text is hidden from screen readers; the live region only says state changes (never "Syncing", no time). */
function SyncStatus({ compact }: { compact?: boolean }) {
  const { s, view, said } = useSyncView()
  const [icon, text] = LOOK[view]
  const small = view === 'ok' && s.lastOk ? when(s.lastOk) : view === 'off' || view === 'err' ? changes(s.pending) : ''
  return (
    // One live region per screen: on desktop the sidebar announces, so the card's copy stays readable but silent.
    <div class={'sync ' + view} role="status" aria-live={compact || !matchMedia('(min-width:900px)').matches ? 'polite' : 'off'}>
      <span class="sr">Sync status: {LOOK[said][1]}</span>
      <Icon name={icon} />
      <span aria-hidden="true">{text}{compact && small && <small> {small}</small>}</span>
    </div>
  )
}

/** Desktop sidebar footer (hidden below 900 px). */
export function SidebarSync() {
  const user = useUser()
  if (!syncEnabled) return null
  return <a class="sidesync" href={user ? '#/settings' : '#/login'}><SyncStatus compact /></a>
}

/** Mobile Profile header: 44 px icon-only button left of the gear (hidden on desktop). */
export function SyncButton() {
  const { view } = useSyncView()
  if (!syncEnabled) return null
  return (
    <button class={'round syncbtn sync ' + view} aria-label={`Sync status: ${LOOK[view][1]}`} onClick={() => (location.hash = '#/settings')}>
      <Icon name={LOOK[view][0]} />
    </button>
  )
}

/** Home notice when sync keeps failing (> 24 h, or the first sync never completed). Offline never shows it. */
export function SyncNotice() {
  const user = useUser()
  const s = useSyncState()
  if (!user || !syncOverdue(s.status, s.lastOk, Date.now())) return null
  const since = s.lastOk && new Date(s.lastOk).toLocaleDateString([], Date.now() - s.lastOk < 6 * 864e5 ? { weekday: 'long' } : { dateStyle: 'medium' })
  return (
    <div class="card notice">
      <span>{since ? `Your data has not synced since ${since}.` : 'Your data has not synced yet.'}</span>
      <a href="#/settings">Open sync</a>
    </div>
  )
}

/** Account and sync card (Profile and Settings): the source of truth for the sync state. */
export function Account() {
  const { user, s, view } = useSyncView()
  if (!syncEnabled) return null
  const info = [s.lastOk ? `Last synced ${when(s.lastOk)}` : 'Never synced', changes(s.pending)].filter(Boolean).join(' · ')
  return (
    <div class="card acct">
      <h2>Account and sync</h2>
      <SyncStatus />
      {user ? (
        <>
          <p class="dim">{info}</p>
          {view === 'err' && s.error && <p class="dim">{s.error}</p>}
          <p class="dim">{user}</p>
          <div class="bar">
            <button class="full" disabled={s.status === 'syncing'} onClick={() => syncNow()}>{view === 'err' ? 'Retry' : 'Sync now'}</button>
            <button class="bad full" onClick={() => confirm('Sign out? Data stays on this device.') && signOut()}>Sign out</button>
          </div>
        </>
      ) : (
        <>
          <p class="dim">Your data is only on this device. Export a backup or sign in to sync.</p>
          <button class="full" onClick={() => (location.hash = '#/login')}>Sign in</button>
        </>
      )}
    </div>
  )
}
