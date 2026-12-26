// C9 — صفحاتُ القراءة: كلُّ فاعلٍ × لغتان × HTML/XHR × استعلامات. كلُّ الخصائص بعمق عدا auto/known-gaps.json.
//   node c9/pages.mjs [--only نمط] [--full]
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, OUT, q, stub, world } from './world.mjs'
import { GOOGLE } from './google_stub.mjs'
const at = process.argv.indexOf('--only'), only = at > 0 ? new RegExp(process.argv[at + 1]) : /./, FULL = process.argv.includes('--full')
const ACTORS = ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'c9_market', 'c9_web', 'c9_conf', 'c9_integ', 'c9_bound', 'c9_ribbon', 'support:admin_a', 'support:admin_c']
const PERIODS = ['?range=today', '?range=month', '?period=month&month=2026-11', '?period=custom&from=2026-01-01&to=2026-12-20', '?period=year&year=2024', '?period=yesterday', '?period=bogus', '?range=zzz&page=2']
const DEEP = { '/admin/marketing/loyalty': PERIODS, '/admin/marketing/coupons': PERIODS, '/admin/marketing/reviews': [...PERIODS, '?q=ممتاز', '?q=100%25', '?q=%20كاتب%201%20&page=2', '?q=0', '?status=منشور&rating=5', '?status[]=معلّق&rating[]=3', '?type=product', '?type=order&sort=rating&dir=asc', '?type=x&sort=author&dir=desc', '?sort=status', '?sort=nope&dir=asc', '?per_page=5&page=3', '?per_page=1000', '?per_page=abc', '?per_page=-3&page=99', '?q=&status=&page=0'],
  '/admin/integrations/google-business': ['?stars=5', '?stars=9&branch=abc', '?unanswered=1', '?branch={{b1}}&page=2', '?branch={{bother}}', '?branch={{b2}}&unanswered=0&stars[]=1', '?page=77'] }
const PAGES = () => ['/admin/marketing', '/admin/marketing/website', '/admin/marketing/loyalty', '/admin/marketing/coupons', '/admin/marketing/reviews', '/admin/marketing/seo', '/admin/integrations/google', '/admin/integrations/google-business', ...['', '/editor', `/editor/${id.page_about}`, '/editor?panel=design', '/editor/999999', '/pages', '/design', '/domain', '/settings', '/shop', '/seo', '/seo/store', '/legal', '/products', '/products?q=ورد', '/products?q=100%25'].map((p) => '/admin/website' + encodeURI(p).replace('%2525', '%25'))].filter((p) => only.test(p))
const canon = (r, who) => (who === 'super' && r.page?.props && (r.page.props.csrf = null), r)
/** ترتيبٌ بعمودٍ تتكرّر قيمُه بلا كاسر (LARAVEL-DIFFERENCES › C9 أ): ترتيبُ القيم صارم، والمتعادلون مجموعةٌ بصفوفهم كاملة؛ والمجموعةُ المقطوعة على حدّ الصفحة بمفتاحها وعددها، وما اجتمع منها في الجانبين صفًّا صفًّا */
const rid = (r) => r.id ?? r.value, byId = (x, y) => rid(x) - rid(y)
function ties(rows, key, other, { head, tail }) {
  const g = []; for (const r of rows) { const k = key(r); g.length && g.at(-1).key === k ? g.at(-1).rows.push(r) : g.push({ key: k, rows: [r] }) }
  const there = new Set(other.map(rid))
  return g.map((x, i) => ({ key: x.key, n: x.rows.length, rows: ((i === 0 && head) || (i === g.length - 1 && tail) ? x.rows.filter((r) => there.has(rid(r))) : x.rows).sort(byId) }))
}
const SORTED = { author: (r) => r.author, rating: (r) => r.rating, status: (r) => r.status }
function untie(path, a, b) {
  const p = a.page?.props, r = b.page?.props; if (!path.startsWith('/admin/marketing/reviews') || !p?.reviews || !r?.reviews) return
  const cut = { head: p.pagination.current_page > 1, tail: p.pagination.current_page < p.pagination.last_page }, key = SORTED[p.filters.sort], before = [p.reviews, r.reviews]
  if (key) { p.reviews = ties(before[0], key, before[1], cut); r.reviews = ties(before[1], key, before[0], cut) }
  for (const k of ['products', 'customers']) { const was = [p[k], r[k]]; p[k] = ties(was[0], (o) => o.label ?? o.name, was[1], { tail: true }); r[k] = ties(was[1], (o) => o.label ?? o.name, was[0], { tail: true }) }
}
let n = 0; const bad = [], gp = gaps(); if (process.argv.includes('--shared')) gp.props = gp.props.filter((x) => x.path === 'liveStamp') /* والمشتركاتُ الثماني معها */
await world([...ACTORS, 'node:super'], async () => {
  await stub(GOOGLE)
  // ما تكتبه القراءةُ أوّلَ مرّةٍ (ختمُ المزامنة والذاكرة) لا يُنسب لمن سبق: تُسخَّن مرّةً لكلّ متجر
  for (const who of ['admin_a', 'admin_b', 'admin_e']) for (const p of ['/admin/integrations/google', '/admin/marketing/seo']) await fetchPage(L, await actor(who), p, {})
  const orig = await q('select id, locale from users')
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    const one = async (who) => {
      const jar = who === 'guest' ? null : await actor(who), node = who === 'super' ? await actor('node:super') : jar
      const paths = PAGES().flatMap((p) => [p, ...(['admin_a', 'c9_bound'].includes(who) ? (DEEP[p] ?? []).map((s) => p + encodeURI(s.replace(/\{\{(\w+)\}\}/g, (_, k) => id[k])).replace(/%25(\d\d)/g, '%$1')) : [])])
      for (const path of paths) for (const xhr of [false, true]) {
        if (!FULL && xhr !== (locale === 'en')) continue
        const a = canon(await fetchPage(L, jar, path, { xhr }), who), b = canon(await fetchPage(N, node, path, { xhr }), who); untie(path, a, b); const diffs = compareResponses(a, b, gp).diffs.filter((d) => !(a.status === 422 && !a.page && /^(body-html|header\.content-type|ctype)$/.test(d.path))) // صفحةُ 422 في المرجع صفحةُ التصحيح (APP_DEBUG)
        n++
        if (diffs.length) bad.push({ who, locale, path, xhr, diffs: diffs.slice(0, 5) })
      }
    }
    const all = ['guest', ...ACTORS]
    for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(one))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
const kinds = {}
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, xhr: b.xhr, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 30)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 500))
writeFileSync(resolve(OUT, 'pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] الصفحات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
