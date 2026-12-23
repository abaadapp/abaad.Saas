// C11 — صفحاتُ القراءة: كلُّ فاعلٍ × لغتان × معرّفات (متجره، جاره، غائب) × استعلامات. كلُّ الخصائص بعمق عدا auto/known-gaps.json؛ والمرفقاتُ بايتًا ببايت.
//   node c11/pages.mjs [--only نمط] [--actors a,b] [--full: اللغتان × الصيغتان معًا بدل عربيّة/HTML وإنجليزيّة/XHR]
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps, sha } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, OUT, q, T, world } from './world.mjs'
const opt = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : null }
const only = new RegExp(opt('--only') ?? '.'), FULL = process.argv.includes('--full')
/** حيث البيانات: كلُّ الاستعلامات */
const DEEP = ['admin_a', 'admin_b', 'admin_e', 'accountant_a', 'c11_buyer', 'c11_blind', 'c11_payer', 'c11_boss2', 'support:admin_a']
const WIDE = ['super', 'psales', 'manager_a', 'inventory_a', 'sales_a', 'cashier_a', 'manual_a', 'manualempty_a', 'c11_hidden', 'c11_approver', 'c11_reverser', 'admin_c', 'admin_d', 'support:admin_c']
const wanted = opt('--actors')?.split(',')
const enc = encodeURIComponent
function pages() {
  const plain = ['/admin/purchases', '/admin/purchases/orders', '/admin/purchases/create', '/admin/purchases/invoices', '/admin/purchases/settlements', '/admin/suppliers', '/admin/suppliers/import/preview',
    ...['po_draft', 'po_open', 'po_part', 'po_done', 'po_reject', 'po_ahead', 'po_d1', 'po_d2', 'po_e'].map((k) => `/admin/purchases/${id[k]}`),
    ...['inv_wait', 'inv_done', 'inv_free', 'inv_no', 'inv_void', 'inv_ahead', 'm1', 'm5', 'd1', 'd3', 'd4', 'd5', 'e1', 'e2'].map((k) => `/admin/purchases/invoices/${id[k]}`),
    ...['set_prev', 'set_more', 'set_now'].map((k) => `/admin/purchases/settlements/${id[k]}`),
    '/admin/purchases/999999', '/admin/purchases/invoices/999999', '/admin/purchases/settlements/999999',
    `/admin/purchases/${id.po_open}/attachment`, `/admin/purchases/${id.po_draft}/attachment`, `/admin/purchases/${id.po_done}/receipt-file`, `/admin/purchases/invoices/${id.inv_wait}/attachment`, `/admin/inventory/receipts/${id.grn_part}/attachment`, '/admin/purchases/999999/attachment',
    ...['1', '2', '5', 'x', '0', ''].map((b) => `/admin/purchases/${id.po_open}/attachment?expected_business_id=${b}`)]
  const queries = [
    ...['period=all', 'period=month&month=' + T.old.slice(0, 7), 'range=year', 'range=today', 'month=all', 'month=' + T.today.slice(0, 7), 'period=custom&from=' + T.old + '&to=' + T.today, 'period=nope', 'supplier=' + id.s1, 'supplier=' + id.s2b, 'supplier=0', 'supplier=', 'period=all&supplier=' + id.s1, 'period=previous_month'].map((s) => '/admin/purchases?' + s),
    ...['period=all', 'range=week', 'range=today', 'period=year&year=2026', 'period=custom&from=2026-13-01', 'q=PO-000002', 'q=%25%25', 'period=previous_year'].map((s) => '/admin/purchases/orders?' + s),
    '/admin/purchases/create?from=reorder', '/admin/purchases/create?from=x',
    ...['q=F-10', 'q=100%25', `q=${enc('مزارع')}`, `q=${enc('جزئي')}`, `status=${enc('مدفوع')}`, `status=${enc('جزئي')}`, 'status=0', `approval=${enc('معتمد')}`, `approval=${enc('بانتظار الاعتماد')}`, `supplier=${id.s1}`, `supplier=${id.s2b}`, 'sort=total&dir=asc', 'sort=total', 'sort=reference&dir=asc', 'sort=issued_at', 'sort=nope', 'sort=status&dir=asc&per_page=100', 'per_page=2', 'per_page=2&page=2&q=F', 'per_page=2&page=3', 'per_page=0', 'per_page=abc', 'per_page=500', 'page=99', 'page=-1', 'page=1.5', 'per_page=2&a[]=1&a[]=2&z=&b=%20x', `nature=stock`, 'nature=operating', 'nature=nope', 'branch=3', 'branch=x', 'branch=0',
      ...['مسودة', 'معتمد', 'ضمن التسوية الشهرية', 'مستحق', 'مدفوع جزئيًا', 'مدفوع بالكامل', 'ملغى', 'مرفوض', 'غيره'].map((s) => 'state=' + enc(s))].map((s) => '/admin/purchases/invoices?' + s),
    ...[`q=${enc('الجبل')}`, 'q=9123', 'q=ahmed', 'sort=name&dir=asc', 'sort=name', 'sort=orders_count', 'sort=orders_count&dir=asc', 'sort=x', 'page=2', 'page=0', 'range=year', 'range=today', 'period=all', 'q=&sort='].map((s) => '/admin/suppliers?' + s),
  ]
  return { plain: plain.filter((p) => only.test(p)), queries: queries.filter((p) => only.test(p)) }
}
const canon = (r) => { const p = r.page?.props; if (!p) return r; if (p.formToken) p.formToken = /^[0-9a-f-]{36}$/.test(p.formToken) ? '«uuid»' : p.formToken; delete p.csrf; return r }
let n = 0; const bad = [], gp = gaps(), kinds = {}, why501 = {}
const actors = [...DEEP, ...WIDE].filter((a) => !wanted || wanted.includes(a))
await world([...actors, ...actors.filter((a) => a === 'super').map((a) => 'node:' + a)], async () => {
  const { plain, queries } = pages(), orig = await q('select id, locale from users')
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    const one = async (who) => {
      const jar = who === 'guest' ? null : await actor(who), node = who === 'super' ? await actor('node:super') : jar // وميضُ المنع يُستهلك في الطلب التالي
      for (const j of new Set([jar, node])) if (j) await fetchPage(L, j, '/admin/suppliers') // ما بقي من وميض البذرة
      for (const path of DEEP.includes(who) ? [...plain, ...queries] : plain) for (const xhr of [false, true]) {
        if (!FULL && xhr !== (locale === 'en')) continue
        const a = canon(await fetchPage(L, jar, path, { xhr })), b = canon(await fetchPage(N, node, path, { xhr }))
        n++
        if (b.notPorted) (why501[decodeURIComponent(b.notPorted).replace(/\d+/g, '#')] ??= 0, why501[decodeURIComponent(b.notPorted).replace(/\d+/g, '#')]++)
        const { diffs } = compareResponses(a, b, gp)
        if (/attachment|receipt-file/.test(path) && a.status === 200 && sha(a.text) !== sha(b.text)) diffs.push({ path: 'bytes', laravel: a.bytes, node: b.bytes })
        if (diffs.length) bad.push({ who, locale, path, xhr, diffs: diffs.slice(0, 5) })
      }
    }
    const all = ['guest', ...actors]
    for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(one))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#').replace(/\?.*/, '')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 40)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 500))
for (const [k, v] of Object.entries(why501)) console.log(`  501 ${v}× ${k}`)
writeFileSync(resolve(OUT, 'pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c11] الصفحات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
