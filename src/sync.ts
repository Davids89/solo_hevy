import { useEffect, useState } from 'preact/hooks'
import type { SupabaseClient } from '@supabase/supabase-js'
import { applyCloud, countDirty, getDirty, getMeta, markClean, setMeta } from './db.ts'
import { stripSync } from './logic.ts'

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

// ---- Background sync engine (T16) ----
// Photos are not synced yet (T18). The workout in progress ("active") is never read or written.
const TABLES = ['exercises', 'routines', 'workouts'] as const
const PAGE = 1000
const DELAY = 4000

export type SyncState = {
  status: 'idle' | 'syncing' | 'offline' | 'error'
  /** Rows waiting to upload. */
  pending: number
  /** ms of the last successful sync. */
  lastOk?: number
  error?: string
}
let state: SyncState = { status: 'idle', pending: 0 }
const setState = (p: Partial<SyncState>) => ((state = { ...state, ...p }), dispatchEvent(new Event('sh-sync')))
export const getSyncState = () => state
export function useSyncState(): SyncState {
  const [s, setS] = useState(state)
  useEffect(() => {
    const on = () => setS(state)
    addEventListener('sh-sync', on)
    on()
    return () => removeEventListener('sh-sync', on)
  }, [])
  return s
}
/** Runs f when a sync changed local data (list screens reload; editors do not, so typing is safe). */
export function useSynced(f: () => void) {
  useEffect(() => {
    addEventListener('synced', f)
    return () => removeEventListener('synced', f)
  }, [])
}

type Cursor = { t: string; id: string }
let running = false

async function run() {
  const c = await getClient()
  if (!(await c.auth.getSession()).data.session) throw new Error('Session expired')
  let changed = false
  for (const table of TABLES) {
    // Push: dirty rows are marked clean only after the server accepted them.
    const dirty = await getDirty(table)
    for (let i = 0; i < dirty.length; i += 500) {
      const part = dirty.slice(i, i + 500)
      const { error } = await c.from(table).upsert(
        part.map((r) => ({ id: r.id, data: stripSync(r), updated_at: r.updatedAt ?? 0, deleted: !!r.deleted })),
        { onConflict: 'user_id,id' },
      )
      if (error) throw error
      await markClean(table, part)
    }
    // Pull: rows after the cursor, ordered by (server_updated_at, id) so rows sharing a timestamp are not skipped.
    const key = 'syncCursor:' + table
    let cur = await getMeta<Cursor>(key)
    for (;;) {
      let q = c.from(table).select('id,data,updated_at,deleted,server_updated_at').order('server_updated_at').order('id').limit(PAGE)
      if (cur) q = q.or(`server_updated_at.gt."${cur.t}",and(server_updated_at.eq."${cur.t}",id.gt."${cur.id}")`)
      const { data, error } = await q
      if (error) throw error
      if (!data.length) break
      if (await applyCloud(table, data)) changed = true
      const last = data[data.length - 1]
      cur = { t: last.server_updated_at, id: last.id }
      await setMeta(key, cur)
      if (data.length < PAGE) break
    }
  }
  if (changed) dispatchEvent(new Event('synced'))
}

/** One sync at a time; does nothing when signed out. */
export async function syncNow() {
  if (!emailNow() || running) return
  running = true
  setState({ status: 'syncing' })
  try {
    if (!navigator.onLine) throw new Error('offline')
    await run()
    const lastOk = Date.now()
    await setMeta('syncLastOk', lastOk)
    setState({ status: 'idle', lastOk, error: undefined })
  } catch (e: any) {
    setState({ status: navigator.onLine ? 'error' : 'offline', error: String(e?.message ?? e) })
  } finally {
    running = false
    setState({ pending: await countDirty().catch(() => state.pending) })
  }
}

/** Call once at startup: syncs on open, on foreground, when back online, after sign-in and shortly after any local write. */
export function startSync() {
  if (!syncEnabled) return
  let timer: ReturnType<typeof setTimeout>
  const soon = () => (clearTimeout(timer), (timer = setTimeout(syncNow, DELAY)))
  const now = () => void syncNow()
  addEventListener('sh-write', soon)
  addEventListener('online', now)
  addEventListener('sh-auth', now)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && now())
  getMeta<number>('syncLastOk').then((lastOk) => setState({ lastOk }))
  now()
}
