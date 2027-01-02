import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { readDashboard } from './db.ts'
import { counter, dashboard, fmtDuration, fmtNum, type Dashboard as Data, type Fact } from './logic.ts'
import { EmptyState, Header } from './ui.tsx'
import { useSynced } from './sync.ts'

// Look, motion and texts: docs/designs/dashboard-spec.md. Numbers: dashboard() in logic.ts.

// ---- Formats. Numbers use the device's separators; dates are in English, as fmtDay.
const fmt = (v: number, max?: number, min?: number) => fmtNum(v, max, min)
const date = (t: number, o: Intl.DateTimeFormatOptions) => new Date(t).toLocaleDateString('en-GB', o)
const dayMonth = (t: number) => date(t, { day: 'numeric', month: 'short' })
const range = (a: number, b: number) => (new Date(a).getMonth() === new Date(b).getMonth() ? `${new Date(a).getDate()}–${dayMonth(b)}` : `${dayMonth(a)} – ${dayMonth(b)}`)
const letter = (t: number) => date(t, { weekday: 'narrow' })
const plural = (n: number, word: string) => `${fmt(n)} ${word}${n === 1 ? '' : 's'}`
const time = (min: number) => fmtDuration(min * 6e4)
/** Weekday name, Monday = 0 (5 Jan 2026 was a Monday). */
const weekdayName = (i: number, weekday: 'short' | 'long') => new Date(2026, 0, 5 + i).toLocaleDateString('en-GB', { weekday })

// ---- Motion: one clock per row, every mark and number is a function of its time.
const clamp = (p: number) => Math.max(0, Math.min(1, p))
/** Progress 0-1 at time t of something that starts at `delay`, with the one curve of the screen. */
const at = (t: number, delay: number, ms: number) => 1 - (1 - clamp((t - delay) / ms)) ** 3
const ROW_START = [0, 350, 700] // earliest start of each row, ms after the data is read
type Row = { el: Element; end: number; paint: ((t: number) => void)[]; start?: number; done?: boolean }
type Track = (end: number, paint: (t: number) => void) => void

/** Plays the rows, each one from when it is on screen. Returns the function that stops everything. */
function play(rows: Row[]) {
  const t0 = performance.now()
  let raf = 0
  for (const r of rows) for (const f of r.paint) f(0)
  const tick = (now: number) => {
    let busy = false
    for (const r of rows) {
      if (r.start === undefined || r.done) continue
      const t = Math.max(0, now - r.start)
      for (const f of r.paint) f(t)
      if (t >= r.end) r.done = true
      else busy = true
    }
    raf = busy ? requestAnimationFrame(tick) : 0
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const i = rows.findIndex((r) => r.el === e.target)
      if (!e.isIntersecting || rows[i].start !== undefined) continue
      rows[i].start = Math.max(performance.now(), t0 + ROW_START[i])
      io.unobserve(e.target)
      raf ||= requestAnimationFrame(tick)
    }
  }, { rootMargin: '0px 0px -120px 0px' }) // its big number must be clear of the tab bar
  for (const r of rows) io.observe(r.el)
  return () => { cancelAnimationFrame(raf); io.disconnect() }
}

const all = <T extends HTMLElement = HTMLElement>(el: Element, sel: string) => [...el.querySelectorAll<T>(sel)]
const fade = (el: HTMLElement, p: number) => { el.style.opacity = String(p) }
/** Fades in while it moves dy px to its place. */
const pop = (el: HTMLElement, p: number, dy: number) => { fade(el, p); el.style.transform = p < 1 ? `translateY(${dy * (1 - p)}px)` : '' }
/** Slides the fill up inside its bar, with a white line on top that fades once it lands. */
function grow(bar: HTMLElement, t: number, delay: number, ms: number) {
  const fill = bar.firstElementChild as HTMLElement
  fill.style.transform = `translateY(${(1 - at(t, delay, ms)) * 100}%)`
  fade(fill.lastElementChild as HTMLElement, t <= delay ? 0 : 0.9 * (1 - clamp((t - delay - ms * 0.6) / 350)))
}
/** The live text of the counter `name` (see Num). */
const setter = (el: Element, name: string) => {
  const n = el.querySelector(`[data-n=${name}]`)
  return (text: string) => { if (n && n.textContent !== text) n.textContent = text }
}

