// Contrast check for the colour tokens in src/style.css :root (WCAG 2.x). Run by `npm test`.
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')
const root = css.match(/:root\s*\{([^}]*)\}/)[1]
const tok = Object.fromEntries([...root.matchAll(/--([\w-]+):\s*([^;]+?)\s*(?:;|$)/g)].map((m) => [m[1], m[2]]))

const rgb = (v) => {
  const x = v.trim()
  if (x.startsWith('#')) {
    const h = x.length === 4 ? [...x.slice(1)].map((c) => c + c).join('') : x.slice(1)
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1)
  }
  const n = x.match(/rgba?\(([^)]+)\)/)[1].split(',').map(Number)
  return [n[0], n[1], n[2], n[3] ?? 1]
}
const over = ([r, g, b, a], [R, G, B]) => [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a), 1]
const lum = ([r, g, b]) => [r, g, b].map((c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
const c = (name) => { if (!tok[name]) throw new Error('missing token --' + name); return rgb(tok[name]) }
const white = [255, 255, 255, 1]
// glass bar over the worst background, a pure white thumbnail, dimmed by the backdrop brightness() of --glass-blur
const dim = Number(tok['glass-blur'].match(/brightness\(([\d.]+)\)/)[1])
const glass = over(c('glass'), white.map((v, i) => (i < 3 ? v * dim : v)))
const glassOn = over(c('pill-on'), glass) // active tab pill on top of the glass

// [foreground, background, minimum ratio, label]
const pairs = [
  [c('fg'), c('bg'), 4.5, 'fg / bg'],
  [c('fg'), c('surface'), 4.5, 'fg / surface'],
  [c('fg'), c('surface-2'), 4.5, 'fg / surface-2'],
  [c('dim'), c('bg'), 4.5, 'dim / bg'],
  [c('dim'), c('surface'), 4.5, 'dim / surface'],
  [c('dim'), c('surface-2'), 4.5, 'dim / surface-2'],
  [c('dim'), c('done'), 4.5, 'dim / done set'],
  [c('fg'), c('acc'), 4.5, 'white / acc (primary button)'],
  [c('acc-text'), c('bg'), 4.5, 'acc-text / bg'],
  [c('acc-text'), c('surface'), 4.5, 'acc-text / surface'],
  [c('bad-text'), c('bg'), 4.5, 'bad-text / bg'],
  [c('bad-text'), c('surface'), 4.5, 'bad-text / surface'],
  [c('bad-text'), c('surface-2'), 4.5, 'bad-text / surface-2'],
  [c('warn'), c('surface'), 4.5, 'warn / surface'],
  [c('warn'), c('bg'), 4.5, 'warn / bg'],
  [c('warn-fg'), c('warn-bg'), 4.5, 'warn-fg / warn-bg'],
  [c('fg'), c('avatar'), 4.5, 'fg / avatar'],
  [c('bg'), c('ok'), 4.5, 'check glyph / ok'],
  [c('bg'), c('bad'), 4.5, 'Delete label / bad'],
  [c('dim'), glass, 4.5, 'dim label / glass over white'],
  [c('acc-text'), glass, 4.5, 'blue timer / glass over white'],
  [c('fg'), glass, 4.5, 'fg / glass over white'],
  [c('fg'), glassOn, 4.5, 'active tab label / pill / glass over white'],
  [c('acc-text'), glassOn, 3, 'active tab icon / pill / glass over white'],
  [c('line-strong'), c('surface-2'), 3, 'input border / surface-2'],
  [c('line-strong'), c('surface'), 3, 'input border / surface'],
  [c('line-strong'), c('bg'), 3, 'input border / bg'],
  [c('acc-text'), c('bg'), 3, 'focus ring / bg'],
  // text inputs (T34): resting underline and the white focus underline
  [c('line-strong'), c('done'), 3, 'input underline / done set'],
  [c('fg'), c('line-strong'), 3, 'focus underline / resting underline'],
  [c('fg'), c('surface'), 3, 'focus underline / surface'],
  [c('fg'), c('bg'), 3, 'focus underline / bg'],
  [c('fg'), c('done'), 3, 'focus underline / done set'],
]
let bad = 0
for (const [f, b, min, label] of pairs) {
  const r = ratio(f, b)
  if (r < min) { bad++; console.error(`FAIL ${label}: ${r.toFixed(2)} < ${min}`) }
}
if (bad) process.exit(1)
console.log(`contrast: ${pairs.length} pairs ok`)
