// Contrast check for the colour tokens in src/style.css (WCAG 2.x), in the mobile and the desktop token sets. Run by `npm test`.
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8')
const read = (re) => Object.fromEntries([...css.match(re)[1].matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]))
const mobile = read(/^:root\s*\{([^}]*)\}/m)
const sets = { mobile, desktop: { ...mobile, ...read(/@media \(min-width:900px\)\s*\{\s*:root\s*\{([^}]*)\}/) } }

const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0)
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

// [foreground, backgrounds, minimum ratio]
const pairs = [
  ['fg', ['bg', 'surface', 'surface-2', 'avatar'], 4.5],
  ['dim', ['bg', 'surface', 'surface-2'], 4.5],
  ['acc', ['bg', 'surface', 'surface-2'], 4.5],
  ['warn', ['bg', 'surface'], 4.5],
  ['bad-text', ['bg', 'surface', 'surface-2'], 4.5],
  ['on-paper', ['paper', 'paper-press'], 4.5],
  ['paper-dim', ['paper'], 4.5],
  ['bad-paper', ['paper', 'paper-press'], 4.5],
  ['on-acc', ['acc', 'acc-hover', 'bad'], 4.5],
  ['line-strong', ['bg', 'surface', 'surface-2'], 3], // control borders
].flatMap(([f, bs, min]) => bs.map((b) => [f, b, min]))

let bad = 0
for (const [name, tok] of Object.entries(sets)) {
  for (const [f, b, min] of pairs) {
    if (!tok[f] || !tok[b]) throw new Error(`missing token --${tok[f] ? b : f}`)
    const r = ratio(tok[f], tok[b])
    if (r < min) { bad++; console.error(`FAIL ${name} ${f} / ${b}: ${r.toFixed(2)} < ${min}`) }
  }
}
if (bad) process.exit(1)
console.log(`contrast: ${pairs.length} pairs ok, mobile and desktop`)
