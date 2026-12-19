import { useEffect, useRef, useState } from 'preact/hooks'
import { authError, cleanCode, validEmail } from './logic.ts'
import { sendCode, signOut, syncEnabled, useUser, verifyCode } from './sync.ts'
import { Header, RoundButton } from './ui.tsx'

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
      <div class="lbrand">Solo Hevy</div>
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

export function Account() {
  const user = useUser()
  if (!syncEnabled) return null
  return (
    <div class="card acct">
      <h2>Account</h2>
      {user ? (
        <>
          <p class="dim">{user}</p>
          <button class="bad full" onClick={() => confirm('Sign out? Data stays on this device.') && signOut()}>Sign out</button>
        </>
      ) : (
        <>
          <p class="dim">Not signed in. Your data is only on this device. Export a backup or sign in to sync.</p>
          <button class="full" onClick={() => (location.hash = '#/login')}>Sign in</button>
        </>
      )}
    </div>
  )
}
