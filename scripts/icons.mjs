// Generates placeholder PNG icons into public/ (no deps). Run: npm run icons
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'

const crcT = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
const crc = (b) => {
  let c = ~0
  for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8)
  return ~c >>> 0
}
const chunk = (t, d) => {
  const b = Buffer.concat([Buffer.from(t), d])
  const o = Buffer.alloc(4); o.writeUInt32BE(d.length)
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(b))
  return Buffer.concat([o, b, c])
}
function png(s) {
  const raw = Buffer.alloc((s * 3 + 1) * s)
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const u = x / s, v = y / s
    // dumbbell: bar + two plates, on a dark background
    const bar = v > 0.46 && v < 0.54 && u > 0.2 && u < 0.8
    const plate = v > 0.28 && v < 0.72 && ((u > 0.2 && u < 0.3) || (u > 0.7 && u < 0.8))
    const col = bar || plate ? [255, 255, 255] : [17, 17, 17]
    raw.set(col, y * (s * 3 + 1) + 1 + x * 3)
  }
  const h = Buffer.alloc(13); h.writeUInt32BE(s); h.writeUInt32BE(s, 4); h[8] = 8; h[9] = 2
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
for (const s of [180, 192, 512]) writeFileSync(`public/icon-${s}.png`, png(s))
