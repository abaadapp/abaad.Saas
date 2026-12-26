// C6 — صفحاتُ القراءة في العالم المبذور: كلُّ فاعلٍ × لغتان × معرّفات (متجره، جاره، غائب) × استعلامات؛ العربيّةُ HTML والإنجليزيّةُ XHR. كلُّ الخصائص بعمقٍ عدا auto/known-gaps.json.
//   node c6/pages.mjs      ويكتب c6/ACCESS-MATRIX.md: قرارُ كلّ مسارٍ لكلّ فاعلٍ كما يردّه Laravel (وطابقه Node)
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { POC } from './lib.mjs'
import { actor, fetchPage, id, L, N, q, world } from './world.mjs'
const ACTORS = ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'admin_b', 'admin_c', 'c6_view', 'c6_issue', 'c6_none', 'c6_finance', 'c6_nobiz', 'support:admin_a']
const xsrf = (jar) => decodeURIComponent(jar?.c['XSRF-TOKEN'] ?? '')
export const PAGES = () => {
  const all = (o) => [...Object.values(o), 999999]
  return ['/admin/projects', '/admin/projects?status=معلّق&q=مشروع', '/admin/quotations', '/admin/quotations?page=2&state=مُرسل', '/admin/quotations?q=تكرار&per_page=50', '/admin/quotations/create', '/admin/delivery-notes', '/admin/delivery-notes?q=x', '/admin/customer-invoices/corrections', '/admin/integrations/paymob', '/admin/customer-invoices', '/admin/customer-invoices?state=متأخرة&q=9100', '/admin/customer-invoices?range=month&per_page=50',
    '/admin/customer-invoices/create', '/admin/customer-invoices/sales', '/admin/customer-invoices/pos-sales', '/admin/customer-invoices/website-orders', '/admin/customer-payments/1', '/admin/customer-invoices/credit-notes/1', '/admin/customer-invoices/debit-notes/1', '/admin/customer-invoices/1/attachments/1',
    ...[id.invoice.part, id.invoice.other, 999999].flatMap((x) => [`/admin/customer-invoices/${x}`, `/admin/customer-invoices/${x}/edit`]),
    ...all(id.project).map((x) => `/admin/projects/${x}`), ...all(id.quote).flatMap((x) => [`/admin/quotations/${x}`, `/admin/quotations/${x}/edit`])]
}
/** كتاباتٌ لا تكتب (معرّفٌ غائب أو جسمٌ فارغ): قرارُ الباب وحده */
export const DOORS = [['POST', '/admin/projects'], ['PUT', '/admin/projects/999999'], ['DELETE', '/admin/projects/999999'], ['POST', '/admin/projects/999999/invoices'], ['POST', '/admin/quotations'], ['PUT', '/admin/quotations/999999'], ['DELETE', '/admin/quotations/999999'],
  ['POST', '/admin/quotations/999999/status'], ['POST', '/admin/quotations/999999/convert'], ['POST', '/admin/customer-invoices/999999/delivery-notes'], ['POST', '/admin/delivery-notes/999999/cancel'], ['POST', '/admin/customer-payments'], ['POST', '/admin/customer-payments/999999/cancel'],
  ['POST', '/admin/customer-invoices/999999/issue'], ['POST', '/admin/customer-invoices/999999/cancel'], ['POST', '/admin/customer-invoices/999999/credit-note'], ['POST', '/admin/customer-invoices/customers'], ['POST', '/admin/customer-invoices/default-customer'], ['POST', '/admin/customer-invoices/credit-notes/999999/order'],
  ['POST', '/admin/customer-invoices'], ['POST', '/admin/customer-invoices/preview'], ['POST', '/admin/customer-invoices/branding'], ['PUT', '/admin/customer-invoices/999999'], ['POST', '/admin/customer-invoices/999999/edit/preview'], ['POST', '/admin/customer-invoices/999999/replace'], ['POST', '/admin/customer-invoices/999999/attachments'], ['DELETE', '/admin/customer-invoices/999999/attachments/999999'],
  ['POST', '/admin/customer-invoices/999999/boutique-pieces'], ['POST', '/admin/customer-invoices/999999/remind'], ['POST', '/admin/customer-invoices/999999/whatsapp-send'], ['POST', '/admin/customer-invoices/999999/preparation'], ['DELETE', '/admin/customer-invoices/999999/preparation'], ['POST', '/admin/customer-invoices/999999/preparation/activate'], ['POST', '/admin/customer-invoices/999999/payment-link'], ['POST', '/admin/customers/999999/payment-link'],
  ...['approve', 'reject', 'withdraw'].map((x) => ['POST', `/admin/customer-invoices/corrections/999999/${x}`])]