/** A number that counts: its box has the size of the final text, and screen readers only get `sr`. The effect writes the live text. */
function Num({ n, final, sr, unit }: { n: string; final: string; sr?: string; unit?: ComponentChildren }) {
  return (
    <>
      <span class="num" aria-hidden="true">
        <span><span data-n={n} />{unit}</span>
        <span class="sz">{final}{unit}</span>
      </span>
      <span class="sr">{sr ?? final}</span>
    </>
  )
}
/** Bar as tall as its share v (0-1) of the plot. */
const Bar = ({ v, children }: { v: number; children?: ComponentChildren }) => <div class="dbar" style={{ '--v': v }}><i>{children}<u class="cap" /></i></div>

// ---- Row 1: streak, heaviest set, facts
const ELEPHANT_PATH = 'M8.5 1.5c1.9-1 4.4-.9 5.9.3 4.6-.2 8.1 2.5 8.1 7v3.4c0 .7.3 1.1.9 1.3-.9 1-2.5.5-2.5-1.1V11l-.5 6.5h-3.2l-.3-3.6h-4l-.3 3.6H9.4l-.5-5c-1.1-.4-2-1.1-2.6-2.1-.3 1.6-.2 3.5.4 5.3.3.9-.3 1.6-1.2 1.5-1.9-.3-3.2-3-3.4-6C1.8 5.5 4.5 1.8 8.5 1.5z'
const ELEPHANT_W = 20

/** Shapes for n elephants: one is 1, 5, 25 or 125 of them, the smallest that needs at most 30 shapes. */
function herdOf(n: number) {
  const per = [1, 5, 25].find((x) => n / x <= 30) ?? 125
  const shapes = Math.min(30, n / per)
  return { per, full: Math.floor(shapes), part: shapes % 1 > 0.05 ? shapes % 1 : 0 }
}
const Elephant = (p: { class?: string }) => <svg viewBox="0 0 24 18" {...p}><path d={ELEPHANT_PATH} /></svg>

function Streak({ m }: { m: Data }) {
  const label = m.streak === 1 ? 'week in a row' : 'weeks in a row'
  const best = m.streak > 0 && m.streak >= m.best ? 'Your best so far' : `Best: ${fmt(m.best)}`
  const last = m.weeks.length - 1
  const from = last + 1 - m.streak - (m.weeks[last] ? 0 : 1) // first column of the current streak
  return (
    <div class="streak">
      <p class={'big' + (m.streak > 99 ? ' long' : '')}><Num n="streak" final={fmt(m.streak)} sr={`${fmt(m.streak)} ${label}. ${best}.`} /></p>
      <h2 aria-hidden="true">{label}</h2>
      <p class="dim" aria-hidden="true">{best}</p>
      <div class="rackwrap">
        <div class="rack" style={{ '--max': Math.max(1, ...m.weeks) }} role="img" aria-label={`Workouts per week, last 13 weeks, oldest first: ${m.weeks.join(', ')}. The last one is this week.`}>
          {m.weeks.map((n, i) => (
            <div key={i} class={'wk' + (n ? (i >= from ? ' in' : '') : i === last ? ' open' : ' none')}>
              {Array.from({ length: n }, (_, j) => <b key={j} />)}
            </div>
          ))}
        </div>
        <div class="rackcap dim" aria-hidden="true"><span>13 weeks</span><span>now</span></div>
      </div>
    </div>
  )
}

