import { useEffect, useState } from 'preact/hooks'
import type { SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
/** False in a build without Supabase keys: no login page, no Account cards, no network. */
export const syncEnabled = !!(url && key)

// supabase-js is a separate chunk, loaded only when signed in or when the login page opens.
let client: Promise<SupabaseClient> | undefined
export const getClient = () =>
  (client ??= import('@supabase/supabase-js').then((m) => m.createClient(url!, key!, { auth: { detectSessionInUrl: false } })))

// The email of the signed-in user is mirrored here so the app knows it synchronously and offline
// (supabase-js drops an expired session it cannot refresh without network).
const EMAIL = 'sh-email'
const emailNow = () => (syncEnabled ? localStorage.getItem(EMAIL) : null)
const changed = () => dispatchEvent(new Event('sh-auth'))

/** Signed-in email, or null. Starts the client (token refresh) when signed in. */
export function useUser(): string | null {
  const [email, setEmail] = useState(emailNow)
  useEffect(() => {
    const on = () => setEmail(emailNow())
    addEventListener('sh-auth', on)
    return () => removeEventListener('sh-auth', on)
  }, [])
  useEffect(() => {
    if (!email) return
    // A refresh token the server rejects ends the session: show signed out.
    getClient().then((c) =>
      c.auth.onAuthStateChange((ev) => {
        if (ev === 'SIGNED_OUT') localStorage.removeItem(EMAIL), changed()
      }),
    ).catch(() => {})
  }, [email])
  return email
}

export async function sendCode(email: string) {
  const { error } = await (await getClient()).auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } })
  if (error) throw error
}

export async function verifyCode(email: string, token: string) {
  const { data, error } = await (await getClient()).auth.verifyOtp({ email: email.trim(), token, type: 'email' })
  if (error || !data.session) throw error ?? new Error('no session')
  localStorage.setItem(EMAIL, data.session.user.email ?? email.trim())
  changed()
}

/** Local data is kept; only the session goes. */
export async function signOut() {
  localStorage.removeItem(EMAIL)
  changed()
  await (await getClient()).auth.signOut({ scope: 'local' }).catch(() => {})
}
