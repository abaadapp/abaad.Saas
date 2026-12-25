// C13 — أرشيفُ المتجر: المهمّةُ نفسُها في Laravel ثمّ في Node من لقطةٍ واحدة. يُقارَن صفُّ الأرشيف وسجلُّ النشاط والحالةُ كلُّها، ثمّ الملفُّ من داخله:
// الأسماءُ وترتيبُها، وأوراقُ Excel بايتًا بايتًا (عدا ختم الثانية)، والمرفقاتُ بايتًا بايتًا، والبيانُ (manifest) ببصماته، وPDF بقاعدة المالك (المحتوى والمبالغُ وأرقامُ المستندات).
//   node c15/archive.mjs [بادئة]
import '../c16/ts.mjs'
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { inflateRawSync } from 'node:zlib'
import { q, db } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
process.env.APP_LOCALE ??= 'ar'
const POC = resolve(import.meta.dirname, '..'), DISK = resolve(process.env.LARAVEL_STORAGE_PATH ?? resolve(POC, 'laravel-ref/storage'), 'app/private'), want = process.argv[2] ?? ''
const { HANDLERS } = await import('../server/app/t11/gen/jobs.js'), { withCtx } = await import('../server/app/console/ctx.js'), { stopEngine } = await import('../server/app/pdf/draw.js')
const J = HANDLERS['App\\Jobs\\BuildBusinessArchive'], jobOf = (id) => ({ uuid: 'none', name: 'App\\Jobs\\BuildBusinessArchive', command: { get: () => id } })
const unzip = (b) => { const o = new Map(); let at = b.readUInt32LE(b.length - 6); while (b.readUInt32LE(at) === 0x02014b50) { const m = b.readUInt16LE(at + 10), z = b.readUInt32LE(at + 20), nl = b.readUInt16LE(at + 28), off = b.readUInt32LE(at + 42), s = off + 30 + b.readUInt16LE(off + 26) + b.readUInt16LE(off + 28), raw = b.subarray(s, s + z); o.set(b.toString('utf8', at + 46, at + 46 + nl), m === 8 ? inflateRawSync(raw) : Buffer.from(raw)); at += 46 + nl + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32) } return o }
const sha = (b) => createHash('sha256').update(b).digest('hex')
const PAPERS = resolve(POC, 'results/archive-pdf'); rmSync(PAPERS, { recursive: true, force: true }); mkdirSync(PAPERS, { recursive: true }) // وحكمُها لقاعدة المالك: c15/archive_pdf.py
const stamp = (s) => s.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00/g, '«الآن»')
const files = (d) => (existsSync(d) ? readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => resolve(e.parentPath, e.name)) : [])
const near = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d/.test(v) && Math.abs(Date.parse(v.slice(0, 19).replace(' ', 'T') + '+04:00') - Date.now()) < 9e5 ? '«الآن»' : v)

const D = (b, start, end, more = {}) => ({ business_id: b, archive_type: 'monthly', period_start: start, period_end: end, status: 'بانتظار', ...more })
const put = (p, bytes) => ({ p, bytes }), ATT = 'c15-archive', BIG = randomBytes(2 << 20) // لا ينضغط
const attach = (x = {}) => ({
  before: [`update purchase_orders set attachment = '${ATT}/po.pdf', attachment_name = 'عرض سعر.PDF', receipt = '${ATT}/r.jpg', receipt_name = 'r.JPG' where id = (select max(id) from purchase_orders where business_id = 1 and to_char(ordered_at, 'YYYY-MM') = '2026-12')`,
    `update supplier_invoices set attachment = '${ATT}/bill', attachment_name = null where id = (select max(id) from supplier_invoices where business_id = 1 and to_char(issued_at, 'YYYY-MM') = '2026-12')`,
    `update expenses set attachment = '${ATT}/' || case id % 3 when 0 then 'missing.png' when 1 then '../../../../.env' else 'r.jpg' end, attachment_name = 'إيصال.png' where id in (select id from expenses where business_id = 1 and to_char(spent_at, 'YYYY-MM') = '2026-12' order by id desc limit 6)`],
  files: [put(`${ATT}/po.pdf`, '%PDF-1.4 po'), put(`${ATT}/r.jpg`, 'jpeg-bytes'), put(`${ATT}/bill`, 'bill')], ...x,
})
const cases = [
  ['شهرٌ كاملٌ بمرفقاته', D(1, '2026-12-01', '2026-12-31'), attach({ ready: true })], ['شهرٌ قديم', D(1, '2025-01-01', '2025-01-31'), { ready: true }], ['متجرٌ ثانٍ', D(2, '2026-12-01', '2026-12-31'), { ready: true }], ['متجرٌ خامس', D(5, '2026-02-01', '2026-02-28'), { ready: true }],
  ['أسبوع', D(1, '2026-12-14', '2026-12-20', { archive_type: 'weekly' }), { ready: true }], ['بلا بيانات في الفترة', D(3, '2019-01-01', '2019-01-31')], ['متجرٌ جديدٌ بلا شيء', D(null, '2019-01-01', '2019-01-31'), { shop: true }],
  ['بيد من لا يرى الرواتب', D(1, '2026-12-01', '2026-12-31', { generated_by: "(select id from users where email = 'cashier_a@poc.test')" }), { ready: true }], ['بيد المالك', D(1, '2026-10-01', '2026-10-31', { generated_by: "(select id from users where email = 'admin_a@poc.test')" }), { ready: true }],
  ['أكبرُ من الحدّ', D(1, '2025-06-01', '2025-06-30'), { before: ["insert into settings (business_id, key, value) values (null, 'archive_max_mb', '1')", `update expenses set attachment = '${ATT}/big.bin', attachment_name = 'big.bin' where id = (select max(id) from expenses where business_id = 1 and to_char(spent_at, 'YYYY-MM') = '2025-06')`], files: [put(`${ATT}/big.bin`, BIG)] }], ['بلا انتهاء', D(1, '2025-06-01', '2025-06-30'), { before: ["insert into settings (business_id, key, value) values (null, 'archive_retention_months', '0')"], ready: true }],
  ['كان فشل فيُعاد', D(1, '2025-08-01', '2025-08-31', { status: 'فشل', failure_reason: 'سبب' }), { ready: true }], ['جاهزٌ لا يُبنى ثانية', D(1, '2025-08-01', '2025-08-31', { status: 'جاهز', storage_path: 'x' })], ['منتهٍ لا يُبنى', D(1, '2025-08-01', '2025-08-31', { status: 'منتهي' })],
  ['نصوصٌ تشبه الصيغ', D(5, '2026-03-01', '2026-03-31'), { before: ["update orders set customer_name = '=1+1', employee_name = '0012', payment_method = '12' where business_id = 5"], ready: true }], ['سقطت المهمّة', D(1, '2025-08-01', '2025-08-31', { status: 'قيد الإنشاء' }), { failed: true }],
].filter(([n]) => n.startsWith(want))

