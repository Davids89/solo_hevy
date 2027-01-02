import { useEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { readMeasure, type Block } from './logic.ts'

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  dashboard: 'M4 4h16v6H4zM12 4v6M4 14h8v6H4zM15 14h5v6h-5z', // the screen's own layout
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1-2-2V4h-4v2L9 7 7 6 5 10l2 1v2l-2 1 2 4 2-1 2 2v2h4v-2l2-2 2 1 2-4-2-1z',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-up': 'M6 15l6-6 6 6',
  'chevron-left': 'M15 6l-6 6 6 6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 12l5 5 9-10',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6',
  // sync status (T19)
  cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4 4 0 0 1 17 18z',
  'cloud-check': 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4 4 0 0 1 17 18zM9 13l2 2 4-4',
  'cloud-slash': 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4 4 0 0 1 17 18zM3 3l18 18',
  'cloud-off': 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 12 4M18 9.5A4 4 0 0 1 17 18H9M3 3l18 18',
  'cloud-alert': 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4 4 0 0 1 17 18zM12 9v4M12 15.5v.5',
  sync: 'M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5M6 3v4h4M18 21v-4h-4',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Large title (tabs, optional right action) or, with `left`, a 3-slot bar. */
export function Header({ title, left, right }: { title: string; left?: ComponentChildren; right?: ComponentChildren }) {
  return (
    <div class={'hdr' + (left ? ' bar3' : '')}>
      {left}
      <h1>{title}</h1>
      {right}
    </div>
  )
}

/** onFocus for kg / reps: select the value so typing replaces it ("60" over "60" stays "60"). */
export const selectAll = (e: { currentTarget: HTMLInputElement }) => e.currentTarget.select()

type BtnProps = { onClick?: () => void; disabled?: boolean }

export function RoundButton({ label, icon, ...p }: BtnProps & { label: string; icon: IconName }) {
  return <button class="round" aria-label={label} {...p}><Icon name={icon} /></button>
}

export function PillAction({ children, ...p }: BtnProps & { children: ComponentChildren }) {
  return <button class="pill" {...p}>{children}</button>
}

export function StatBlock({ label, value }: { label: string; value: string | number }) {
  return <span class="stat"><small>{label}</small><b>{value}</b></span>
}

/** Description, time and rests of a block, as text. `count` = its exercises: with one there is no rest between exercises. */
export function BlockInfo({ block: b, count }: { block: Block; count: number }) {
  return (
    <>
      {b.description && <p class="bdesc">{b.description}</p>}
      {!!b.minutes && <div class="dim">Time: {b.minutes} min</div>}
      {count > 1 && !!b.rest && <div class="dim">Rest between exercises: {b.rest} s</div>}
      {!!b.roundRest && <div class="dim">Rest between rounds: {b.roundRest} s</div>}
    </>
  )
}

export function EmptyState({ title, text, action }: { title: string; text: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div class="empty">
      <Icon name="dumbbell" size={40} />
      <h2>{title}</h2>
      <p>{text}</p>
      {action && <button class="pri" onClick={action.onClick}>{action.label}</button>}
    </div>
  )
}

type FieldProps = {
  id: string; label: string; value: string; mode: 'numeric' | 'decimal'; help?: ComponentChildren; err?: string; disabled?: boolean
  onInput: (v: string) => void; onBlur?: () => void
}
/** Label, underline input and, under it, its help or its error. */
export function Field({ id, label, value, mode, help, err, disabled, onInput, onBlur }: FieldProps) {
  return (
    <div class="field">
      <label for={id}>{label}</label>
      <input id={id} inputMode={mode} placeholder="Optional" autocomplete="off" value={value} disabled={disabled} onFocus={selectAll}
        aria-invalid={err ? true : undefined} aria-describedby={err || help ? `${id}-d` : undefined}
        onInput={(e) => onInput(e.currentTarget.value)} onBlur={onBlur} />
      {err ? <p class="err" role="alert" id={`${id}-d`} key="err">{err}</p> : help && <p id={`${id}-d`} key="help">{help}</p>}
    </div>
  )
}

/** True if both can be saved; if not, focus goes to the first wrong one. */
export function measuresValid(typed: { kcal: string; km: string }): boolean {
  const wrong = (['kcal', 'km'] as const).find((k) => readMeasure(k, typed[k]) === null)
  if (wrong) document.getElementById(wrong)?.focus()
  return !wrong
}

/** Card with the kcal and km of a workout (Finish and workout detail). `check` = show errors. */
export function WatchFields({ kcal, km, check, disabled, kcalHelp, onEdit }: { kcal: string; km: string; check: boolean; disabled?: boolean; kcalHelp?: ComponentChildren; onEdit: (p: { kcal?: string; km?: string }) => void }) {
  const err = (k: 'kcal' | 'km', v: string, text: string) => (check && readMeasure(k, v) === null ? text : undefined)
  return (
    <div class="card fields">
      <Field id="kcal" label="Kcal from my watch" mode="numeric" value={kcal} disabled={disabled} help={kcalHelp} err={err('kcal', kcal, 'Enter 1 to 5000')} onInput={(v) => onEdit({ kcal: v })} />
      <Field id="km" label="Distance (km)" mode="decimal" value={km} disabled={disabled} err={err('km', km, 'Up to 300, at most 2 decimals')} onInput={(v) => onEdit({ km: v })} />
    </div>
  )
}

const EXIT_MS = 120

/** Stays true for EXIT_MS after `open` turns false, so the exit animation can play before unmount. */
function useExit(open: boolean) {
  const [shown, setShown] = useState(open)
  useEffect(() => {
    if (open) return setShown(true)
    const t = setTimeout(() => setShown(false), EXIT_MS)
    return () => clearTimeout(t)
  }, [open])
  return open || shown
}

export type MenuItem = { label: string; onClick: () => void; danger?: boolean }

/** Kebab button + list of actions. Escape / tap outside / Tab away closes; focus returns to the kebab on Escape and on pick. */
export function Menu({ label = 'More', text, items }: { label?: string; text?: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false)
  const shown = useExit(open)
  const root = useRef<HTMLDivElement>(null)
  const kebab = useRef<HTMLButtonElement>(null)
  const [up, setUp] = useState(false)
  useEffect(() => {
    if (!open) return
    // open upwards when the list would spill past the dialog (or window) bottom or under a bottom bar, if there is more room above
    const r = root.current!.querySelector('ul')!.getBoundingClientRect()
    // the desktop sidebar is not below the list, so it doesn't count; a sheet covers the bars
    const bars = root.current!.closest('.sheet') ? [] : [...document.querySelectorAll('nav, .minibar')].map((n) => n.getBoundingClientRect()).filter((b) => b.left < r.right && b.right > r.left)
    const limit = Math.min(innerHeight, ...bars.map((b) => b.top), (matchMedia('(min-width:900px)').matches && root.current?.closest('.sheet-in')?.getBoundingClientRect().bottom) || innerHeight)
    if (r.bottom > limit && root.current!.getBoundingClientRect().top > limit - r.top) setUp(true)
    const close = (ev: Event) => { if (!root.current?.contains(ev.target as Node)) shut() }
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [open])
  useEffect(() => { if (!shown) setUp(false) }, [shown])
  const shut = () => { setOpen(false); kebab.current?.focus() }
  return (
    <div
      class="menu"
      ref={root}
      onKeyDown={(ev) => { if (ev.key === 'Escape' && open) { ev.stopPropagation(); shut() } }}
      onFocusOut={(ev) => { if (open && !root.current?.contains(ev.relatedTarget as Node | null)) setOpen(false) }}
    >
      <button ref={kebab} class={text ? 'wnum' : 'round'} aria-label={label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>{text ?? <Icon name="more" />}</button>
      {shown && (
        <ul class={(up ? 'up' : '') + (open ? '' : ' closing')}>
          {items.map((it) => (
            <li key={it.label}><button class={it.danger ? 'bad' : undefined} onClick={() => { shut(); it.onClick() }}>{it.label}</button></li>
          ))}
        </ul>
      )}
    </div>
  )
}

const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])'

// Last control focused outside any sheet: the opener, even when the screen unmounts before the sheet renders (routes load data async).
let lastOutside: HTMLElement | null = null
addEventListener('focusin', (ev) => { const t = ev.target as HTMLElement; if (!t.closest?.('.sheet')) lastOutside = t })

/** Full-screen layer above tab bar and banners (a centred modal over a backdrop on desktop). Modal: background inert, Tab trapped, Escape / backdrop click = onClose, focus returns to the opener. */
export function Sheet({ children, label, onClose }: { children: ComponentChildren; label: string; onClose?: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const opener = useRef(document.activeElement !== document.body ? (document.activeElement as HTMLElement) : lastOutside)
  const downOnBackdrop = useRef(false)
  useEffect(() => {
    const el = root.current!
    const live = el.parentElement!
    // scroll of backdrop (mobile) and dialog (desktop), read live: the node is already detached in the cleanup
    const pos = [0, 0]
    const keep = () => { pos[0] = live.scrollTop; pos[1] = el.scrollTop }
    live.addEventListener('scroll', keep, true)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // title = first heading, so the dialog is named by what the user sees
    const h = el.querySelector('h1')
    if (h) { h.id ||= 'sheet-title-' + Math.random().toString(36).slice(2); el.setAttribute('aria-labelledby', h.id) }
    // everything outside the dialog becomes inert (siblings of the dialog and of each ancestor)
    const made: Element[] = []
    for (let n: Element = el; n.parentElement; n = n.parentElement) {
      for (const sib of n.parentElement.children) if (sib !== n && !sib.hasAttribute('inert') && sib.tagName !== 'SCRIPT') { sib.setAttribute('inert', ''); made.push(sib) }
    }
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true })
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') return close.current?.()
      if (ev.key !== 'Tab') return
      const f = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null)
      const first = f[0], last = f[f.length - 1]
      if (!first) return ev.preventDefault()
      const a = document.activeElement
      if (ev.shiftKey && (a === first || a === el)) { ev.preventDefault(); last.focus() }
      else if (!ev.shiftKey && a === last) { ev.preventDefault(); first.focus() }
    }
    addEventListener('keydown', key)
    return () => {
      // exit animation: the real sheet is removed with its screen, so leave a dead, inert copy that fades out
      const ghost = live.cloneNode(true) as HTMLElement
      ghost.classList.add('leaving')
      ghost.setAttribute('inert', '')
      ghost.setAttribute('aria-hidden', 'true')
      ghost.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
      document.body.append(ghost)
      // keep the scroll position, or a scrolled sheet jumps to its top while fading
      ghost.scrollTop = pos[0]
      ghost.firstElementChild!.scrollTop = pos[1]
      setTimeout(() => ghost.remove(), EXIT_MS)
      document.body.style.overflow = prev
      removeEventListener('keydown', key)
      made.forEach((m) => m.removeAttribute('inert'))
      const o = opener.current
      if (o?.isConnected) o.focus({ preventScroll: true })
      else if (o) setTimeout(() => {
        // opener was remounted by a route change: a same-named control, else main. Not a field: "Set 1 reps" also exists on other screens, and a stray focus defeats select-on-focus
        if (document.activeElement && document.activeElement !== document.body) return
        const same = o.matches('input, select') ? null : [...document.querySelectorAll<HTMLElement>(o.tagName)].find((x) => x.getAttribute('aria-label') === o.getAttribute('aria-label') && x.textContent === o.textContent)
        ;(same ?? document.getElementById('main'))?.focus({ preventScroll: true })
      }, 50)
    }
  }, [])
  return (
    <div
      class="sheet"
      onPointerDown={(ev) => { downOnBackdrop.current = ev.target === ev.currentTarget }}
      onClick={(ev) => { if (downOnBackdrop.current && ev.target === ev.currentTarget) close.current?.() }}
    >
      <div class="sheet-in" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
    </div>
  )
}

