import { useEffect, useState } from 'preact/hooks'
import type { SupabaseClient } from '@supabase/supabase-js'
import { applyCloud, applyCloudPhotos, countDirty, getDirty, getDirtyPhotos, getMeta, getPhotoRec, markClean, markPhotoClean, setMeta } from './db.ts'
import { errText, isNotFound, photoPull, stripSync } from './logic.ts'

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
  setState({ status: 'idle', pending: 0, error: undefined })
  changed()
  await (await getClient()).auth.signOut({ scope: 'local' }).catch(() => {})
}

// ---- Background sync engine (T16) ----
// The workout in progress ("active") is never read or written.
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

/** Pull: rows after the cursor, ordered by (server_updated_at, id) so rows sharing a timestamp are not skipped. */
async function pull(c: SupabaseClient, table: string, apply: (rows: any[]) => Promise<boolean>) {
  const key = 'syncCursor:' + table
  let cur = await getMeta<Cursor>(key)
  let changed = false
  for (;;) {
    let q = c.from(table).select('id,data,updated_at,deleted,server_updated_at').order('server_updated_at').order('id').limit(PAGE)
    if (cur) q = q.or(`server_updated_at.gt."${cur.t}",and(server_updated_at.eq."${cur.t}",id.gt."${cur.id}")`)
    const { data, error } = await q
    if (error) throw error
    if (!data.length) break
    if (await apply(data)) changed = true
    const last = data[data.length - 1]
    cur = { t: last.server_updated_at, id: last.id }
    await setMeta(key, cur)
    if (data.length < PAGE) break
  }
  return changed
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as string)
    r.onerror = () => no(r.error)
    r.readAsDataURL(new Blob([b], { type: 'image/jpeg' }))
  })

// Photos (T18): the image lives in Storage at <user id>/<exercise id>.jpg, the `photos` row holds the path.
// Pulled BEFORE pushed: the object path is fixed and Storage has no updated_at guard, so a local photo is
// uploaded only once newer cloud rows have been applied (and an older one then is no longer dirty).
// ponytail: two devices pushing the same exercise within the same second can still race on the object;
// add the updatedAt to the path if that ever matters.
async function syncPhotos(c: SupabaseClient, user: string) {
  const bucket = c.storage.from('photos')
  const changed = await pull(c, 'photos', async (data) => {
    const rows = []
    for (const r of data) {
      const act = photoPull(await getPhotoRec(r.id), { updatedAt: r.updated_at, deleted: r.deleted })
      if (act === 'keep' || act === 'same') continue
      let dataUrl = ''
      if (act === 'download') {
        const { data: blob, error } = await bucket.download(r.data.path)
        // A row whose image is gone from Storage is skipped (cursor moves on), not fatal: other rows and the push still run.
        // Any other error (network) fails the sync before the push, so it is retried and no older local photo overwrites a newer object.
        if (error && isNotFound(error)) {
          console.warn('photo sync: image missing in Storage, skipped', r.id, r.data?.path)
          continue
        }
        if (error) throw error
        dataUrl = await toDataUrl(blob)
      }
      rows.push({ id: r.id, updatedAt: r.updated_at, deleted: r.deleted, dataUrl })
    }
    return applyCloudPhotos(rows)
  })
  // Push: object first, then the row; marked clean only after both. Each photo on its own: one the bucket
  // rejects (only image/jpeg <= 512 KB) stays dirty locally and the others still upload; the sync then reports it.
  const failed: string[] = []
  for (const p of await getDirtyPhotos()) {
    const path = `${user}/${p.id}.jpg`
    try {
      if (!p.deleted) {
        const { error } = await bucket.upload(path, await (await fetch(p.dataUrl)).blob(), { upsert: true, contentType: 'image/jpeg' })
        if (error) throw error
      }
      const { error } = await c.from('photos').upsert(
        { id: p.id, data: { path }, updated_at: p.updatedAt ?? 0, deleted: !!p.deleted },
        { onConflict: 'user_id,id' },
      )
      if (error) throw error
      if (p.deleted) {
        const { error } = await bucket.remove([path])
        if (error) throw error
      }
      await markPhotoClean(p.id, p.updatedAt)
    } catch (e) {
      console.warn('photo sync: upload failed, kept locally', p.id, e)
      failed.push(errText(e))
    }
  }
  if (failed.length) throw new Error(`${failed.length} photo${failed.length > 1 ? 's' : ''} not uploaded: ${failed[0]}`)
  return changed
}

async function run() {
  const c = await getClient()
  const session = (await c.auth.getSession()).data.session
  if (!session) throw new Error('Session expired')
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
    if (await pull(c, table, (data) => applyCloud(table, data))) changed = true
  }
  if (await syncPhotos(c, session.user.id)) changed = true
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
    setState({ status: navigator.onLine ? 'error' : 'offline', error: errText(e) })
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
  addEventListener('offline', () => !running && emailNow() && setState({ status: 'offline' }))
  addEventListener('sh-auth', now)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && now())
  getMeta<number>('syncLastOk').then((lastOk) => setState({ lastOk }))
  now()
}
