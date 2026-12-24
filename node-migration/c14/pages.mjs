// C14 — صفحاتُ القراءة: كلُّ فاعلٍ × لغتان × HTML/XHR × معرّفات (متجره، جاره، غائب، محذوف) × استعلامات. كلُّ الخصائص بعمق عدا auto/known-gaps.json.
//   node c14/pages.mjs [--only نمط] [--full: اللغتان × الصيغتان معًا بدل عربيّة/HTML وإنجليزيّة/XHR]
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, q, world } from './world.mjs'
import { prepareDisk, restoreDisk } from './disk.mjs'
import { OUT } from './lib.mjs'
import enrich from './pages_seed.mjs'
const at = process.argv.indexOf('--only'), only = at > 0 ? new RegExp(process.argv[at + 1]) : /./, FULL = process.argv.includes('--full')
const ACTORS = ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'inventory_a', 'manual_a', 'admin_b', 'admin_c', 'admin_e', 'p_noadjust', 'p_adjust', 'p_none', 'p_boutique', 'p_owner2', 'support:admin_a', 'support:admin_c']
const PAGES = () => {
  const P = '/admin/products', products = ['rose', 'loose', 'empty', 'service', 'bouquet', 'ribbon', 'dead', 'other', 'five', 'five2', 'piece', 'piecev']
  const lists = ['', '?q=ورده', '?q=C14-ROSE', '?q=٦٢٨%25', '?q=باقه مركبه&sort=name', '?q=red', '?category=هدايا', '?category=0', '?status=active', '?status=x&page=2', '?status=', '?stock=منخفض', '?stock=متوفر', '?stock=راكد', '?stock=نفد المخزون', '?stock=x', '?boutique=own', `?boutique=${id.bq1}`, '?boutique=999', '?boutique=x', '?sort=price&dir=asc', '?sort=qty', '?sort=zzz&dir=asc', '?sort=active&dir=asc&page=2', '?page=2', '?page=99', '?page=-1', '?page=x&b=1&a=', '?q=_!%25&z[]=1&z[]=2']
  return [...lists.map((x) => P + x.replace(/ /g, '%20')), `${P}/create`, `${P}/stock-feed`, ...products.flatMap((k) => [`${P}/${id[k]}`, `${P}/${id[k]}/edit`]), `${P}/999999`, `${P}/999999/edit`, ...seasonPages(P), ...['', '?period=2026-03', '?period=x'].map((x) => `${P}/boutiques${x}`), ...[id.bq1, id.bq2, id.bqoff, 999999].map((n) => `${P}/boutiques/${n}`), ...['', '/summary', '/orders/1', '/invoices/1'].map((x) => `${P}/boutiques/sales${x}`), `${P}/boutiques/invoice-review`, `${P}/boutiques/${id.bq1}/movements`].filter((p) => only.test(p))
}
const seasonPages = (P) => {
  const S = `${P}/seasons`, all = [8001, 8002, 8003, 8004, 8005, 8006, 8007, 8008]
  return [S, ...['upcoming', 'ended', 'active', 'inactive', 'x', ''].map((s) => `${S}?status=${s}`), ...all.map((n) => `${S}/${n}`), ...['?channel=pos', '?channel=website', '?channel=unknown&cycle=2024', '?channel=x&cycle=2025', '?cycle=1999'].flatMap((x) => [`${S}/8003${x}`, `${S}/8001${x}`]), `${S}/8001/products`, `${S}/8001/products?q=وردة`, `${S}/8002/products?q=C14_%25`, `${S}/999/products`]
}
/** المصفوفةُ كلُّها لمن تختلف عندهم الصفحة؛ وللباقين عيّنةٌ تُثبت المنع والقسم */
const EVERY = ['admin_a', 'admin_b', 'admin_e', 'p_boutique', 'p_noadjust']
const sample = (pages) => pages.filter((p, i) => i % 6 === 0 || /create|edit$/.test(p) && p.includes(id.rose))
const canon = (r, who) => {
  if (who === 'super' && r.page?.props) r.page.props.csrf = null
  if (r.json?.updated_at) r.json.updated_at = /^\d\d:\d\d:\d\d$/.test(r.json.updated_at) ? '«now»' : r.json.updated_at
  if (r.status >= 400 && r.json) for (const k of ['exception', 'file', 'line', 'trace']) delete r.json[k] // APP_DEBUG في المرجع وحده
  return r
}
let n = 0; const bad = [], gp = gaps()
await world([...ACTORS, 'node:super'], async () => {
  prepareDisk(await enrich(q, id))
  try {
    const pages = PAGES(), orig = await q('select id, locale from users')
    for (const locale of ['ar', 'en']) {
      await q('update users set locale = $1', [locale])
      const one = async (who) => {
        const jar = who === 'guest' ? null : await actor(who)
        const node = who === 'super' ? await actor('node:super') : jar // وميضُ المنع يُستهلك في الطلب التالي: جلسةٌ لكلّ نظام
        for (const path of FULL || EVERY.includes(who) ? pages : sample(pages)) for (const xhr of [false, true]) {
          if (!FULL && xhr !== (locale === 'en')) continue
          n++
          const { diffs } = compareResponses(canon(await fetchPage(L, jar, path, { xhr }), who), canon(await fetchPage(N, node, path, { xhr }), who), gp)
          if (diffs.length) bad.push({ who, locale, path, xhr, diffs: diffs.slice(0, 5) })
        }
      }
      const everyone = ['guest', ...ACTORS]
      for (let i = 0; i < everyone.length; i += 5) await Promise.all(everyone.slice(i, i + 5).map(one))
    }
    for (const u of orig) await q('update users set locale = $2 where id = $1', [u.id, u.locale])
  } finally { restoreDisk() }
})
const kinds = {}
for (const b of bad) for (const d of b.diffs) (kinds[`${b.path.replace(/\d+/g, '#')} ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: b.who, locale: b.locale, xhr: b.xhr, path: b.path, ...d })
for (const [k, v] of Object.entries(kinds).slice(0, 40)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 600))
writeFileSync(resolve(OUT, 'pages.json'), JSON.stringify(bad, null, 1))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c14] الصفحات — ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
