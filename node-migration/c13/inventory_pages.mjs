// شاشاتُ المخزون والإضافات كاملةً (كلُّ خصائص الصفحة) بين النظامين في الحالات التي كانت تُردّ 501: مرشّحاتُ الفترة، ومتجرٌ فيه بوتيك، وجلسةُ دعم، ورابطٌ فيه أقواس، ومتجرٌ بلا شجرة حسابات.
//   node c13/inventory_pages.mjs      بعد بذر T5 ‏(t5/seed.php)
import { createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { login, q, db, L, N, POC, sleep } from '../t3c/lib.mjs'

const A = '/admin/inventory/adjustments', I = '/admin/inventory'
const PERIODS = ['', '?period=all', '?range=all', '?range=today', '?range=week', '?range=month', '?range=year', '?range=x', '?period=yesterday', '?period=previous_week', '?period=previous_month', '?period=previous_year', '?period=month&month=2026-12', '?period=month&month=2026-13', '?period=year&year=2026', '?period=custom&from=2026-12-01&to=2026-12-20', '?period=custom&from=2026-12-20&to=2026-12-01', '?period=custom&from=x', '?period=bad']
const PATHS = [
  ...PERIODS.map((p) => A + p),
  ...['?q=SA-0', '?q=ملاحظة', '?q=%25', '?q=0', '?reason=تلف', '?reason=0', '?sort=number&dir=asc', '?sort=delta', '?sort=date&dir=asc', '?sort=bad', '?per_page=5&page=2', '?per_page=5&page=2&reason=تلف&range=year', '?page=999', '?page=x', '?per_page=0', '?a[]=1&a[]=2', '?a[b]=1&page=1', '?q[]=x', '?reason[]=x', '?period[]=all'].map((x) => A + x),
  ...['', '?q=T5', '?q=t5-n', '?stock=منخفض', '?stock=متوفر&sort=qty&dir=asc', '?stock=bad', '?sort=value', '?sort=name', '?sort=cost&dir=asc', '?page=2', '?page=-1', '?page=999', '?a[]=1', '?q[]=x', '?sort[]=qty'].map((x) => I + x),
  '/admin/inventory/stocktake', '/admin/inventory/stocktake?x[]=1', '/admin/addons', '/admin/addons?x[y]=1',
]
const data = (t) => { const m = /<script[^>]*data-page[^>]*type="application\/json"[^>]*>(.*?)<\/script>/s.exec(t); return m ? JSON.parse(m[1]) : null }
const diff = (a, b, at = '') => { if (JSON.stringify(a) === JSON.stringify(b)) return null; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], `${at}.${k}`); if (d) return d } return `${at} (ترتيبُ المفاتيح)` } return `${at}: ${JSON.stringify(a)?.slice(0, 160)} | ${JSON.stringify(b)?.slice(0, 160)}` }
const byKey = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, byKey(x[k])])) : x)
const get = async (base, jar, path) => {
  await q("delete from cache where key like '%bell-feed:%'") // يقرؤه النظامان عشرين ثانية: بلا محوه يعيد أحدُهما جوابَ الآخر
  const r = await fetch(base + path, { redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html' } }), t = await r.text()
  let page = data(t)
  // ما تعرضه الشاشة: اسمُها وخصائصُها ورابطُها. وغلافُ Inertia (نسخةُ الأصول، ومحوُ السجلّ عند أوّل صفحةٍ بعد الدخول) وساعةُ الطلب تقارنها c4 وc13/shared.mjs
  if (page) { delete page.props.liveStamp; page.props.auth = byKey(page.props.auth); page = { component: page.component, url: page.url, props: Object.fromEntries(Object.entries(page.props).sort(([x], [y]) => (x < y ? -1 : 1))) } }
  return { status: r.status, location: r.headers.get('location'), page: page && JSON.parse(JSON.stringify(page).replaceAll(base, 'H').replaceAll(L, 'H')) }
}
const F = Number((await q(`select business_id as id from users where email = 'admin_f@poc.test'`))[0].id)
let n = 0; const bad = []
const compare = async (who, jar, paths = PATHS) => {
  for (const path of paths) {
    const l = await get(L, jar, path), x = await get(N, jar, path); n++
    const d = l.status !== x.status ? `الحالة ${l.status} | ${x.status}` : diff({ to: l.location, page: l.page }, { to: x.location, page: x.page })
    if (d) bad.push(`${who} ${path}  ${d}`)
  }
}
/** جلسةُ دعمٍ سليمة كما تفتحها المنصّة: المنتحِلُ وبصمتُه */
async function support(who) {
  const jar = await login(who), admin = (await q(`select id, remember_token from users where role = 'super_admin' order by id limit 1`))[0]
  const key = readFileSync(`${POC}/laravel-ref/.env`, 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
  const fp = createHmac('sha256', key).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex')
  await q(`update sessions set payload = encode(convert_to(((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb) || jsonb_build_object('impersonator_id', ${Number(admin.id)}, 'impersonator_fp', '${fp}'))::text, 'UTF8'), 'base64') where id = $1`, [jar.sid])
  return jar
}
const a = await login('admin_a'); await sleep(1100); const s = await support('admin_a'), f = await login('admin_f'), b = await login('admin_b')
await Promise.all([compare('admin_a', a), compare('admin_f', f), compare('admin_b', b, PATHS.filter((_, i) => i % 5 === 0))])
await compare('دعم admin_a', s, PATHS.filter((_, i) => i % 4 === 0).concat('/admin/addons', '/admin/inventory/stocktake'))
await q(`update users set locale = 'en' where email in ('admin_a@poc.test', 'admin_f@poc.test')`)
try { await Promise.all([compare('admin_a en', a, PATHS.filter((_, i) => i % 3 === 0)), compare('admin_f en', f, PATHS.filter((_, i) => i % 3 === 1))]) } finally { await q(`update users set locale = 'ar' where email in ('admin_a@poc.test', 'admin_f@poc.test')`) }
// متجرٌ بلا شجرة: القراءةُ تُنشئها — مرّةً لكلّ نظامٍ من الحال نفسها
const chart = async () => q('select code, name, type, normal_side, system_key, active, (select code from accounts p where p.id = a.parent_id) as parent from accounts a where business_id = $1 order by code', [F])
const c = await db.connect()
try {
  const kept = await q('select * from accounts where business_id = $1 order by id', [F]), used = (await q('select 1 from journal_lines where account_id = any($1) limit 1', [kept.map((x) => x.id)])).length
  if (used) console.log('SKIP  شجرةُ متجر البوتيك عليها قيود')
  else {
    const wipe = () => q('delete from accounts where business_id = $1', [F]), made = []
    for (const base of [L, N]) { await wipe(); await get(base, f, A); made.push(await chart()) }
    n++; const d = diff(made[0], made[1]); if (d || !made[0].length) bad.push('شجرةُ الحسابات ' + (d ?? 'لم تُنشأ'))
    await wipe(); for (const x of kept) await q('insert into accounts select * from jsonb_populate_record(null::accounts, $1::jsonb)', [JSON.stringify(x)])
  }
} finally { c.release() }
const kinds = {}; for (const x of bad) (kinds[x.split('  ').slice(1).join('  ')] ??= []).push(x.split('  ')[0])
for (const [d, l] of Object.entries(kinds).slice(0, 40)) console.log(`FAIL  ${l.length}×  ${d.slice(0, 380)}\n        ${l.slice(0, 5).join(' · ')}`)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  شاشاتُ المخزون والإضافات: ${n} مقارنة، ${bad.length} مختلفة`)
process.exit(bad.length ? 1 : 0)