function FactItem({ f }: { f: Fact }) {
  if (f.kind === 'lifted') {
    const herd = f.elephants ? herdOf(f.elephants) : undefined
    const kg = fmt(f.kg, 0), count = fmt(f.elephants ?? 0, 1, 1)
    return (
      <li>
        <span class="dim">Weight lifted</span>
        <span class="fv"><Num n="lifted" final={kg} sr={`${kg} kg`} unit=" kg" /></span>
        {herd && (
          <>
            <span class="herd" aria-hidden="true">
              {Array.from({ length: herd.full }, (_, i) => <span key={i}><Elephant /></span>)}
              {herd.part > 0 && <span class="part"><Elephant class="ghost" /><span style={{ width: `${herd.part * ELEPHANT_W}px` }}><Elephant /></span></span>}
            </span>
            <span class="dim"><Num n="elephants" final={count} sr={`${count} elephants`} unit=" elephants" />{herd.per > 1 && ` (1 shape = ${herd.per})`}</span>
          </>
        )}
      </li>
    )
  }
  if (f.kind === 'common') return <li><span class="dim">Most done</span><span class="fv">{f.name}</span><span class="dim">in {plural(f.workouts, 'workout')}</span></li>
  if (f.kind === 'day') return <li><span class="dim">Favourite day</span><span class="fv">{f.days.map((d) => weekdayName(d, f.days.length > 1 ? 'short' : 'long')).join(' and ')}</span></li>
  return <li><span class="dim">Different exercises</span><span class="fv">{fmt(f.exercises)}</span></li>
}

function Records({ m }: { m: Data }) {
  const h = m.heaviest
  const sameYear = h && new Date(h.date).getFullYear() === new Date(m.now).getFullYear()
  return (
    <div class="records">
      <p class="dim">Heaviest set, all time</p>
      {h ? (
        <>
          <p class={'kg' + (fmt(h.kg, 2).length > 5 ? ' long' : '')}><Num n="heavy" final={fmt(h.kg, 2)} sr={`${fmt(h.kg, 2)} kg`} unit={<><wbr /><small>kg</small></>} /></p>
          <p class="exname who">{h.name}</p>
          <p class="dim who">{dayMonth(h.date)}{!sameYear && ` ${new Date(h.date).getFullYear()}`}</p>
        </>
      ) : <p class="exname">No weights logged yet</p>}
      <div class="facts">
        <h3>Last 3 months</h3>
        {m.facts.length ? <ul role="list">{m.facts.map((f) => <FactItem key={f.kind} f={f} />)}</ul> : <p class="dim">No workouts in this time.</p>}
      </div>
    </div>
  )
}

function moveTop(m: Data, el: Element, track: Track) {
  const cols = all(el, '.wk')
  cols.forEach((c, i) => {
    const blocks = [...c.children] as HTMLElement[]
    blocks.forEach((b, j) => track(55 * i + 40 * j + 300, (t) => pop(b, at(t, 55 * i + 40 * j, 300), -10)))
    if (!blocks.length) track(55 * i + 300, (t) => fade(c, at(t, 55 * i, 300)))
  })
  // the number counts the weeks of the streak that have landed
  const lit = cols.flatMap((c, i) => (c.classList.contains('in') ? i : []))
  const streak = setter(el, 'streak')
  track(55 * 12 + 300, (t) => streak(fmt(lit.length ? Math.round((m.streak * lit.reduce((a, i) => a + at(t, 55 * i, 300), 0)) / lit.length) : m.streak)))

  const { heaviest } = m
  if (heaviest) {
    const heavy = setter(el, 'heavy'), text = counter(heaviest.kg, 2)
    track(1050, (t) => heavy(text(heaviest.kg * at(t, 150, 900))))
    for (const who of all(el, '.who')) track(1150, (t) => fade(who, at(t, 850, 300)))
  }
  all(el, '.facts li').forEach((li, k) => {
    const d = 350 + 220 * k
    track(d + 300, (t) => pop(li, at(t, d, 300), 6))
    const f = m.facts[k]
    if (f.kind !== 'lifted') return
    const kg = setter(li, 'lifted'), elephants = setter(li, 'elephants')
    track(d + 1100, (t) => {
      const p = at(t, d, 1100)
      kg(fmt(f.kg * p, 0))
      if (f.elephants) elephants(fmt(f.elephants * p, 1, 1))
    })
    if (!f.elephants) return
    // shape j lands when the count passes it: the curve, inverted
    const { elephants: n } = f, { per } = herdOf(n)
    all(li, '.herd > *').forEach((s, j) => {
      const when = d + 1100 * (1 - Math.cbrt(1 - (j * per) / n))
      track(when + 220, (t) => pop(s, at(t, when, 220), 5))
    })
  })
}

