// C2 — كلُّ ملفٍّ يحرسه TenantExportGuard من داخل جلسة دعم (مديرُ المنصّة داخل متجر): Laravel ثمّ Node بالجلسة نفسها.
//   node c2/support_exports.mjs [--only نمط]     (قاعدةٌ مبذورة ببذور C2)     يخرج 1 عند أيّ فرق أو 501
// تُقارَن: الحالةُ والترويساتُ والمحتوى (CSV بايتًا، وXLSX جزءًا جزءًا، وPDF بنوعه وحده: محتواه في c15) وصفوفُ سجلّ النشاط وفيها اسمُ مدير المنصّة.
// والمساراتُ من القائمة التي يقرؤها Laravel نفسُه، فلا يُنسى مسارٌ جديد.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { L, N, q, db, jarOf, dropJar, fetchPage, hostUnify } from '../auto/lib.mjs'
import { xlsxDiff } from './unzip.mjs'
const POC = resolve(import.meta.dirname, '..'), at = process.argv.indexOf('--only'), ONLY = new RegExp(at < 0 ? '.' : process.argv[at + 1])
const php = readFileSync(resolve(POC, 'laravel-ref/app/Support/TenantExportGuard.php'), 'utf8'), listed = (c) => [...php.match(new RegExp(`const ${c} = \\[([\\s\\S]*?)\\n    \\];`))[1].matchAll(/^\s*'([^']+)'/gm)].map((m) => m[1])
const manifest = Object.fromEntries(JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => r.method === 'GET' && r.name).map((r) => [r.name, r.uri]))
const REPORTS = ['vat', 'finance', 'customers', 'orders', 'inventory', 'activity', 'staff', 'transfers']
/** معرّفٌ من المتجر لكلّ مستند؛ وما لا صفَّ له يُطلب بمعرّفٍ لا وجود له: 404 في النظامين */
const FROM = { creditNotes: ['customer_credit_notes'], debitNotes: ['customer_debit_notes'], quotations: ['quotations'], deliveryNotes: ['delivery_notes'], customerPayments: ['customer_payments'], customers: ['customers'], customerStatement: ['customers'], 'purchases.invoices': ['supplier_invoices'], purchases: ['purchase_orders'], receipts: ['goods_receipt_notes'], expenses: ['expenses'], archives: ['business_archives'], printJobs: ['print_jobs'], customerInvoices: ['customer_invoices'], 'preparation.invoice': ['customer_invoices'], number: ['orders', 'number'] }
async function fill(name, uri, bid) {
  if (uri.includes('{report}')) return REPORTS.map((r) => uri.replace('{report}', r))
  if (!uri.includes('{')) return [uri]
  const key = uri.includes('{number}') ? 'number' : Object.keys(FROM).find((k) => name.includes(k)); if (!key) throw new Error('لا مصدرَ لمعرّف ' + name)
  const [table, col = 'id'] = FROM[key], rows = await q(`select ${col} v from ${table} where business_id = $1 order by id desc limit 2`, [bid])
  return (rows.length ? rows.map((r) => r.v) : [987654]).map((v) => uri.replace(/\{[^}]+\}/, encodeURIComponent(v)).replace(/\{[^}]+\}/g, '987654'))
}
let pass = 0; const bad = [], seen = {}
const check = (tag, ok, detail) => (ok ? pass++ : bad.push(`${tag}: ${String(detail).replace(/\s+/g, ' ').slice(0, 420)}`))
const page = (html) => hostUnify(html).replace(/(csrf-token" content=")[^"]+/g, '$1').replace(/nonce="[^"]+"/g, '').trim()
/** ساعةُ النسخة الاحتياطيّة في اسمها ومتنها: الشكلُ واحدٌ والفرقُ لا يتجاوز دقيقة، ثمّ تُوحَّد */
function clock(l, n, from) {
  const NAME = /backup-\d+-(\d{4}-\d\d-\d\d)-(\d\d)(\d\d)(\d\d)/, a = l.h['content-disposition']?.match(NAME), b = n.h['content-disposition']?.match(NAME); if (!a || !b) return
  const t = (m) => Date.parse(`${m[1]}T${m[2]}:${m[3]}:${m[4]}Z`), [x, y] = [l, n].map((r) => r.buf.toString().match(/"exported_at": "([^"]+)"/)); if (!x || !y || Math.abs(t(a) - t(b)) > 60000 || Math.abs(Date.parse(x[1]) - Date.parse(y[1])) > 60000) return
  n.h['content-disposition'] = n.h['content-disposition'].replace(b[0], a[0].replace(/-\d+-/, b[0].match(/-\d+-/)[0])); n.buf = Buffer.from(n.buf.toString().replace(y[0], x[0]))
  // وسطرُ «نزّل نسخة» الذي كتبه كلُّ نظامٍ لنفسه داخلٌ في النسخة: رقمُه ووقتُه له، وما بقي منه يُقارَن
  for (const r of [l, n]) r.buf = Buffer.from(r.buf.toString().replace(/"id": (\d+),(?=\s+"business_id": \d+,\s+"user_id": \d+,\s+"user_name")([\s\S]*?\n        \})/g, (all, id, rest) => (Number(id) > from ? '"id": «جديد»,' + rest.replace(/("(?:created|updated)_at": )"[^"]+"/g, '$1«الآن»') : all)))
}
const SQL = 'select business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip from activity_logs where id > $1 order by id'
const top = async () => (await q('select coalesce(max(id), 0) m from activity_logs'))[0].m
async function raw(base, jar, path, json) {
  const r = await fetch(base + path, { redirect: 'manual', headers: { Cookie: jar.ck(), Accept: json ? 'application/json' : 'text/html', Referer: L + '/admin/settings' } }), h = Object.fromEntries(['content-type', 'content-disposition', 'cache-control', 'x-frame-options', 'x-content-type-options', 'referrer-policy'].map((k) => [k, r.headers.get(k)]))
  return { status: r.status, h, buf: Buffer.from(await r.arrayBuffer()), missing: r.headers.get('x-t5-not-ported'), to: hostUnify(r.headers.get('location') ?? '') }
}
async function both(who, jar, path, { json = false } = {}) {
  const from = await top(), out = []
  for (const b of [L, N]) { out.push([await raw(b, jar, path, json), await q(SQL, [from])]); await q('delete from activity_logs where id > $1', [from]) }
  const [[l, lLog], [n, nLog]] = out, tag = `${who} ${path}${json ? ' json' : ''}`, type = l.h['content-type'] ?? ''
  clock(l, n, from)
  ;(seen[who] ??= {})[l.status] = (seen[who][l.status] ?? 0) + 1
  check(`${tag} الحالة`, l.status === n.status && !n.missing && l.to === n.to, `${l.status} ${l.to} ≠ ${n.status} ${n.to} ${decodeURIComponent(n.missing ?? '')} ${n.status >= 400 ? n.buf.toString().slice(0, 160) : ''}`)
  check(`${tag} الترويسات`, JSON.stringify(l.h) === JSON.stringify(n.h), `${JSON.stringify(l.h)} ≠ ${JSON.stringify(n.h)}`)
  // «عودة» لا جسمَ لها يُقارَن
  if (l.status === n.status && ![301, 302, 303].includes(l.status)) {
    const d = /spreadsheet/.test(type) ? xlsxDiff(l.buf, n.buf) : /pdf/.test(type) ? (n.buf.subarray(0, 5).toString() === '%PDF-' ? null : 'ليس PDF') : page(l.buf.toString()) === page(n.buf.toString()) ? null : `${l.buf.length} ≠ ${n.buf.length} «${page(n.buf.toString()).slice(0, 160)}»`
    check(`${tag} المحتوى`, d === null, d)
  }
  check(`${tag} السجلّ`, JSON.stringify(lLog) === JSON.stringify(nLog), `${JSON.stringify(lLog)} ≠ ${JSON.stringify(nLog)}`)
  check(`${tag} السجلُّ يسمّي مدير المنصّة`, nLog.every((r) => r.impersonator_id && r.impersonator_name), JSON.stringify(nLog)); return { l, logged: lLog.length }
}
const post = async (jar, path) => { const r = await fetch(L + path, { method: 'POST', redirect: 'manual', headers: { Cookie: jar.ck(), Referer: L + '/admin/dashboard', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) } }); jar.ab(r); return r.status }
const names = [...listed('REQUIRED').map((n) => [n, true]), ...listed('DOCUMENTS').map((n) => [n, false])], keep = await q('select id, status from businesses where id = 2'); let logged = 0
try {
  // متجرٌ يعمل بعين مالكه ومحاسبه، ثمّ متجرٌ معطَّل: الدعمُ يقرأ فيه ويصدّر، ولا يكتب
  for (const [who, bid, off] of [['admin_a', 1], ['accountant_a', 1], ['admin_b', 2, true]]) {
    if (off) await q("update businesses set status = 'معطل' where id = $1", [bid])
    dropJar('super'); const jar = await jarOf('super'), [{ id }] = await q('select id from users where email = $1', [who + '@poc.test']), st = await post(jar, `/super-admin/users/${id}/impersonate`); check(`${who} بدءُ الدعم`, st < 400, st); await fetchPage(L, jar, '/admin/reports')
    for (const [name, required] of names) {
      if (!ONLY.test(name)) continue
      if (!manifest[name]) { check(name, false, 'ليس في الكشف'); continue }
      const uris = await fill(name, manifest[name], bid)
      for (const u of uris) logged += (await both(`دعم:${who}`, jar, `${u}?expected_business_id=${bid}`)).logged
      // رابطٌ من متجرٍ آخر، ورابطٌ بلا رقم: يقف قبل المتحكّم ولا يُكتب سطر
      for (const json of [false, true]) { const { l, logged: k } = await both(`دعم:${who} متجرٌ آخر`, jar, `${uris[0]}?expected_business_id=99`, { json }); check(`${who} ${name} 409`, l.status === 409 && k === 0, `${l.status} ${k}`) }
      if (required) { const { l } = await both(`دعم:${who} بلا رقم`, jar, uris[0]); check(`${who} ${name} بلا رقم 409`, l.status === 409, l.status) }
    }
    dropJar('super')
  }
} finally { await q('update businesses set status = $1 where id = 2', [keep[0].status]) }
if (at < 0) check('كُتبت سطورُ تصديرٍ تُقارَن', logged > 20, logged)
console.table(seen); const by = {}; for (const x of bad) { const k = x.replace(/^\S+ (متجرٌ آخر |بلا رقم )?/, '').replace(/\?.*?( json)? (الحالة|الترويسات|المحتوى|السجلّ|السجلُّ[^:]*):.*/s, ' $2'); by[k] = (by[k] ?? 0) + 1 }
console.log(by); for (const x of bad.slice(0, 15)) console.log('✗', x)
await db.end(); console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c2-support-exports] ${pass} فحصًا صحيحًا، ${bad.length} خللًا، ${logged} سطرَ سجلّ`); process.exit(bad.length ? 1 : 0)