let n = 0
if (import.meta.main) {
const bad = [], gp = gaps(), matrix = {}
const verdict = (r, read) => (r.status === 302 || r.status === 303 ? (read || /subscription|super-admin/.test(r.location ?? '') ? `→ ${r.location.replace(/\?.*/, '')}` : 'مرّ') : r.status === 403 ? '403' : r.status === 404 ? 'مرّ (404)' : r.status === 200 ? 'مرّ' : String(r.status))
await world([...ACTORS, 'node:super'], async () => {
  const orig = await q('select id, locale from users')
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    const one = async (who) => {
      const jar = who === 'guest' ? null : await actor(who), node = who === 'super' ? await actor('node:super') : jar // وميضُ المنع يُستهلك في الطلب التالي: جلسةٌ لكلّ نظام
      const check = async (key, path, options) => {
        const l = await fetchPage(L, jar, path, options(jar)), m = await fetchPage(N, node, path, options(node))
        for (const x of [l, m]) for (const k of ['form_token', 'edit_token']) if (/^[0-9a-f-]{36}$/.test(x.page?.props?.[k] ?? '')) x.page.props[k] = '«uuid»'
        if (who === 'super' && l.page?.props && m.page?.props) l.page.props.csrf = m.page.props.csrf = null
        n++
        const { diffs } = compareResponses(l, m, gp)
        if (diffs.length) bad.push({ who, locale, path: key, diffs: diffs.slice(0, 5) })
        return l
      }
      for (const path of PAGES()) {
        const l = await check(path, path, () => ({ xhr: locale === 'en' }))
        if (!path.includes('?')) (matrix['GET ' + path.replace(/\/\d+/, '/{id}')] ??= {})[who] ??= verdict(l, true)
      }
      for (const [method, path] of locale === 'ar' ? DOORS : []) {
        const l = await check(`${method} ${path}`, path, (j) => ({ xhr: true, method, body: '{}', headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(j), 'Referer': L + '/admin/dashboard' } }))
        ;(matrix[`${method} ${path.replace('/999999', '/{id}')}`] ??= {})[who] ??= verdict(l)
      }
      if (jar) await fetchPage(L, jar, '/admin/projects') // يستهلك وميضَ آخر بابٍ قبل المقارنة التالية
    }
    const all = ['guest', ...ACTORS]
    for (let i = 0; i < all.length; i += 5) await Promise.all(all.slice(i, i + 5).map(one))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
const kinds = {}
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 40)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 600))
const who = ['guest', ...ACTORS], doors = Object.keys(matrix).sort()
const table = `# مسار × فاعل (مولَّد: \`node c6/pages.mjs\` — لا يُحرَّر)\n\nقرارُ Laravel لكلّ مسارٍ وطابقه Node. «مرّ» = بلغ المعالج؛ 404 لمعرّفٍ غائب بعد الباب. الفعلُ داخل المتحكّم (\`customerPayment.create\`…) يظهر 403 كذلك.\n\n| المسار | ${who.join(' | ')} |\n|---|${who.map(() => '---').join('|')}|\n` + doors.map((d) => `| \`${d}\` | ${who.map((w) => matrix[d][w] ?? '—').join(' | ')} |`).join('\n') + '\n'
const file = resolve(POC, 'c6/ACCESS-MATRIX.md')
let same = true
try { same = readFileSync(file, 'utf8') === table } catch { /* أوّلُ توليد */ }
if (!same) console.log('  ! ACCESS-MATRIX.md تبدّل عن المودَع')
writeFileSync(file, table)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c6] الصفحات والأبواب — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
}