// ---- Row 2: this week
type Day = Data['week']['days'][number]
const known = (d: Day) => d.workouts > d.unknown
const dayClass = (d: Day) => 'col' + (d.when === 'past' ? '' : ` ${d.when}`)
const sayDays = (days: Day[], text: (d: Day) => string) => days.map((d) => `${date(d.date, { weekday: 'long' })}: ${d.when === 'future' ? 'not yet' : text(d)}`).join('; ')
const sayKcal = (d: Day) => {
  if (!d.workouts) return 'rest'
  if (!known(d)) return 'trained, no data'
  const source = !d.estimated ? 'from watch' : d.typed ? 'partly estimated' : 'estimated'
  return `${d.estimated ? 'about ' : ''}${fmt(d.kcal!)} kilocalories, ${source}${d.unknown ? `, ${plural(d.unknown, 'workout')} without data` : ''}`
}

function Kcal({ m }: { m: Data }) {
  const { week, hasBodyKg } = m
  if (!week.workouts) return <><p class="sum">0<small>kcal</small></p><p class="note2">No workouts yet this week.</p></>
  if (week.kcal === undefined) return (
    <>
      <p class="sum"><span aria-hidden="true">–</span><span class="sr">Unknown</span><small>kcal</small></p>
      {hasBodyKg ? <p class="note2">No calories for this week's workouts.</p>
        : <p class="note2">Calories are estimated from your body weight.<br /><a href="#/settings">Add it in Settings</a></p>}
    </>
  )
  const { days } = week
  const max = Math.max(1, ...days.map((d) => d.typed + d.est))
  return (
    <>
      <p class="sum">
        {week.estimated && <span aria-hidden="true">≈ </span>}
        <Num n="kcal" final={fmt(week.kcal)} sr={`${week.estimated ? 'about ' : ''}${fmt(week.kcal)} kilocalories`} unit={<small>kcal</small>} />
      </p>
      <div class="cols kc" role="img" aria-label={`Calories per day this week. ${sayDays(days, sayKcal)}.`}>
        {days.map((d) => (
          <div class={dayClass(d)} key={d.date}>
            <div class="slot">
              {known(d) && <span class="val">{d.estimated && '≈'}{fmt(d.kcal!)}</span>}
              {known(d) && d.kcal! > 0 && (
                <Bar v={d.kcal! / max}>
                  {d.est > 0 && <span class="seg est" style={{ flexGrow: d.est }} />}
                  {d.typed > 0 && <span class="seg" style={{ flexGrow: d.typed }} />}
                </Bar>
              )}
              {d.workouts > 0 && !known(d) && <div class="unk">?</div>}
            </div>
            <span class="day">{letter(d.date)}</span>
          </div>
        ))}
      </div>
      <div class="legend dim">
        {days.some((d) => d.typed) && <span><i class="seg" />From watch</span>}
        {week.estimated && <span><i class="seg est" />≈ Estimated</span>}
        {days.some((d) => d.workouts && !known(d)) && <span><i class="unk" aria-hidden="true">?</i>No data</span>}
      </div>
      {week.unknown > 0 && <p class="dim">{plural(week.unknown, 'workout')} not counted</p>}
      {week.unknown > 0 && !hasBodyKg && <p class="note2"><a href="#/settings">Add your body weight to estimate</a></p>}
    </>
  )
}

function Km({ week }: { week: Data['week'] }) {
  if (week.km === undefined) return <><p class="sum"><span aria-hidden="true">–</span><span class="sr">Unknown</span><small>km</small></p><p class="note2">No distance typed this week.</p></>
  const max = Math.max(...week.days.map((d) => d.km ?? 0))
  return (
    <>
      <p class="sum"><Num n="km" final={fmt(week.km)} sr={`${fmt(week.km)} kilometres`} unit={<small>km</small>} /></p>
      <div class="cols km" role="img" aria-label={`Distance per day this week. ${sayDays(week.days, (d) => (d.km === undefined ? 'no distance' : `${fmt(d.km)} kilometres`))}.`}>
        {week.days.map((d) => (
          <div class={dayClass(d)} key={d.date}>
            <div class="slot">{d.km !== undefined && <><span class="val">{fmt(d.km)}</span><Bar v={d.km / max}><span class="seg" /></Bar></>}</div>
            <span class="day">{letter(d.date)}</span>
          </div>
        ))}
      </div>
    </>
  )
}

