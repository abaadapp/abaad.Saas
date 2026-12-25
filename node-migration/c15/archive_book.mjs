// C13 — مصنّفُ الأرشيف: ما يكتبه Laravel وما يكتبه Node من المدخل نفسه، جزءًا جزءًا وبايتًا بايتًا.   node c15/archive_book.mjs [عدد]
import '../c16/ts.mjs'
import { spawnSync } from 'node:child_process'
import { inflateRawSync } from 'node:zlib'
import { resolve } from 'node:path'
const ROOT = resolve(import.meta.dirname, '..'), n = Number(process.argv[2] ?? 300)
await import('../server/app/t11/gen/runtime/index.js')
const { Book } = await import('../server/app/t11/gen/native/book.js'), { l } = await import('../server/app/t11/gen/runtime/core.js'), { withCtx } = await import('../server/app/runtime/ctx.js')
let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, of = (a) => a[Math.floor(r() * a.length)]
const TEXTS = ['باقة ورد', 'Rose', '', '=1+1', '=', 'a=b', '12', '0012', '+5', '-7', '1e3', '1.50', '1.', '.5', '12,5', '999999999999999', '9999999999999999', '#N/A', '#oops', "it's", 'a "b" <c> & d', ' فراغ ', 'سطر\nثان', 'x\r\ny', 'x\u0001y', '_x0041_', '花束', '😀', '—', 'true', '2026-12-25', '2026-12-25 10:30', 'ط'.repeat(60), '0', '00', '0.0', '-0', '1E400', '5e-7', ' 5', '5 ', '٥']
const AMOUNTS = [0, 1, -3, 12.5, 1.2345, 1.0005, 0.0004, -0.0004, 1234567.891, 99999999.999, 0.1 + 0.2, 1e12, 7.125, 2.675, 1234.567, 98765.4321, 250000.005]
const cell = (k) => (k === 'a' ? { a: of(AMOUNTS) } : k === 't' ? { t: of(TEXTS) } : k === 'i' ? of([0, 1, -4, 12, 100000, 7]) : of([null, ...TEXTS]))
const cases = Array.from({ length: n }, (_, i) => {
  const kinds = Array.from({ length: 1 + Math.floor(r() * 16) }, () => of(['a', 't', 's', 's', 'i']))
  return { title: of(['المبيعات', 'A/B: [c]*?\\', '  ', 'x'.repeat(40), 'فواتير "ج" & ه']), rtl: r() < 0.6, caption: ['المتجر: ' + of(TEXTS), 'الورقة: x', 'الفترة: 2026-11-01 — 2026-11-30', ...(r() < 0.2 ? ['=' + i] : ['العملة: OMR'])], head: kinds.map((_, x) => of(['رقم الطلب', 'Total', 'التاريخ']) + (r() < 0.3 ? x : '')), rows: Array.from({ length: i % 17 === 0 ? 0 : 1 + Math.floor(r() * 9) }, () => kinds.map(cell)) }
})
const php = spawnSync('php', ['c15/archive_book.php'], { cwd: ROOT, input: JSON.stringify(cases), encoding: 'utf8', maxBuffer: 1 << 30 })
if (php.status) { console.log(php.stdout.slice(-800), php.stderr.slice(-800)); process.exit(1) }
const want = JSON.parse(php.stdout)
const unzip = (b) => { const o = {}; let at = b.readUInt32LE(b.length - 6); while (b.readUInt32LE(at) === 0x02014b50) { const z = b.readUInt32LE(at + 20), nl = b.readUInt16LE(at + 28), off = b.readUInt32LE(at + 42), name = b.toString('utf8', at + 46, at + 46 + nl), s = off + 30 + b.readUInt16LE(off + 26) + b.readUInt16LE(off + 28); o[name] = inflateRawSync(b.subarray(s, s + z)).toString('utf8'); at += 46 + nl + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32) } return o }
class Text { static fqcn = 'App\\Support\\Archive\\Text'; constructor(v) { this.value = v } }
class Amount { static fqcn = 'App\\Support\\Archive\\Amount'; constructor(v) { this.value = v } }
let bad = 0, parts = 0
await withCtx({ locale: 'ar', memo: new Map() }, async () => {
  cases.forEach((c, i) => {
    const b = Book.start(c.title, c.rtl).caption(l(...c.caption)).head(l(...c.head))
    for (const row of c.rows) b.row(l(...row.map((v) => (v && typeof v === 'object' ? ('t' in v ? new Text(v.t) : new Amount(v.a)) : v))))
    const got = unzip(b.bytes())
    const now = (x) => (x ?? '').replace(/\d{4}-\d\d-\d\dT[\d:]+\+04:00/g, '«now»')
    if (String(Object.keys(got)) !== String(Object.keys(want[i]))) { bad++; console.log('✗ الأجزاء', Object.keys(got), Object.keys(want[i])) }
    for (const [k, v] of Object.entries(want[i])) { parts++; const [a, z] = [now(v), now(got[k])]; if (a !== z) { bad++; let j = 0; while (a[j] === z[j]) j++; if (bad < 8) console.log(`✗ ${i} ${k}\n   L=${a.slice(Math.max(0, j - 80), j + 120)}\n   N=${z.slice(Math.max(0, j - 80), j + 120)}`) } }
  })
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c15] مصنّفُ الأرشيف: ${n} مصنّفًا، ${parts} جزءًا، ${bad} مختلفًا`)
process.exit(bad ? 1 : 0)
