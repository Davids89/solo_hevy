import { useEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import { readMeasure, type Block } from './logic.ts'

const PATHS = {
  home: 'M12 2L2 11h3v11h5v-7h4v7h5V11h3z',
  dumbbell: 'M1 10h2V7h3V4h3v7h6V4h3v3h3v3h2v4h-2v3h-3v3h-3v-7H9v7H6v-3H3v-3H1z',
  person: 'M9 2h6l2 2v4l-2 2H9L7 8V4zM3 22v-5l5-5h8l5 5v5z',
  dashboard: 'M3 12h5v9H3zM9.5 3h5v18h-5zM16 8h5v13h-5z',
  plus: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  close: 'M5.5 3L12 9.5 18.5 3 21 5.5 14.5 12l6.5 6.5-2.5 2.5-6.5-6.5L5.5 21 3 18.5 9.5 12 3 5.5z',
  search: 'M7 2h6l5 5v6l-5 5H7l-5-5V7zM8.500 5.500l-3 3v3l3 3h3l3-3v-3l-3-3zM14 17l3-3 6 6-3 3z',
  gear: 'M9.9 4.3L10.3 1.1L13.7 1.1L14.1 4.3L16.0 5.1L18.5 3.1L20.9 5.5L18.9 8.0L19.7 9.9L22.9 10.3L22.9 13.7L19.7 14.1L18.9 16.0L20.9 18.5L18.5 20.9L16.0 18.9L14.1 19.7L13.7 22.9L10.3 22.9L9.9 19.7L8.0 18.9L5.5 20.9L3.1 18.5L5.1 16.0L4.3 14.1L1.1 13.7L1.1 10.3L4.3 9.9L5.1 8.0L3.1 5.5L5.5 3.1L8.0 5.1zM10 8.5h4l1.5 1.5v4L14 15.5h-4L8.5 14v-4z',
  'chevron-down': 'M2 8.500l3-3 7 7 7-7 3 3-10 10z',
  'chevron-up': 'M2 15.500l10-10 10 10-3 3-7-7-7 7z',
  'chevron-left': 'M15.500 2l3 3-7 7 7 7-3 3-10-10z',
  trash: 'M9 2h6v3h6v3H3V5h6zM5 10h14l-1 12H6z',
  check: 'M2.500 12.500l3-3 4 4 9-9 3 3-12 12z',
  more: 'M3 10h4v4H3zM10 10h4v4h-4zM17 10h4v4h-4z',
  clipboard: 'M8 2h8v3h4v17H4V5h4zM7 11v2h10v-2zM7 16v2h10v-2z',
  // sync status (T19): the sign inside the cloud changes
  cloud: 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800z',
  'cloud-check': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM7.300 13.600l1.900-1.900 2 2 4.400-4.400 1.900 1.900-6.300 6.300z',
  'cloud-slash': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM7 12h10v3H7z',
  'cloud-off': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM9.900 9.800L12 11.900l2.100-2.100 2.100 2.100-2.100 2.100 2.100 2.100-2.100 2.100-2.100-2.100-2.100 2.100-2.100-2.100L9.900 14l-2.100-2.100z',
  'cloud-alert': 'M6.5 20C3.5 20 1 17.6 1 14.6c0-2.8 2.1-5.1 4.8-5.4C6.7 6.1 9.5 4 12.8 4c3.8 0 6.9 2.9 7.2 6.6 1.800.7 3 2.5 3 4.6 0 2.700-2.1 4.800-4.8 4.800zM10.600 7.500h2.800v6.500h-2.800zM10.600 15.300h2.800V18h-2.800z',
  sync: 'M12 3a9 9 0 0 1 7 3.300V3h3v9h-9V9h4.200A5.500 5.500 0 0 0 6.800 10H3.200A9 9 0 0 1 12 3zM12 21a9 9 0 0 1-7-3.300V21H2v-9h9v3H6.800a5.500 5.500 0 0 0 10.400-1h3.600A9 9 0 0 1 12 21z',
}
export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

/** Logo and name as text; the link or box around it sets the type. Mark: docs/designs/brand/mark.svg. */
export function Brand() {
  return (
    <>
      <svg class="brandmark" viewBox="4 8 92 80" fill="currentColor" aria-hidden="true">
        <circle cx="50" cy="21" r="8.5" />
        <path d="M50 31L38 32 31 30.5 25 33 20.5 29.5 21 25 24 22.5 22.5 13 11.5 13.5 11.5 23 7.5 38 11 45.5 25 45.5 33 43 39 53 41.5 62H58.5L61 53 67 43 75 45.5 89 45.5 92.5 38 88.5 23 88.5 13.5 77.5 13 76 22.5 79 25 79.5 29.5 75 33 69 30.5 62 32Z" />
        <path d="M41.5 61.5h17L60.5 69.5h-8L50 65.5l-2.5 4h-8z" />
        <path d="M42.8 68.5h3.4l-.5 14h-3.4zM53.8 68.5h3.4l.5 14h-3.4z" />
        <path d="M37.8 81h7.9v3.5h-7.9zM54.3 81h7.9v3.5h-7.9z" />
      </svg>
      <span>Legs Tomorrow</span>
    </>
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

export function PillAction({ children, class: cls, ...p }: BtnProps & { children: ComponentChildren; class?: 'ghost' | 'line' }) {
  return <button class={'pill' + (cls ? ` ${cls}` : '')} {...p}>{children}</button>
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