function Week({ m }: { m: Data }) {
  const { week, lastWeek } = m
  return (
    <section class="card" aria-labelledby="dash-week">
      <div class="whead"><h2 id="dash-week">Weekly summary</h2><span class="dim">{range(week.days[0].date, week.days[6].date)}</span></div>
      <div class="metrics">
        <div>
          <Kcal m={m} />
          <p class="dim">Last week: {lastWeek.kcal === undefined ? '–' : `${lastWeek.estimated ? '≈ ' : ''}${fmt(lastWeek.kcal)} kcal`}</p>
        </div>
        <div>
          <Km week={week} />
          <p class="dim">Last week: {lastWeek.km === undefined ? '–' : `${fmt(lastWeek.km)} km`}</p>
        </div>
      </div>
    </section>
  )
}

function moveWeek({ week }: Data, el: Element, track: Track) {
  const chart = (name: string, sel: string, start: number, value: (d: Day) => number, text: (v: number) => string) => {
    const cols = all(el, `${sel} .col`)
    if (!cols.length) return
    const delay = (i: number) => start + 110 * i
    cols.forEach((c, i) => {
      for (const bar of all(c, '.dbar')) track(delay(i) + 900, (t) => grow(bar, t, delay(i), 520))
      for (const unk of all(c, '.unk')) track(delay(i) + 300, (t) => fade(unk, at(t, delay(i), 300)))
      for (const val of all(c, '.val')) track(delay(i) + 580, (t) => pop(val, at(t, delay(i) + 320, 260), 4))
    })
    // the total is the bars on screen, added up
    const total = setter(el, name)
    track(delay(6) + 520, (t) => total(text(week.days.reduce((a, d, i) => a + value(d) * at(t, delay(i), 520), 0))))
  }
  chart('kcal', '.kc', 0, (d) => d.kcal ?? 0, (v) => fmt(v, 0))
  chart('km', '.km', 260, (d) => d.km ?? 0, counter(week.km ?? 0, 1))
}

