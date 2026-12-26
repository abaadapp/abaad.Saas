// C8 — صفحاتُ القراءة: كلُّ فاعلٍ × لغتان × HTML/XHR × معرّفات واستعلامات. كلُّ الخصائص بعمق عدا auto/known-gaps.json، وما كتبته القراءةُ من صفوف.
//   node c8/pages.mjs [--only=نمط] [--shard=1/3]
import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, POC, q, world } from './world.mjs'
const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const only = new RegExp(arg('only') ?? '.'), [part, parts] = (arg('shard') ?? '1/1').split('/').map(Number)
/** صاحبُ المتجر 1 يرى كلَّ شيء؛ ومن سواه يُختبر على عيّنةٍ من الروابط */
const DEEP = ['admin_a', 'admin_b', 'c2-big'], OTHERS = ['guest', 'super', 'manager_a', 'accountant_a', 'cashier_a', 'sales_a', 'manualempty_a', 'admin_c', 'admin_e', 'c8_cust', 'c8_custset', 'support:admin_a', 'support:admin_c', 'support:admin_e', 'c8_share', 'c8_manage', 'c8_noportal', 'c8_branch', 'c8_prep', 'c8_prepb1', 'c8_prepgone', 'c8_prepall', 'c8_preplive']
const ids = async (sql) => (await q(sql)).map((r) => Number(r.id))
async function pagesOf(who) {
  const bid = { admin_a: 1, admin_b: 2, 'c2-big': 7, admin_e: 5, 'support:admin_e': 5, c8_share: 5, c8_manage: 5, c8_noportal: 5 }[who] ?? 1, deep = DEEP.includes(who)
  const customers = await ids(`select c.id from customers c where business_id = ${bid} order by (select count(*) from orders o where o.customer_id = c.id) desc, (select count(*) from customer_invoices i where i.customer_id = c.id) desc, id desc limit ${deep ? 25 : bid === 5 ? 9 : 3}`)
  const links = await ids(`select id from customer_payment_links where business_id = ${bid} order by id limit ${deep ? 20 : 2}`)
  const C = '/admin/customers', O = '/admin/orders', B = '/admin/preparation'
  const wide = [C, `${C}?missing=phone`, O, `${O}?channel=payment_link`, ...customers.map((n) => `${C}/${n}`), ...links.map((n) => `${O}/collections/${n}`), `${C}/999999`, `${C}/99999999999999999999`, `${O}/collections/999999`, B, `${B}?when=today`, `${C}/${id['u_جار']}`, `${C}/${id['u_محذوف']}`]
  // صفحةُ الطلب: كلُّ طلبات القسم في متجره (بوتيك، آجل، مصحَّح، ملغى، مخصَّص…) وعيّنةٌ من بيع C2، وما ليس له
  const orders = async (where, limit) => (await q(`select number from orders where business_id = ${bid} and ${where} order by id desc limit ${limit}`)).map((r) => `${O}/${encodeURIComponent(r.number)}`)
  wide.push(...(await orders("client_uuid like 'c8-%'", deep ? 200 : bid === 5 && who === 'admin_e' ? 75 : 6)), ...(await orders("client_uuid not like 'c8-%' or client_uuid is null", deep ? 60 : 3)), ...(await orders("exists (select 1 from order_items i where i.order_id = orders.id and i.boutique_id is not null)", deep ? 25 : 3)), ...(await orders("exists (select 1 from customer_invoice_orders l where l.order_id = orders.id)", deep ? 25 : 2)), ...(await orders("branch_id is distinct from (select min(id) from branches where business_id = orders.business_id)", deep ? 10 : 2)), `${O}/${id.n_neighbour}`, `${O}/INV-999999`, `${O}/x`)
  if (!deep) return [...new Set(wide)]
  const names = (await q(`select name from customers where business_id = ${bid} order by id limit 2`)).map((r) => encodeURIComponent(r.name.slice(0, 5)))
  const numbers = (await q(`select number from orders where business_id = ${bid} order by id desc limit 1`)).map((r) => encodeURIComponent(r.number))
  const boards = ['overdue', 'today', 'tomorrow', 'upcoming', 'x', ''].flatMap((w) => [`${B}?when=${w}`, `${B}?when=${w}&type=delivery`]).concat(['pickup', 'z'].map((t) => `${B}?type=${t}`), [id.b1, id.b2, id.bother, 'x', '0'].flatMap((b) => [`${B}?branch=${b}`, `${B}?branch=${b}&type=pickup&when=upcoming`]), [`${B}?show=500`, `${B}?show=5000`, `${B}?from=400`, `${B}?show=x&from=-3`])
  return [...wide, ...boards,
    ...['name', 'orders', 'total_spent', 'last_order', 'points', 'x'].flatMap((s) => [`${C}?sort=${s}`, `${C}?sort=${s}&dir=asc&page=2`]), ...names.map((n) => `${C}?q=${n}`), `${C}?q=%25`, `${C}?q=9`, `${C}?q=&missing=language`, `${C}?missing=language&page=2`, `${C}?page=0`, `${C}?page=9999`,
    ...['range=year', 'range=all', 'range=today', 'period=all', 'period=month&month=2026-10', 'period=custom&from=2026-01-01&to=2026-06-30', 'period=month', 'period=previous_year', 'z=1&a=2'].flatMap((p) => [`${C}?${p}`, `${O}?${p}`]),
    ...['id', 'customer', 'employee', 'items_count', 'total', 'payment', 'date', 'scheduled'].flatMap((s) => [`${O}?sort=${s}`, `${O}?sort=${s}&dir=asc&page=2`, `${O}?sort=${s}&status=${encodeURIComponent('مكتمل')}`]),
    ...['today', 'tomorrow', 'upcoming', 'overdue', 'x', ''].map((w) => `${O}?when=${w}`), ...['pos', 'website', 'unknown', 'zzz', ''].map((c) => `${O}?channel=${c}`), ...['ملغي', 'جديد', 'جاهز'].map((s) => `${O}?status=${encodeURIComponent(s)}`), ...['نقدي', 'بطاقة', 'آجل'].map((s) => `${O}?payment=${encodeURIComponent(s)}`),
    ...numbers.flatMap((n) => [`${O}?q=${n}`, `${O}?q=${n}&channel=payment_link`]), ...names.flatMap((n) => [`${O}?q=${n}`, `${O}?q=${n}&channel=payment_link&sort=customer`]), `${O}?from=2026-01-01`, `${O}?to=2026-06-30&page=3`, `${O}?from=bad`, `${O}?channel=payment_link&sort=total&dir=asc`, `${O}?channel=payment_link&sort=id`, `${O}?channel=payment_link&sort=employee`, `${O}?page=2`, `${O}?page=3`]
}
let n = 0; const bad = [], gp = gaps(), kinds = {}
const actors = [...DEEP, ...OTHERS]
await world([...actors.filter((a) => a !== 'guest'), 'node:super'], async () => {
  const orig = await q('select id, locale from users')
  const plan = Object.fromEntries(await Promise.all(actors.map(async (a) => [a, (await pagesOf(a)).filter((p) => only.test(p))])))
  const jobs = actors.flatMap((who) => plan[who].map((path) => ({ who, path }))).filter((_, i) => i % parts === part - 1)
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    // جلسةُ الفاعل صفٌّ واحد: طلباتُه تتوالى، والفاعلون معًا
    const byActor = Object.values(Object.groupBy(jobs, (j) => j.who))
    const run = async (list) => { for (const { who, path } of list) {
      const jar = who === 'guest' ? null : await actor(who), node = who === 'super' ? await actor('node:super') : jar, xhr = locale === 'en'
      const [l, x] = [await fetchPage(L, jar, path, { xhr }), await fetchPage(N, node, path, { xhr })]
      // اللوحة: «بقي كذا دقيقة» و«قُرئت الساعة كذا» بين طلبين متتاليين
      if (l.page?.props?.fetchedAt && x.page?.props) { x.page.props.fetchedAt = l.page.props.fetchedAt; l.page.props.orders.forEach((a, i) => { const b = x.page.props.orders[i]; if (a.scheduled && b?.scheduled && Math.abs(a.scheduled.minutes_left - b.scheduled.minutes_left) <= 1) b.scheduled.minutes_left = a.scheduled.minutes_left }) }
      if (who === 'super') for (const r of [l, x]) if (r.page?.props) r.page.props.csrf = null
      // 422: Laravel هنا في وضع التصحيح فجسمُه أثرُ الاستثناء؛ جسمُ الإنتاج ثابتٌ مولَّد (ERRORS)
      const { diffs } = l.status === 422 ? { diffs: x.status === 422 ? [] : [{ path: 'status', laravel: 422, node: x.status }] } : compareResponses(l, x, gp); n++
      if (diffs.length) bad.push({ who, locale, path, diffs: diffs.slice(0, 6) })
    } }
    while (byActor.length) await Promise.all(byActor.splice(0, 5).map(run))
  }
  for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
})
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\?.*/, '').replace(/\d+/g, '#')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 40)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 700))
mkdirSync(resolve(POC, 'c8/results'), { recursive: true }); writeFileSync(resolve(POC, 'c8/results/pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c8] الصفحات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
