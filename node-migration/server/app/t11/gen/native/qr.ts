/**
 * C15 — رمزُ QR كما تبنيه mpdf/qrcode بالضبط: قطعةٌ واحدة (رقميّة أو أبجديّة أو بايتات)، وأصغرُ إصدارٍ يسع، واختيارُ القناع بحسابها هي
 * (نقاطُ العقوبة تُعدّ على وحدات البيانات وحدها)، والبتّاتُ الزائدة واحد. المصفوفةُ تُطابَق وحدةً وحدة في c15/qr.mjs.
 */
import { numStr, s } from '../runtime/core.js'
const LV = 'MLHQ' // ترتيبُ المكتبة: M=0 L=1 H=2 Q=3
const ECC: Record<string, number[]> = {
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
}
const BLOCKS: Record<string, number[]> = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
}
const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:'
const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = EXP[i + 255] = x
  LOG[x] = i
  x = (x << 1) ^ (x & 128 ? 0x11d : 0)
}
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)
function rs(data: number[], n: number): number[] {
  let g = [1]
  for (let i = 0; i < n; i++) {
    const h = new Array(g.length + 1).fill(0)
    g.forEach((c, j) => {
      h[j] ^= c
      h[j + 1] ^= mul(c, EXP[i])
    })
    g = h
  }
  const r = [...data, ...new Array(n).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const c = r[i]
    if (c) for (let j = 1; j < g.length; j++) r[i + j] ^= mul(g[j], c)
  }
  return r.slice(data.length)
}
const align = (v: number): number[] => {
  if (v === 1) return []
  const n = Math.floor(v / 7) + 2
  const step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2
  const r = [6]
  for (let p = v * 4 + 10; r.length < n; p -= step) r.splice(1, 0, p)
  return r
}
const MASK: ((x: number, y: number) => boolean)[] = [(x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0, (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0]

export type Matrix = { size: number; dark: (x: number, y: number) => boolean }
export function qr(text: string, level: string): Matrix {
  const src = Buffer.from(text)
  if (!src.length) throw new Error('No data for QrCode')
  const bits: number[] = []
  const add = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1)
  }
  const kind = !/\D/.test(text) ? 0 : /^[0-9A-Z $*%+\-./:]+$/.test(text) ? 1 : 2
  const body: [number, number][] = []
  if (kind === 2) for (const b of src) body.push([b, 8])
  else if (kind === 1) for (let i = 0; i < text.length; i += 2) body.push(i + 1 < text.length ? [ALNUM.indexOf(text[i]) * 45 + ALNUM.indexOf(text[i + 1]), 11] : [ALNUM.indexOf(text[i]), 6])
  else for (let i = 0; i < text.length; i += 3) { const p = text.slice(i, i + 3); body.push([Number(p), [0, 4, 7, 10][p.length]]) }
  const lenBits = (v: number) => (kind === 2 ? (v < 10 ? 8 : 16) : (kind === 1 ? 9 : 10) + (v < 10 ? 0 : v < 27 ? 2 : 4))
  const need = 4 + body.reduce((n, [, b]) => n + b, 0)
  const raw = (v: number) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36 } return r }
  const dataWords = (v: number) => Math.floor(raw(v) / 8) - ECC[level][v] * BLOCKS[level][v]
  let ver = 1
  while (ver <= 40 && dataWords(ver) * 8 < need + lenBits(ver)) ver++
  if (ver > 40) throw new Error('QrCode version too large')
  const cap = dataWords(ver)
  add([1, 2, 4][kind], 4)
  add(src.length, lenBits(ver))
  for (const [v, n] of body) add(v, n)
  add(0, Math.min(4, cap * 8 - bits.length))
  while (bits.length % 8) bits.push(0)
  const words: number[] = []
  for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2))
  for (let f = true; words.length < cap; f = !f) words.push(f ? 236 : 17)
  // الكتلُ والتشابك
  const nb = BLOCKS[level][ver]
  const total = Math.floor(raw(ver) / 8)
  const short = nb - (total % nb)
  const len = Math.floor(total / nb) - ECC[level][ver]
  const blocks: number[][] = []
  for (let i = 0, k = 0; i < nb; i++) { const n = len + (i < short ? 0 : 1); blocks.push(words.slice(k, k + n)); k += n }
  const ecc = blocks.map((b) => rs(b, ECC[level][ver]))
  const code: number[] = []
  for (let i = 0; i <= len; i++) for (const b of blocks) if (i < b.length) code.push(b[i])
  for (let i = 0; i < ECC[level][ver]; i++) for (const b of ecc) code.push(b[i])
  // الأنماط الثابتة
  const n = 17 + 4 * ver
  const fixed = new Uint8Array(n * n)
  const m = new Uint8Array(n * n)
  const set = (x: number, y: number, d: boolean | number) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y * n + x] = d ? 1 : 0; fixed[y * n + x] = 1 } }
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4) }
  const al = align(ver)
  al.forEach((ax, i) => al.forEach((ay, j) => { if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1) }))
  const fmt = (mask: number) => {
    const v = (LV.indexOf(level) << 3) | mask
    let r = v
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537)
    const b = ((v << 10) | r) ^ 0x5412
    const at = (i: number) => (b >>> i) & 1
    for (let i = 0; i <= 5; i++) set(8, i, at(i))
    set(8, 7, at(6)); set(8, 8, at(7)); set(7, 8, at(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, at(i))
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, at(i))
    for (let i = 8; i < 15; i++) set(8, n - 15 + i, at(i))
    set(8, n - 8, 1)
  }
  fmt(0)
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (ver << 12) | r; for (let i = 0; i < 18; i++) { const d = (b >>> i) & 1; const a = n - 11 + (i % 3); const c = Math.floor(i / 3); set(a, c, d); set(c, a, d) } }
  // البيانات: لكلّ وحدةٍ بايتٌ، بتُّه i قيمتُها تحت القناع i (كما تفعل المكتبة)
  const bank = new Uint8Array(n * n)
  let k = 0
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j
      const y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert
      if (fixed[y * n + x]) continue
      const bit = k < code.length * 8 ? (code[k >>> 3] >>> (7 - (k & 7))) & 1 : REST
      k++
      let v = 0
      for (let i = 0; i < 8; i++) if (Boolean(bit) !== MASK[i](x, y)) v |= 1 << i
      bank[y * n + x] = v
    }
  }
  const mask = pick(bank, n, raw(ver))
  for (let i = 0; i < n * n; i++) if (!fixed[i]) m[i] = (bank[i] >>> mask) & 1
  fmt(mask)
  return { size: n, dark: (x, y) => m[y * n + x] === 1 }
}
const REST: number = 1
/** حسابُ العقوبة في المكتبة (makeMatrix) خطوةً خطوة على سلاسل بايتات */
function pick(bank: Uint8Array, n: number, count: number): number {
  const v = new Uint8Array(n * n)
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) v[x * n + y] = bank[y * n + x]
  const split = (b: Uint8Array): number[] => { const o: number[] = []; for (let i = 0; i < b.length; i += n) { for (let j = i; j < i + n; j++) o.push(b[j]); o.push(170) } return o }
  const runs = (a: number[], c: number, min: number, less: number) => { let t = 0; for (let i = 0; i < a.length; ) { if (a[i] !== c) { i++; continue } let j = i; while (j < a.length && a[j] === c) j++; if (j - i >= min) t += j - i - less; i = j } return t }
  let best = 0
  let min = 0
  for (let i = 0; i < 8; i++) {
    const bit = 1 << i
    const bitR = ~bit & 255
    const inv = (x: number) => ~x & 255
    const ver = v.map((x) => x & bit)
    const pad = (c: number, front: boolean) => { const o = new Uint8Array(n * n + n).fill(c); o.set(ver, front ? n : 0); return o }
    const [s1, s2, s10, s20] = [pad(170, false), pad(170, true), pad(0, false), pad(0, true)]
    const verOr = split(s1.map((x, j) => inv(x | s2[j])))
    const verAnd = split(s10.map((x, j) => inv(x & s20[j])))
    const vs = split(ver.map(inv))
    const hor = [...split(bank.map((x) => inv(x & bit))), 170, ...vs]
    let n3 = 0
    const pat = [bitR, 255, bitR, bitR, bitR, 255, bitR]
    for (let j = 0; j + 7 <= hor.length; ) if (pat.every((c, q) => hor[j + q] === c)) { n3++; j += 7 } else j++
    const n4 = Math.floor(Math.abs((100 * (vs.filter((x) => x === bitR).length / count) - 50) / 5)) * 10
    const n2 = (runs(verAnd, bitR, 2, 1) + runs(verOr, 255, 2, 1)) * 3
    const n1 = runs(hor, 255, 5, 2) + runs(hor, bitR, 5, 2)
    const score = n1 + n2 + n3 * 40 + n4
    if (score <= min || i === 0) { best = i; min = score }
  }
  return best
}