let bad = 0, checked = { xlsx: 0, pdf: 0, files: 0 }
await state.createBaseline()
const tables = async () => { const d = await state.deltaOf(base, await state.dumpState(['cache', 'sessions'])); return JSON.parse(JSON.stringify(d, (_, v) => near(v))) }
let base
async function side(node, row, o) {
  await state.restoreBaseline()
  for (const s of [o.before ?? []].flat()) await q(s)
  if (o.shop) row = { ...row, business_id: (await q("insert into businesses (name, status, created_at, updated_at) values ('متجر جديد', 'نشط', '2026-01-01', '2026-01-01') returning id"))[0].id }
  for (const f of o.files ?? []) { mkdirSync(dirname(resolve(DISK, f.p)), { recursive: true }); writeFileSync(resolve(DISK, f.p), f.bytes) }
  const lit = (v) => (v === null ? 'null' : typeof v === 'number' ? v : v.startsWith('(') ? v : `'${v}'`)
  const id = Number((await q(`insert into business_archives (${Object.keys(row)}, created_at, updated_at) values (${Object.values(row).map(lit)}, '2026-01-01', '2026-01-01') returning id`))[0].id)
  base = await state.dumpState(['cache', 'sessions'])
  const had = new Set(files(DISK))
  if (node) await withCtx(async (x) => { await (o.failed ? J.failed(x, jobOf(id), new Error('x')) : J.handle(x, jobOf(id))); return 0 })
  else { const p = spawnSync('php', ['c15/archive_run.php', id, ...(o.failed ? ['failed'] : [])], { cwd: POC, encoding: 'utf8', env: { ...process.env, C15_ARCHIVE: '1' } }); if (p.status) throw new Error(p.stdout.slice(-600) + p.stderr.slice(-600)) }
  const after = (await q('select * from business_archives where id = $1', [id]))[0], wrote = files(DISK).filter((f) => !had.has(f)), zip = after.status === 'جاهز' && after.storage_path !== 'x' ? readFileSync(resolve(DISK, after.storage_path)) : null
  const out = { after, wrote: wrote.map((f) => f.slice(DISK.length + 1)), rows: await tables(), zip, work: files(resolve(DISK, 'archive-workspace')).length }
  if (zip && sha(zip) !== after.checksum) throw new Error('البصمةُ المحفوظة ليست بصمةَ الملفّ')
  if (zip && zip.length !== Number(after.file_size)) throw new Error('الحجمُ المحفوظ ليس حجمَ الملفّ')
  for (const f of wrote) rmSync(f)
  for (const f of o.files ?? []) rmSync(resolve(DISK, f.p), { force: true })
  return out
}
const byName = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))
const first = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `L=…${a.slice(Math.max(0, i - 60), i + 100)}  N=…${b.slice(Math.max(0, i - 60), i + 100)}` }
for (const [name, row, o = {}] of cases) {
  const diffs = [], eq = (what, a, b) => { const [x, y] = [a, b].map((v) => (typeof v === 'string' ? v : JSON.stringify(v) ?? '')); if (x !== y) diffs.push(`${what}: ${first(x, y)}`) }
  try {
    const l = await side(false, row, o), n = await side(true, row, o)
    const plain = (s) => JSON.parse(JSON.stringify(s, (k, v) => (k === 'file_size' || k === 'checksum' ? (v === null ? null : '«ملفّ»') : v)))
    eq('الحالُ', plain({ ...l.after, started_at: near(l.after.started_at), completed_at: near(l.after.completed_at), updated_at: near(l.after.updated_at), expires_at: l.after.expires_at?.slice?.(0, 10) }), plain({ ...n.after, started_at: near(n.after.started_at), completed_at: near(n.after.completed_at), updated_at: near(n.after.updated_at), expires_at: n.after.expires_at?.slice?.(0, 10) }))
    const table = (s) => plain(byName(JSON.parse(JSON.stringify(s.rows).replace(/"token":"\w{22}"/g, '"token":"«رمز»"').replace(/"expires_at":"(\d{4}-\d\d-\d\d)[^"]*"/g, '"expires_at":"$1"'))))
    eq('الصفوف', table(l), table(n)); eq('ما كُتب على القرص', l.wrote, n.wrote); eq('مساحةُ العمل', 0, n.work)
    if (n.after.failure_reason && !l.after.failure_reason) diffs.unshift('Node: ' + n.after.failure_reason)
    if (o.ready && l.after.status !== 'جاهز') diffs.push(`Laravel لم يبنِه: ${l.after.failure_reason}`)
    if (l.zip && n.zip) {
      const a = unzip(l.zip), b = unzip(n.zip); eq('أسماءُ الملفّ', [...a.keys()], [...b.keys()])
      for (const [k, x] of a) {
        const y = b.get(k); if (!y) continue
        if (k.endsWith('.xlsx')) { const [p, r] = [unzip(x), unzip(y)]; eq(`${k} أجزاء`, [...p.keys()], [...r.keys()]); for (const [part, v] of p) eq(`${k} › ${part}`, stamp(v.toString()), stamp(r.get(part)?.toString() ?? '')); checked.xlsx++ }
        else if (k.endsWith('.pdf') && !k.startsWith('Receipts/')) { for (const [w, z] of [['laravel', x], ['node', y]]) writeFileSync(resolve(PAPERS, `${cases.findIndex(([c]) => c === name)}-${k.replaceAll('/', '_').replace('.pdf', '')}.${w}.pdf`), z); checked.pdf++ }
        else if (k === 'manifest.json') {
          const [p, r] = [JSON.parse(x), JSON.parse(y)], drop = (m) => stamp(JSON.stringify({ ...m, files: m.files.map((f) => (/\.(xlsx|pdf)$/.test(f.path) && !f.path.startsWith('Receipts/') ? { path: f.path } : f)) }))
          eq('البيان', drop(p), drop(r)); for (const f of r.files) if (sha(b.get(f.path)) !== f.sha256 || b.get(f.path).length !== f.size) diffs.push(`البيانُ يكذب عن ${f.path}`)
          if (!/^\{\n {4}"archive_version": 1,\n/.test(y.toString())) diffs.push('شكلُ البيان')
        } else { if (!x.equals(y)) diffs.push(`${k}: بايتاتٌ تختلف`); checked.files++ }
      }
    } else if (Boolean(l.zip) !== Boolean(n.zip)) diffs.push('ملفٌّ في جهةٍ وحدها')
    console.log(`${diffs.length ? 'FAIL' : 'PASS'}  ${name} [${l.after.status}${l.after.failure_reason ? ` — ${l.after.failure_reason}` : ''}]${l.zip ? ` ${unzip(l.zip).size} ملفًّا` : ''}`)
  } catch (e) { diffs.push(String(e.stack ?? e).slice(0, 700)); console.log(`FAIL  ${name}`) }
  for (const d of diffs.slice(0, 6)) console.log('   ✗ ' + d.slice(0, 420))
  if (diffs.length) bad++
}
await state.restoreBaseline(); await state.dropBaseline()
if (checked.pdf) { const p = spawnSync(process.env.C15_PYTHON ?? 'python3', ['c15/archive_pdf.py', PAPERS], { cwd: POC, encoding: 'utf8' }); console.log((p.stdout + p.stderr.slice(-600)).trim()); if (p.status) bad++ }
rmSync(resolve(DISK, ATT), { recursive: true, force: true })
console.log(`${bad ? 'FAIL' : 'PASS'}  [c15] أرشيفُ المتجر: ${cases.length} حالة، ${bad} مختلفة — ${checked.xlsx} ورقة Excel و${checked.pdf} ملفَّ PDF و${checked.files} مرفقًا`)
await Promise.allSettled([stopEngine(), db.end()]); process.exit(bad ? 1 : 0)
