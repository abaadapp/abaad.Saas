// C6 — أوراقُ القسم على الخادمين: ما ترسمه C15 مربوطٌ بمساراتنا (c6/hooks.py) ولا 501 فيها. الحالةُ والنوعُ واسمُ الملفّ وعددُ الصفحات وما يُكتب في السجلّ؛ أمّا محتوى الورقة فعند C15 (c15/run.sh)
//   node c6/pdfs.mjs
import { q, actor, id, L, N, state, world } from './world.mjs'
const ACTORS = ['admin_a', 'c6_view', 'c6_none', 'admin_b'], bad = [], I = '/admin/customer-invoices'
const pages = (b) => (b.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length
const cookie = (jar) => Object.entries(jar.c).map(([k, v]) => `${k}=${v}`).join('; ')
async function ask(base, who, path) {
  const r = await fetch(base + path, { headers: { Cookie: cookie(await actor(who)) }, redirect: 'manual' }), b = Buffer.from(await r.arrayBuffer()), pdf = b.subarray(0, 5).toString() === '%PDF-'
  // ما ليس ورقةً حالتُه وحدها هنا: صفحةُ الرفض من الحارس المشترك
  return { status: r.status, ...(pdf ? { type: r.headers.get('content-type'), name: r.headers.get('content-disposition'), pages: pages(b) || 'مضغوطة' } : { pdf: false }) }
}
let n = 0
await world(ACTORS, async () => {
  const ids = async (t) => (await q(`select id from ${t} order by id`)).map((r) => r.id)
  const all = async (t, path) => (await ids(t)).map(path)
  const paths = [...(await all('customer_invoices', (x) => `${I}/${x}/pdf`)), ...(await all('customer_credit_notes', (x) => `${I}/credit-notes/${x}/pdf`)), `${I}/debit-notes/999999/pdf`, `${I}/999999/pdf`, `${I}/sales/export-pdf`,
    ...(await all('customer_payments', (x) => `/admin/customer-payments/${x}/pdf`)), ...(await all('quotations', (x) => `/admin/quotations/${x}/pdf`)), ...(await all('delivery_notes', (x) => `/admin/delivery-notes/${x}/pdf`))]
  const logged = () => q('select action, description, subject_type, subject_id from activity_logs order by id desc limit 1')
  for (const who of ACTORS) for (const path of paths) {
    const out = []
    for (const side of [L, N]) { await state.restoreBaseline(); out.push({ ...(await ask(side, who, path)), wrote: await logged() }) }
    n++
    if (JSON.stringify(out[0]) !== JSON.stringify(out[1])) bad.push(`✗ ${who} ${path}\n    L=${JSON.stringify(out[0])}\n    N=${JSON.stringify(out[1])}`)
  }
})
for (const b of bad.slice(0, 20)) console.log(b)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c6] أوراقُ PDF — ${n} طلبًا، ${bad.length} مختلف`)
process.exit(bad.length ? 1 : 0)