const REVEAL = 88

/** Row that slides left to reveal a red Delete. Needs a clear horizontal move (so vertical scroll never triggers it); tapping elsewhere closes it. */
export function SwipeRow({ children, onDelete, class: cls = '' }: { children: ComponentChildren; onDelete: () => void; class?: string }) {
  const [open, setOpen] = useState(false)
  const [dx, setDx] = useState<number>()
  const root = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number; from: number; id: number; drag: boolean } | undefined>(undefined)
  useEffect(() => {
    if (!open) return
    const close = (ev: Event) => { if (!root.current?.contains(ev.target as Node)) setOpen(false) }
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [open])
  const base = open ? -REVEAL : 0
  const x = dx ?? base
  return (
    <div class="swipe" ref={root}>
      <button class="swipe-del" tabIndex={open ? 0 : -1} aria-hidden={!open} onClick={() => { setOpen(false); setDx(undefined); onDelete() }}>Delete</button>
      <div
        class={`swipe-in ${cls} ${dx === undefined ? 'settle' : ''}`}
        style={{ transform: `translateX(${x}px)` }}
        onPointerDown={(ev) => { if (start.current) return; start.current = { x: ev.clientX, y: ev.clientY, from: base, id: ev.pointerId, drag: false } }}
        onPointerMove={(ev) => {
          const s = start.current
          if (!s || s.id !== ev.pointerId) return
          const mx = ev.clientX - s.x
          if (!s.drag) {
            // ponytail: 12px and clearly more horizontal than vertical; tune if it feels twitchy
            if (Math.abs(mx) < 12 || Math.abs(mx) < 2 * Math.abs(ev.clientY - s.y)) return
            s.drag = true
            ev.currentTarget.setPointerCapture(s.id)
          }
          setDx(Math.max(-REVEAL, Math.min(0, s.from + mx)))
        }}
        onPointerUp={(ev) => {
          const s = start.current
          if (s && s.id !== ev.pointerId) return
          start.current = undefined
          if (s?.drag && dx !== undefined) setOpen(dx < -REVEAL / 2)
          setDx(undefined)
        }}
        onPointerLeave={() => { if (!start.current?.drag) start.current = undefined }}
        onPointerCancel={() => { start.current = undefined; setDx(undefined) }}
      >
        {children}
      </div>
    </div>
  )
}
