import { useEffect, useState } from 'preact/hooks'
import { dbp, exportData, getMeta, replaceAll, setMeta } from './db.ts'
import { CREDITS } from './credits.ts'
import { dateStr, readMeasure, validateBackup } from './logic.ts'
import { Account } from './login.tsx'
import { Field, Header, RoundButton } from './ui.tsx'

const aborted = (e: any) => e?.name === 'AbortError'

/** Body weight of this device (meta `bodyKg`, never synced), saved on leaving the field. */
function Body() {
  const [saved, setSaved] = useState<number>()
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  useEffect(() => {
    getMeta<number>('bodyKg').then((kg) => { setSaved(kg); setText(String(kg ?? '')) })
  }, [])
  async function save() {
    const kg = readMeasure('bodyKg', text)
    setBad(kg === null)
    if (kg === null || kg === saved) return
    await setMeta('bodyKg', kg)
    setSaved(kg)
  }
  return (
    <div class="card">
      <h2>Body</h2>
      <Field id="body-kg" label="Body weight (kg)" mode="decimal" value={text} onInput={setText} onBlur={save}
        help="Used to estimate calories. Stays on this device and in your backup."
        err={bad ? `Enter 30 to 300, at most 1 decimal.${saved ? ` Still using ${saved} kg.` : ''}` : undefined} />
    </div>
  )
}

export function Settings() {
  const [imports, setImports] = useState(0)
  const [last, setLast] = useState<number>()
  const [storage, setStorage] = useState('')
  const [files, setFiles] = useState<{ json: File; text: File } | null>(null)
  const [msg, setMsg] = useState('')

  async function refresh() {
    setLast(await getMeta<number>('lastBackupAt'))
    const persisted = await navigator.storage?.persisted?.()
    const est = await navigator.storage?.estimate?.()
    setStorage(`Persistent storage: ${persisted ? 'yes' : 'no'} (asked: ${(await getMeta('persistAsked')) ? 'yes' : 'not yet'}, granted: ${String(await getMeta('persisted'))}). Used ${((est?.usage ?? 0) / 1e6).toFixed(1)} MB of ${((est?.quota ?? 0) / 1e6).toFixed(0)} MB. Not guaranteed: export backups.`)
  }
  useEffect(() => void refresh(), [])

  async function build() {
    const json = JSON.stringify(await exportData())
    const name = `legs-tomorrow-${dateStr(Date.now())}.json`
    setFiles({ json: new File([json], name, { type: 'application/json' }), text: new File([json], name, { type: 'text/plain' }) })
    setMsg('')
  }

  // No await before the first share(): iOS needs the tap's user activation.
  function save() {
    if (!files) return
    const share = (f: File) => (navigator.canShare?.({ files: [f] }) ? navigator.share({ files: [f] }) : Promise.reject(new Error('no share')))
    share(files.json)
      .catch((e) => (aborted(e) ? Promise.reject(e) : share(files.text)))
      .catch((e) => {
        if (aborted(e)) return Promise.reject(e)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(files.json)
        a.download = files.json.name
        a.click()
      })
      .then(async () => {
        await setMeta('lastBackupAt', Date.now())
        setFiles(null)
        setMsg('Backup saved.')
        refresh()
      })
      .catch(() => {}) // cancelled by the user: not a backup
  }

  async function onImport(ev: Event) {
    const input = ev.currentTarget as HTMLInputElement
    const f = input.files?.[0]
    input.value = ''
    if (!f) return
    try {
      const b = validateBackup(await f.text())
      if (!confirm(`This REPLACES all current data with the backup (${b.workouts.length} workouts, ${b.routines.length} routines, ${b.exercises.length} exercises). Continue?`)) return
      await replaceAll(b)
      setImports(imports + 1) // reads the body weight again
      setMsg('Import done.')
    } catch (e: any) {
      setMsg(`Import failed, nothing changed: ${e.message}`)
    }
  }

  return (
    <>
      <Header title="Settings" left={<RoundButton label="Back" icon="chevron-left" onClick={() => (location.hash = '#/profile')} />} />
      <Account />
      <Body key={imports} />
      <div class="card">
        <h2>Backup</h2>
        <p class="dim">Last export: {last ? new Date(last).toLocaleString() : 'never'}</p>
        <div class="bar">
          <button onClick={build}>Export</button>
          {files && <button class="pri" onClick={save}>Save {files.json.name}</button>}
        </div>
        <p class="dim">Import replaces all current data.</p>
        <input type="file" accept=".json,application/json" onChange={onImport} />
        {msg && <p class={msg.includes('failed') ? 'err' : ''}>{msg}</p>}
      </div>
      <div class="card">
        <h2>Storage</h2>
        <p class="dim">{storage}</p>
      </div>
      <div class="card">
        <h2>Image credits</h2>
        <p class="dim">Exercise images from wger.de unless another site is named, adapted and shared under the same license.</p>
        {CREDITS.map((c) => (
          <p class="dim" key={c.id}>
            {c.name}: {c.author}{c.site && <> (<a href={c.site}>{new URL(c.site).host}</a>)</>}, <a href={c.licenseUrl}>{c.license}</a>, <a href={c.source}>source</a>, {c.changes ?? 'resized'}
          </p>
        ))}
      </div>
    </>
  )
}