/** App\Support\RibbonPortal\Qr — ‎Mpdf\QrCode\Output\Svg‎ بلا إطار */
export class Qr {
  static fqcn = 'App\\Support\\RibbonPortal\\Qr'
  static svg(text: any, size: any = 240): string {
    const q = qr(s(text), 'M')
    const r = size / q.size
    let o = ''
    const rect = (x: number, y: number, w: number, h: number, f: string) => { o += `<rect x="${numStr(x)}" y="${numStr(y)}" width="${numStr(w)}" height="${numStr(h)}" fill="${f}"/>` }
    rect(0, 0, size, size, '#ffffff')
    for (let y = 0; y < q.size; y++) { let a: number | null = null; for (let x = 0; x <= q.size; x++) if (x < q.size && q.dark(x, y)) a ??= x * r; else if (a !== null) { rect(a, y * r, x * r - a, r, '#111111'); a = null } }
    for (let x = 0; x < q.size; x++) { let a: number | null = null; for (let y = 0; y <= q.size; y++) if (y < q.size && q.dark(x, y)) a ??= y * r; else if (a !== null) { if (y === q.size || a < y * r - r) rect(x * r, a, r, y * r - a, '#111111'); a = null } }
    return `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" version="1.1" xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">${o}</svg>`
  }
  static dataUri(text: any, size: any = 240): string {
    return 'data:image/svg+xml;base64,' + Buffer.from(this.svg(text, size)).toString('base64')
  }
}