// ---- Row 3: last 14 days
function Time({ time: { days, minutes, workouts } }: { time: Data['time'] }) {
  const max = Math.max(1, ...days.map((d) => d.minutes ?? 0))
  const longest = days.reduce((a, d, i) => ((d.minutes ?? 0) >= (days[a].minutes ?? 0) ? i : a), 0)
  const total = minutes === undefined ? undefined : time(minutes)
  const say = (d: (typeof days)[number]) => `${dayMonth(d.date)}: ${d.minutes === undefined ? 'trained, time unknown' : d.minutes ? plural(Math.round(d.minutes), 'minute') : 'rest'}`
  return (
    <section class="card" aria-labelledby="dash-time">
      <h2 id="dash-time">Time</h2>
      <p class="dim">Last 14 days</p>
      <p class="total">{total ? <Num n="time" final={total} /> : <><span aria-hidden="true">–</span><span class="sr">Unknown</span></>}</p>
      <p class="dim">{plural(workouts, 'workout')}</p>
      <div class="fort">
        <div role="img" aria-label={`Training time per day, last 14 days, total ${total ?? 'unknown'}. ${days.map(say).join('; ')}.`}>
          {[0, 7].map((a) => (
            <div class="wrow" key={a}>
              <p class="dim">{range(days[a].date, days[a + 6].date)}</p>
              <div class="cols">
                {days.slice(a, a + 7).map((d, j) => (
                  <div class="col" key={d.date}>
                    <div class="slot">
                      {!!d.minutes && a + j === longest && <span class="val">{Math.round(d.minutes)}min</span>}
                      {!!d.minutes && <Bar v={d.minutes / max} />}
                      {d.minutes === undefined && <div class="unk">?</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div class="days2">{days.slice(7).map((d, i) => <span class={'day' + (i === 6 ? ' today' : '')} key={d.date}>{letter(d.date)}</span>)}</div>
        </div>
        {days.some((d) => d.minutes === undefined) && <div class="legend dim tleg"><span><i class="unk" aria-hidden="true">?</i>Time unknown</span></div>}
      </div>
    </section>
  )
}

function Muscles({ muscles }: { muscles: Data['muscles'] }) {
  const max = Math.max(1, ...muscles.map((x) => x.sets))
  return (
    <section class="card" aria-labelledby="dash-sets">
      <h2 id="dash-sets">Sets<span class="sr"> by muscle</span></h2>
      <p class="dim">Last 14 days</p>
      <p class="total"><Num n="sets" final={fmt(muscles.reduce((a, x) => a + x.sets, 0))} /></p>
      <p class="dim">by muscle</p>
      <ul class="muscles" role="list">
        {muscles.map(({ name, sets }, k) => (
          <li class={sets ? '' : 'zero'} key={name}>
            <div class="row"><span>{name}</span> <b><Num n={`m${k}`} final={fmt(sets)} /></b></div>
            <div class="track" aria-hidden="true"><i style={{ width: `${(sets / max) * 100}%` }}><u /></i></div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function moveBottom({ time: { days, minutes }, muscles }: Data, el: Element, track: Track) {
  all(el, '.wrow .col').forEach((c, i) => {
    for (const bar of all(c, '.dbar')) track(55 * i + 650, (t) => grow(bar, t, 55 * i, 460))
    for (const unk of all(c, '.unk')) track(55 * i + 300, (t) => fade(unk, at(t, 55 * i, 300)))
    for (const val of all(c, '.val')) track(55 * i + 600, (t) => pop(val, at(t, 55 * i + 340, 260), 4))
  })
  const total = setter(el, 'time')
  if (minutes !== undefined) track(55 * 13 + 460, (t) => total(time(days.reduce((a, d, i) => a + (d.minutes ?? 0) * at(t, 55 * i, 460), 0))))

  const counts = muscles.map((x, k) => (t: number) => Math.round(x.sets * at(t, 150 + 90 * k, 560)))
  all(el, '.track u').forEach((bar, k) => {
    const n = setter(el, `m${k}`)
    track(150 + 90 * k + 560, (t) => {
      bar.style.transform = `translateX(${(at(t, 150 + 90 * k, 560) - 1) * 100}%)`
      n(fmt(counts[k](t)))
    })
  })
  const sets = setter(el, 'sets')
  track(150 + 90 * 6 + 560, (t) => sets(fmt(counts.reduce((a, n) => a + n(t), 0))))
}

// ---- Screen
/** The three rows. Mounted again for new data, so the effect owns the marks and texts it moves. */
function Charts({ m, animate }: { m: Data; animate: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  // layout effect: the first frame already has the marks at zero (or at their end)
  useLayoutEffect(() => {
    const moves = [moveTop, moveWeek, moveBottom]
    const rows = [...root.current!.children].map((el, i) => {
      const row: Row = { el, end: 0, paint: [] }
      moves[i](m, el, (end, paint) => { row.end = Math.max(row.end, end); row.paint.push(paint) })
      return row
    })
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) return play(rows)
    for (const r of rows) for (const f of r.paint) f(Infinity)
  }, [])
  return (
    <div class="dash" ref={root}>
      <section class="card top" aria-label="Streak and records"><Streak m={m} /><div class="split" /><Records m={m} /></section>
      <Week m={m} />
      <div class="pair"><Time time={m.time} /><Muscles muscles={m.muscles} /></div>
    </div>
  )
}

export function Dashboard() {
  // n = how many times the data was read: only the first one plays
  const [s, setS] = useState<{ m: Data; n: number } | 'error'>()
  const load = async () => {
    try {
      const m = dashboard(...(await readDashboard()), Date.now())
      setS((s) => ({ m, n: typeof s === 'object' ? s.n + 1 : 0 }))
    } catch (e) {
      console.warn('dashboard: read failed', e)
      setS((s) => (typeof s === 'object' ? s : 'error')) // a failed refresh keeps what is on screen
    }
  }
  useEffect(() => void load(), [])
  useSynced(load)
  return (
    <>
      <Header title="Dashboard" />
      {s === 'error' ? (
        <div role="alert"><EmptyState title="Couldn't load your data" text="Your workouts are still on this device." action={{ label: 'Retry', onClick: load }} /></div>
      ) : s && !s.m.hasWorkouts ? (
        <EmptyState title="No data yet" text="Finish a workout and your weeks, weights and totals show up here." action={{ label: 'Go to Workout', onClick: () => (location.hash = '#/routines') }} />
      ) : s && <Charts key={s.n} m={s.m} animate={s.n === 0} />}
    </>
  )
}
