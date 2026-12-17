import { useEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'

const PATHS = {
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM21 21l-5-5',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12l2-1-2-4-2 1-2-2V4h-4v2L9 7 7 6 5 10l2 1v2l-2 1 2 4 2-1 2 2v2h4v-2l2-2 2 1 2-4-2-1z',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-up': 'M6 15l6-6 6 6',
  'chevron-left': 'M15 6l-6 6 6 6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  check: 'M5 12l5 5 9-10',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  clipboard: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h6',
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

/** Kebab button + list of actions. Escape / tap outside / Tab away closes; focus returns to the kebab on Escape and on pick. */
export function Menu({ label = 'More', text, items }: { label?: string; text?: string; items: { label: string; onClick: () => void }[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const kebab = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (ev: Event) => { if (!root.current?.contains(ev.target as Node)) shut() }
    addEventListener('pointerdown', close)
    return () => removeEventListener('pointerdown', close)
  }, [open])
  const shut = () => { setOpen(false); kebab.current?.focus() }
  return (
    <div
      class="menu"
      ref={root}
      onKeyDown={(ev) => { if (ev.key === 'Escape' && open) { ev.stopPropagation(); shut() } }}
      onFocusOut={(ev) => { if (open && !root.current?.contains(ev.relatedTarget as Node | null)) setOpen(false) }}
    >
      <button ref={kebab} class={text ? 'wnum' : 'round'} aria-label={label} aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)}>{text ?? <Icon name="more" />}</button>
      {open && (
        <ul>
          {items.map((it) => (
            <li key={it.label}><button onClick={() => { shut(); it.onClick() }}>{it.label}</button></li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Full-screen layer above tab bar and banners; page behind does not scroll. */
export function Sheet({ children, label, onClose }: { children: ComponentChildren; label: string; onClose?: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (!root.current?.contains(document.activeElement)) root.current?.focus({ preventScroll: true })
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') close.current?.() }
    addEventListener('keydown', esc)
    return () => { document.body.style.overflow = prev; removeEventListener('keydown', esc) }
  }, [])
  return <div class="sheet" ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label}>{children}</div>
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
