// C2 — مقارنة HTTP لمسارات التقارير وملفّات CSV: كلّ مسار × كلّ دور × لغتين × روابطَ بمرشِّحاتٍ وفترات، بجلسة Laravel واحدة على النظامين.
//   node c2/http.mjs [--quick]     يخرج 1 عند أيّ فرق. الخصائص المشتركة غير المنقولة (auto/known-gaps.json) وحدها مستثناة.
import { L, N, q, db, jarOf, dropJar, fetchPage, gaps, compareResponses, dbSnapshot, snapDiff, hostUnify, keyOrderDiffers, pageForCompare } from '../auto/lib.mjs'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mulberry32 } from '../auto/fn-lib.mjs'
import { xlsxDiff } from './unzip.mjs'
import { periods, REFUSED, filtersOf } from './vectors.mjs'
let only = process.argv.find((a) => a.startsWith('--groups='))?.slice(9).split(',')
const run = (g) => !only || only.includes(g)
const QUICK = process.argv.includes('--quick'), rng = mulberry32(7), pickOf = (a) => a[Math.floor(rng() * a.length)], gp = gaps()
const KEYS = { vat: 'vat', payments: 'payments', staff: 'staff', customers: 'customers', finance: 'finance', expenses: 'expenses', profit: 'profit', branches: 'branches', branchesWeekly: 'branches-weekly', transfers: 'transfers', bank: 'bank', orders: 'orders', addons: 'addons', products: 'products', inventory: 'inventory', purchases: 'purchases', suppliers: 'suppliers', activity: 'activity', stocktake: 'stocktake', seasons: 'seasons', marketing: 'marketing', costs: 'costs', waste: 'waste' }
const EXPORTS = [...Object.keys(KEYS)]
const ACTORS = [['guest', null], ['super', null], ['admin_a', 1], ['manager_a', 1], ['accountant_a', 1], ['inventory_a', 1], ['sales_a', 1], ['delivery_a', 1], ['cashier_a', 1], ['manual_a', 1], ['manualempty_a', 1], ['bound_a', 1], ['admin_b', 2], ['cashier_b', 2], ['admin_c', 3], ['admin_d', 4]]
let locale0 = 'ar', pass = 0, fail = 0, compared = 0, order = 0; const byGroup = {}, fails = []
function check(group, name, ok, detail) { (byGroup[group] ??= [0, 0])[ok ? 0 : 1]++; if (ok) pass++; else { fail++; if (fails.length < 60) fails.push(`✗ [${group}] ${name}: ${detail}`); if (BAIL && fail === 1) bail() } }
/** --bail: يقف عند أوّل فحصٍ ساقط (للطفرات) بعد أن يعيد لغاتِ المستخدمين */
const BAIL = process.argv.includes('--bail')
let planOf2 = null, undo = null // ما بُدِّل مؤقّتًا يُعاد ولو خرجنا عند أوّل سقوط
async function bail() { if (undo) await undo(); if (planOf2) await q('update businesses set plan_id = $1 where id = 2', [planOf2]); for (const u of orig) await q('update users set locale = $2 where email = $1', [u.email, u.locale]); console.log(fails[0].replace(/\s+/g, ' ').slice(0, 300), '\nC2-HTTP BAIL failed=1'); process.exit(1) }
const qs = (o) => { const s = new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined)).toString(); return s ? '?' + s : '' }
const unesc = (s) => s.replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')
/** الرفضُ: صفحةُ خطأ Laravel لا تُنقل حرفيًّا (دَينٌ مشترك) — لكنّ الحالةَ ونصَّ السبب يجب أن يطابقا */
const errorPage = (html) => hostUnify(html).replace(/(csrf-token" content=")[^"]+/g, '$1').replace(/nonce="[^"]+"/g, '').trim()
function refusal(l, n) {
  if (l.status !== n.status) return `status ${l.status} ≠ ${n.status} ${n.text.slice(0, 160)}`
  if (l.status === 500) return null // خطأُ قاعدةٍ في النظامين (LARAVEL-DIFFERENCES، C2-4): الحالةُ وحدها تُقارَن
  const msg = n.json?.message ?? n.text.trim()
  if (l.json) return JSON.stringify(l.json.message) === JSON.stringify(n.json?.message) ? null : `message ${JSON.stringify(l.json.message)} ≠ ${JSON.stringify(n.json?.message ?? n.text.slice(0, 80))}`
  // صفحةُ الخطأ نُقلت (core/error_page): تُقارَن كاملةً لا بنصّ سببها
  if (/^\s*</.test(n.text)) return errorPage(l.text) === errorPage(n.text) ? null : `صفحة الخطأ تختلف: ${l.text.length} ≠ ${n.text.length}`
  if (l.status === 404 && msg === 'Not Found') return null
  return unesc(l.text).includes(msg) && msg !== '' ? null : `message «${msg.slice(0, 120)}» ليست في صفحة Laravel`
}
async function pair(group, who, jar, path, { xhr = false, headers = {} } = {}) {
  if (!run(group)) return
  const [l, n] = await Promise.all([fetchPage(L, jar, path, { xhr, headers }), fetchPage(N, jar, path, { xhr, headers })]); compared++
  const name = `${who} ${path}${xhr ? ' (xhr)' : ''}`
  if (l.status >= 400 && l.status !== 409) { check(group, name, refusal(l, n) === null, refusal(l, n)); return [l, n] }
  if (l.status === 409) { check(group, name, n.status === 409 && hostUnify(l.text) === hostUnify(n.text), `409 ${n.status} ${n.text.slice(0, 200)}`); return [l, n] }
  // ساعةُ الردّ: الشكلُ وفرقٌ لا يتجاوز بضع ثوانٍ
  if (l.json?.updated_at && n.json?.updated_at) { const sec = (x) => x.split(':').reduce((s, v) => s * 60 + Number(v), 0); if (/^\d\d:\d\d:\d\d$/.test(n.json.updated_at) && Math.abs(sec(l.json.updated_at) - sec(n.json.updated_at)) < 20) n.json.updated_at = l.json.updated_at }
  // خياراتُ الترشيح من `distinct()` بلا ORDER BY في Laravel (C2-2، والبرهان c2/undefined_order.php): تُقارَن مجموعةً لا ترتيبًا
  if (/\/reports\/(finance|expenses|bank|orders|purchases)(\?|$)/.test(path)) for (const x of [l, n]) for (const v of Object.values(x.page?.props?.options ?? {})) if (Array.isArray(v)) v.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1))
  toLogin(group, name, l, n)
  const d = compareResponses(l, n, gp).diffs
  // ترتيبُ مفاتيح خصائص التقرير نفسِه (لا المشتركة): يُعدّ ولا يُسقط
  if (!d.length && l.page && keyOrderDiffers(pageForCompare(l.page, gp).props?.rows ?? null, pageForCompare(n.page, gp).props?.rows ?? null)) order++
  check(group, name, !d.length, JSON.stringify(d.slice(0, 3)).slice(0, 500)); return [l, n]
}
const PLATFORM = existsSync(resolve(import.meta.dirname, '../server/start/routes_c2_platform.ts')), GUARDED = { 'x-frame-options': 'SAMEORIGIN', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' }
/** قرارُ المالك 2026-12-24 (ج٤-٩): ترويساتُ الأمان على ردّ من يُحوَّل إلى الدخول أيضًا، وLaravel لا يرسلها له — يُشترط وجودُها بقيمتها ثمّ يُقارَن ما بقي. وعنوانُ الدخول من Laravel نفسه */
const LOGIN = (await fetchPage(L, null, '/admin/reports')).location
function toLogin(group, name, l, n) {
  if (!(l.status === 401 || (l.status === 302 && l.location === LOGIN)) || 'x-frame-options' in l.headers) return
  check(group, name + ' ترويساتُ الأمان', Object.entries(GUARDED).every(([h, v]) => n.headers[h] === v), JSON.stringify(n.headers)); for (const h of Object.keys(GUARDED)) if (!(h in l.headers)) delete n.headers[h]
}
async function platformPair(k, path, o) {
  if (!run('PT')) return
  const jar = jars[k] ?? null, [l, n] = await Promise.all([fetchPage(L, jar, path, o), fetchPage(N, jar, path, o)]), name = `${k} ${path} ${JSON.stringify(o)}`; compared++
  if (l.json?.updated_at && /^\d\d:\d\d:\d\d$/.test(n.json?.updated_at)) n.json.updated_at = l.json.updated_at
  toLogin('PT', name, l, n)
  const d = compareResponses(l, n, gp).diffs; check('PT', name, !d.length && l.headers['content-disposition'] === n.headers['content-disposition'] && (l.headers['content-disposition'] ? l.text === n.text : true), JSON.stringify(d.slice(0, 3)).slice(0, 500) + ` ${l.headers['content-disposition']} ${n.headers['content-disposition']}`)
}
const pool = async (tasks, k = 5) => { let i = 0; await Promise.all(Array.from({ length: k }, async () => { while (i < tasks.length) await tasks[i++]() })) }
const setLocale = (l) => q(`update users set locale = $1 where email like '%@poc.test'`, [l])

/** صفحةُ اللوحة تُقارَن متى رُبطت (start/routes_c2_dashboard.ts يحتاج سطرًا في الملفّ المشترك routes.ts) */
const PAGE = readFileSync(resolve(import.meta.dirname, '../server/start/routes.ts'), 'utf8').includes('routes_c2_dashboard')
if (!PAGE) console.log('تنبيه: /admin/dashboard غير مربوطة في routes.ts — لا تُقارَن في هذا التشغيل')
/** كتابةُ جلسةٍ على Laravel (انتحال، إغلاق تنبيه) وتُحفظ كعكاتُها */
const post = async (jar, path) => { const r = await fetch(L + path, { method: 'POST', redirect: 'manual', headers: { Cookie: jar.ck(), Referer: L + '/admin/dashboard', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) } }); jar.ab(r); return r.status }
const jars = {}; for (const k of [...ACTORS.map(([x]) => x), 'psales']) if (k !== 'guest') { dropJar(k); jars[k] = await jarOf(k) }
const orig = await q(`select email, locale from users where email like '%@poc.test'`)
const F = { 1: await filtersOf(1), 2: await filtersOf(2) }
/** متاجرُ أنواع الاشتراك (c2/seed_plans.php) ومعها سعود (c2/seed_saud.php): باقةٌ وإضافةٌ واتفاقٌ موقَّعٌ وسياسةُ addons_v1، قائمةً وجديدة */
const PLANS = (await q(`select split_part(email, '@', 1) k, business_id bid from users where email like 'c2-p-%' or email = 'admin_e@poc.test' order by id`)).map((r) => [r.k, Number(r.bid)])
if (PLANS.length < 30) { console.log('C2-HTTP FAIL لا متاجرَ لأنواع الاشتراك — أعد البذر'); process.exit(1) }
if (run('PL') || run('PX')) for (const [k] of PLANS) { dropJar(k); jars[k] = await jarOf(k) }
const t0 = Date.now()
try {
  for (const locale of ['ar', 'en']) {
    locale0 = locale; await setLocale(locale); const before = await dbSnapshot(['sessions', 'cache', 'cache_locks', 'activity_logs'])
    // R: كلّ دور على كلّ مسار (الصلاحيّة والعزل والميزة)
    const tasks = []
    for (const [k, bid] of ACTORS) for (const path of [...(PAGE ? ['/admin/dashboard', '/admin/dashboard?range=all'] : []), '/admin/dashboard/stats', '/admin/dashboard/stats?range=year', '/admin/reports', '/admin/reports/sales', '/admin/reports/feed', '/admin/reports/costs/lines', ...Object.values(KEYS).map((u) => '/admin/reports/' + u)]) tasks.push(() => pair('R', k, jars[k], path, { xhr: k !== 'guest' && locale === 'en' }))
    // J: عميل JSON (الرفوضُ أشكالُها أخرى)
    for (const k of ['guest', 'sales_a', 'admin_b', 'admin_a']) for (const path of ['/admin/reports/branches', '/admin/reports/transfers', '/admin/reports/feed', '/admin/reports/costs/lines?account_id=abc', '/admin/reports/vat?period=x']) tasks.push(() => pair('J', k, jars[k], path, { headers: { Accept: 'application/json' } }))
    // PL: كلُّ صفحةٍ لكلّ نوع اشتراك — الميزاتُ والرفضُ ونصُّه والأرقام
    for (const [k] of PLANS) for (const path of [...(PAGE ? ['/admin/dashboard'] : []), '/admin/dashboard/stats?range=all', '/admin/reports', '/admin/reports/sales?range=all', '/admin/reports/feed?range=all', '/admin/reports/costs/lines', ...Object.values(KEYS).map((u) => `/admin/reports/${u}?range=all`)]) tasks.push(() => pair('PL', k, jars[k], path, { xhr: locale === 'en' }))
    for (const [k] of PLANS) for (const u of ['branches', 'branches-weekly', 'transfers']) tasks.push(() => pair('PL', k, jars[k], '/admin/reports/' + u, { headers: { Accept: 'application/json' } }))
    // PT: تقاريرُ المنصّة وملفّا CSV (c2/wiring/platform_reports.ts، حيث C12) — كلُّ دورٍ وصيغة، والمرشِّحاتُ والترتيبُ لمدير المنصّة
    if (PLATFORM && run('PT')) { await fetchPage(L, jars.super, '/super-admin/reports') /* تُستهلك رسالةُ «لوحة النشاط تخصّ متجرًا» التي تتركها المجموعاتُ قبلها */; const lists = ['', 'q=متجر', 'q=C2', 'q=%25', 'q=zzz', 'type=محل ورد', 'plan=باقة C2 للمؤسّسات', 'status=نشط', 'status=معطل', 'status=مدفوعة', 'status=غير مدفوعة', 'status=x', 'sort=name&dir=asc', 'sort=owner', 'sort=registered&dir=asc', 'sort=expires', 'sort=branches', 'sort=amount', 'sort=date&dir=asc', 'sort=number', 'sort=zzz', 'sector=1', 'page=2', 'download_token=abc123XYZ']
      for (const k of ['super', 'psales', 'admin_a', 'guest']) for (const [u, all] of [['reports', ['', 'x=1&a=2']], ['reports/feed', ['']], ['export/businesses', k === 'super' ? lists : ['']], ['export/invoices', k === 'super' ? lists : ['']]]) for (const x of all) for (const o of [{}, { xhr: true }, { headers: { Accept: 'application/json' } }]) await platformPair(k, `/super-admin/${u}${x && '?' + encodeURI(x)}`, o) /* واحدًا بعد واحد: طلبُ Inertia لملفٍّ يعيد إلى «السابقة» من الجلسة */ }
    // Q: روابطُ بمرشِّحات وفترات، لصاحب كلّ متجر
    for (const [k, bid] of [['admin_a', 1], ['admin_b', 2]]) for (const [key, uri] of Object.entries(KEYS)) {
      if (bid === 2 && ['branches', 'branchesWeekly', 'transfers'].includes(key)) continue
      const fs = F[bid][key], ps = periods(QUICK ? 0 : 1); const want = QUICK ? 3 : 7
      for (let i = 0; i < want; i++) tasks.push(() => pair('Q', k, jars[k], `/admin/reports/${uri}${qs({ ...pickOf(ps), ...pickOf(fs) })}`))
    }
    // D: إحصاءاتُ اللوحة بفتراتها ورفضها
    for (const [k] of [['admin_a'], ['admin_b']]) for (const p of [...periods(QUICK ? 0 : 1), ...(k === 'admin_a' ? REFUSED : [])]) tasks.push(() => pair('D', k, jars[k], `/admin/dashboard/stats${qs(p)}`, k === 'admin_a' ? { headers: { Accept: 'application/json' } } : {}))
    if (PAGE) for (const k of ['admin_a', 'admin_b']) for (const p of periods(QUICK ? 0 : 1)) tasks.push(() => pair('D', k, jars[k], `/admin/dashboard${qs(p)}`))
    for (const u of ['vat', 'costs', 'sales', 'suppliers']) for (const p of REFUSED) tasks.push(() => pair('X', 'admin_a', jars.admin_a, `/admin/reports/${u}${qs(p)}`))
    const accts = (await q("select id from accounts where business_id = 1 and type = 'مصروف' order by id")).map((r) => r.id)
    for (const x of [{ page: 2 }, { page: 'x' }, { page: '' }, { page: 99 }, { account_id: accts[0] }, { account_id: accts[3], category: 'operating' }, { account_id: '999999' }, { account_id: String((await q('select min(id) id from accounts where business_id = 2'))[0].id) }, { account_id: ' 7x' }, { branch_id: '1' }, { branch_id: '3' }, { category: 'nope' }]) tasks.push(() => pair('Q', 'admin_a', jars.admin_a, `/admin/reports/costs/lines${qs({ period: 'custom', from: '2024-12-01', to: '2026-12-31', ...x })}`))
    for (const x of [{ q: '  INV  ' }, { type: '   ' }, { q: 'a"b\'<c>' }, { range: 'all', q: 'إ' }, { zz: '1', aa: 'x y', range: 'year' }]) tasks.push(() => pair('Q', 'admin_a', jars.admin_a, `/admin/reports/finance${qs(x)}`))
    // N: مفاتيحُ بأقواس، وأرقامٌ عربيّة، ومفاتيحُ بنقطةٍ ومسافة، وتكرار — كما يقرؤها PHP ثمّ وسائطُ Laravel
    for (const u of ['finance', 'orders', 'vat', 'costs', 'products', 'activity', 'sales']) for (const raw of ['range[]=year', 'range=year&x[a][b]=1&x[]=2', 'zz.y=1&a%20b=2&range=all', 'range=year&range=all', 'period=year&year=%D9%A2%D9%A0%D9%A2%D9%A5', 'q=%D9%A9%D9%A2&range=all', 'q[]=INV&range=all', 'from[]=2025-01-01', 'branch_id[]=1&range=all', 'type[]=a&status[]=b&method[k]=c', 'a[b=1&=3&[x]=4', 'range=%20year%20&q=%zz']) tasks.push(() => pair('N', 'admin_a', jars.admin_a, `/admin/reports/${u}?${raw}`))
    for (const raw of ['range[]=year', 'period=year&year=%D9%A2%D9%A0%D9%A2%D9%A5&x[]=1']) for (const u of ['/admin/dashboard/stats', ...(PAGE ? ['/admin/dashboard'] : [])]) tasks.push(() => pair('N', 'admin_a', jars.admin_a, `${u}?${raw}`))
    // S: ملخّصُ المبيعات بالقناة والبوتيك
    const bq = (await q('select id from boutiques order by id')).map((r) => r.id)
    for (const k of ['admin_a', 'manager_a', 'accountant_a', 'admin_b']) for (let i = 0; i < (QUICK ? 4 : 12); i++) tasks.push(() => pair('S', k, jars[k], `/admin/reports/${pickOf(['sales', 'feed', 'sales'])}${qs({ ...pickOf(periods(1)), channel: pickOf([undefined, 'pos', 'unknown', 'zz']), boutique: pickOf([undefined, 'own', ...bq, 'x']) })}`))
    await pool(tasks)
    const w = snapDiff(before, await dbSnapshot(['sessions', 'cache', 'cache_locks', 'activity_logs'])); check('W', `قراءةٌ لا تكتب (${locale})`, !w.length, w.join(','))

    // C: ملفّات CSV بايتًا بايتًا + سطرُ السجلّ
    const logs = async (from) => (await q(`select business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip from activity_logs where id > $1 order by id`, [from])).map((r) => JSON.stringify(r))
    const top = async () => (await q('select coalesce(max(id), 0) m from activity_logs'))[0].m
    // ملفّاتُ /admin/export/* لا تكتب في السجلّ: تُقارَن معًا (5 في اللحظة)، ثمّ يُسأل السجلُّ مرّةً عنها كلِّها. وما يكتب يتتابع طلبًا طلبًا
    const quiet = [], compareCsv = (k, path, l, n) => {
      if (l.status >= 400) { const why = l.status === 409 ? (n.status === 409 && hostUnify(l.text) === hostUnify(n.text) ? null : `409 body ${n.status}`) : refusal(l, n); check('C', `${k} ${path}`, why === null, why ?? ''); return }
      const same = l.text === n.text && l.location === n.location, at = same ? -1 : [...l.text].findIndex((c, i) => c !== [...n.text][i])
      check('C', `${k} ${path}`, n.status === l.status && same && l.headers['content-disposition'] === n.headers['content-disposition'] && (l.headers['content-type'] ?? '').toLowerCase() === (n.headers['content-type'] ?? '').toLowerCase(), `${n.status} ${n.location ?? ''} «${l.text.slice(Math.max(0, at - 30), at + 40)}» ≠ «${n.text.slice(Math.max(0, at - 30), at + 40)}» ${n.headers['content-disposition']}`)
    }
    const csv = async (k, bid, path) => {
      if (!run('C')) return
      if (path.startsWith('/admin/export/')) { quiet.push(async () => { const [l, n] = await Promise.all([fetchPage(L, jars[k], path), fetchPage(N, jars[k], path)]); compared++; compareCsv(k, path, l, n) }); return }
      // سطرُ السجلّ الذي كتبه Laravel يُقرأ ثمّ يُزال قبل طلب Node — وإلّا عدّه تقريرُ النشاط
      // والختمُ معه (live-stamp في cache): يُمحى قبل كلّ طلب ثمّ يُسأل أكُتب، ولأيّ متجر. ويُكتب بعد الردّ في Laravel: متى كُتب سطرٌ في السجلّ وجب الختمُ فيُنتظر حتى ٣ ثوانٍ (وغيابُه بعدها فرق)، وإلّا فانتظارٌ قصير
      const wipe = () => q("delete from cache where key like '%live-stamp:%'"), stamps = async (wrote) => { for (const end = Date.now() + (wrote ? 3000 : 15); ; ) { await new Promise((z) => setTimeout(z, 15)); const got = (await q("select key from cache where key like '%live-stamp:%' order by 1")).map((r) => r.key); if (got.length || Date.now() >= end) return JSON.stringify(got) } }
      await wipe(); const from = await top(), l = await fetchPage(L, jars[k], path), a = await logs(from), sl = await stamps(a.length); await q('delete from activity_logs where id > $1', [from]); await wipe()
      const n = await fetchPage(N, jars[k], path), b = await logs(from), sn = await stamps(b.length); await q('delete from activity_logs where id > $1', [from]); compared++
      check('LS', `${k} ${path}`, sl === sn, `ختم ${sl} ≠ ${sn}`)
      if (l.status >= 400) { const why = l.status === 409 ? (n.status === 409 && hostUnify(l.text) === hostUnify(n.text) ? null : `409 body ${n.status}`) : refusal(l, n); check('C', `${k} ${path}`, why === null && a.length === b.length, why ?? 'logs'); return }
      if (l.status >= 300 && l.status < 400) { check('C', `${k} ${path}`, l.status === n.status && l.location === n.location && !a.length && !b.length, `${n.status} ${n.location} ≠ ${l.location}`); return }
      if (/[/-]xlsx(\?|$)/.test(path)) {
        // النصُّ يفسد الثنائيّ: يُعاد الطلبُ بايتاتٍ (وسطرُه في السجلّ يُزال)
        const get = async (b) => { await wipe(); const r = await fetch(b + path, { headers: { Cookie: jars[k].ck() } }); const x = Buffer.from(await r.arrayBuffer()); if (r.status === 200) await stamps(1) /* ختمُه المتأخّر لا يتسرّب إلى الفحص التالي */; await q('delete from activity_logs where id > $1', [from]); return x }
        let d = `status ${n.status}`
        // في الملفّ «تاريخ التصدير» بالدقيقة: إن تبدّلت الدقيقةُ بين الطلبين أُعيدا
        if (l.status === n.status) for (let i = 0; i < 3; i++) { const m = Math.floor(Date.now() / 60000); d = xlsxDiff(await get(L), await get(N)); if (Math.floor(Date.now() / 60000) === m) break }
        check('XL', `${k} ${path}`, d === null && l.headers['content-disposition'] === n.headers['content-disposition'] && l.headers['content-type'] === n.headers['content-type'], `${d} ${l.headers['content-disposition']} | ${n.headers['content-disposition']} ${n.headers['content-type']}`)
        check('CL', `${k} ${path}`, JSON.stringify(a) === JSON.stringify(b), `${a} ≠ ${b}`); return
      }
      const same = l.text === n.text, at = same ? -1 : [...l.text].findIndex((c, i) => c !== [...n.text][i])
      check('C', `${k} ${path}`, n.status === l.status && same && l.headers['content-disposition'] === n.headers['content-disposition'] && l.headers['content-type'].toLowerCase() === (n.headers['content-type'] ?? '').toLowerCase(), `${n.status} «${l.text.slice(Math.max(0, at - 30), at + 40)}» ≠ «${n.text.slice(Math.max(0, at - 30), at + 40)}» ${l.headers['content-disposition']} | ${n.headers['content-disposition']} ${n.headers['content-type']}`)
      check('CL', `${k} ${path}`, JSON.stringify(a) === JSON.stringify(b), `${a} ≠ ${b}`)
    }
    for (const key of EXPORTS) for (const x of [{}, { ...pickOf(periods(1)), ...pickOf(F[1][key]) }, ...(QUICK ? [] : [{ period: 'custom', from: '2025-01-01', to: '2026-12-31' }, { range: 'week' }])]) for (const ext of ['csv', 'xlsx']) await csv('admin_a', 1, `/admin/reports/${key}/export/${ext}${qs({ ...x, expected_business_id: 1 })}`)
    for (const [k, bid] of ACTORS.filter(([k]) => !['admin_a', 'guest'].includes(k))) for (const key of ['vat', 'finance', 'transfers', 'branches', 'activity']) for (const ext of ['csv', 'xlsx']) await csv(k, bid, `/admin/reports/${key}/export/${ext}${qs({ expected_business_id: bid ?? 1 })}`)
    for (const x of [{}, { expected_business_id: 2 }, { expected_business_id: 'x' }, { expected_business_id: '' }, { expected_business_id: '01' }]) await csv('admin_a', 1, `/admin/reports/vat/export/csv${qs(x)}`)
    for (const key of ['sales', 'nope', '1']) await csv('admin_a', 1, `/admin/reports/${key}/export/csv?expected_business_id=1`)
    for (const [k, bid] of [['admin_a', 1], ['manager_a', 1], ['admin_b', 2], ['sales_a', 1]]) for (const x of [{}, { range: 'today' }, { range: 'all', boutique: 'own' }, { range: 'all', boutique: bq[0] }, { ...pickOf(periods(1)), channel: 'pos' }]) await csv(k, bid, `/admin/export/reports${qs({ ...x, expected_business_id: bid })}`)
    // باقةٌ بلا «التقارير المتقدّمة»: كلُّ تصديرٍ مرفوضٌ إلّا تقريرَ الضريبة المفتوح
    await pool(quiet.splice(0)) // ما سبق يُقارَن على باقته هو
    { const had = (await q('select plan_id from businesses where id = 2'))[0].plan_id; planOf2 = had; await q("update businesses set plan_id = (select id from plans where code = 'c2-basic') where id = 2")
      try { for (const u of ['reports/finance/export/csv', 'reports/finance/export/xlsx', 'reports/vat/export/csv', 'reports/vat/export/xlsx', 'export/reports', 'export/orders']) await csv('admin_b', 2, `/admin/${u}?expected_business_id=2`); await pool(quiet.splice(0)) } finally { await q('update businesses set plan_id = $1 where id = 2', [had]) } }
    // PX: تصديرُ كلّ نوع اشتراك — المفتوحُ يُنزَّل مطابقًا، والمغلقُ يُرفض بنصّه (اسمُ الباقة أو «ليست ضمن اشتراكك») ولا يُكتب له سطر
    if (run('PX')) { const was = only; only = null; try { for (const [k, bid] of PLANS) { for (const key of locale === 'ar' ? EXPORTS : ['finance', 'vat', 'branches']) for (const ext of ['csv', 'xlsx']) await csv(k, bid, `/admin/reports/${key}/export/${ext}?range=all&expected_business_id=${bid}`)
      for (const u of ['export/reports?range=all&', 'reports/xlsx?range=all&', 'export/orders?', 'export/expenses?', 'export/inventory?', 'inventory/xlsx?', ...(k === 'admin_e' ? ['expenses/xlsx?range=all&', 'export/suppliers?', 'suppliers/xlsx?', 'export/customers?', 'export/transactions?'] : [])]) await csv(k, bid, `/admin/${u}expected_business_id=${bid}`) } } finally { only = was } }
    // SX: ورقةُ تقرير المبيعات (admin.reports.xlsx) — الأدوارُ والفتراتُ والبوتيكات، ثمّ أسماءٌ يقرؤها PhpSpreadsheet على غير ظاهرها، ثمّ عملةٌ بلا كسور
    if (run('SX')) { const was = only; only = null; const at = (bid, x) => `/admin/reports/xlsx?expected_business_id=${bid}${x && '&' + x}`
      try {
        const bq = await q('select id, business_id b from boutiques order by id'), SHOPS = [['admin_a', 1], ['admin_b', 2], ['admin_e', 5], ['c2-pol', 6], ['c2-big', 7], ['c2-one', 8]]; for (const [k] of SHOPS) { dropJar(k); jars[k] = await jarOf(k) }; await new Promise((z) => setTimeout(z, 1000)) /* الدخولُ يختم متجرَه بعد ردّه */
          for (const [k, bid] of SHOPS) for (const x of ['', 'range=today', 'range=week', 'range=year', 'range=all', 'range=all&channel=pos', 'range=all&channel=website', 'range=all&boutique=own', 'period=month&month=2024-05', 'period=custom&from=2025-01-01&to=2025-03-31', 'period=x', ...bq.filter((b) => Number(b.b) === bid).map((b) => 'range=all&boutique=' + b.id)]) await csv(k, bid, at(bid, x))
          for (const [k, bid] of ACTORS) await csv(k, bid ?? 1, at(bid ?? 1, 'range=all')) ; await csv('admin_a', 1, at(2, '')); await csv('admin_a', 1, '/admin/reports/xlsx')
        const odd = ['=1+1', '007', '1.50', '1e3', '-5', '#N/A', '_x0041_ \u0001', ' طرفان ', 'سطر\nثانٍ أطول من الأوّل', '1234567890123456', '+12', "<b>&\"'", '花束🌹', '=', '.5'], top = await q('select i.product_id p, i.name, sum(i.quantity) from order_items i join orders o on o.id = i.order_id where o.business_id = 5 and i.product_id is not null group by 1, 2 order by 3 desc'), shop = (await q('select name from businesses where id = 5'))[0].name, sets = await q("select id, value from settings where business_id = 5 and key = 'decimals'")
        undo = async () => { for (const t of top) await q('update order_items set name = $1 where product_id = $2', [t.name, t.p]); await q('update businesses set name = $1 where id = 5', [shop]); await q("delete from settings where business_id = 5 and key = 'decimals'"); for (const x of sets) await q("insert into settings (id, business_id, key, value) values ($1, 5, 'decimals', $2)", [x.id, x.value]); }
        if (locale === 'ar') try { for (let i = 0; i < odd.length; i++) { for (const [j, t] of top.entries()) await q('update order_items set name = $1 where product_id = $2', [odd[(i + j) % odd.length], t.p]); await q('update businesses set name = $1 where id = 5', [odd[i]]); if (i % 5 === 0) { await q("delete from settings where business_id = 5 and key = 'decimals'"); await q("insert into settings (business_id, key, value) values (5, 'decimals', $1)", [['0', '1', '2'][i / 5]]) } await csv('admin_e', 5, at(5, 'range=all')) } } finally { await undo(); undo = null }
      } finally { only = was } }
    // قوائمُ المخزون والموردين والمعاملات: CSV (بلا سطرٍ في السجلّ) وExcel (بسطر)
    const LISTS = { 'export/inventory': ['', 'stock=نفد المخزون', 'q=ورد', 'sort=value', 'sort=name&dir=asc', 'q=ROSE&stock=متوفر'], 'inventory/xlsx': ['', 'stock=منخفض', 'q=zzz'], 'export/suppliers': ['', 'sort=orders_count', 'sort=name&dir=asc', 'q=هدايا', 'q=9333'], 'suppliers/xlsx': ['', 'q=%25'], 'export/transactions': ['', 'kind[]=sale', 'q[]=x', 'range=year', 'kind=sale', 'kind=expense&range=all', 'q=INV&sort=amount', 'from=2025-02-01&to=2025-02-28', 'period=x', 'sort=date&dir=asc&range=month'], 'export/products': ['', 'boutique[]=own', 'q[]=x', 'category[]=x', 'stock[]=x', 'q=%D9%A1', 'q=ورد احمر', 'q=C2-ROSE', 'q=صنف', 'category=هدايا', 'status=active', 'status=x', 'stock=نفد المخزون', 'stock=منخفض', 'stock=متوفر', 'stock=راكد', 'stock=zz', 'boutique=own', 'boutique=1', 'boutique=99', 'sort=price&dir=asc', 'sort=qty', 'q=%25_!'], 'products/xlsx': ['', 'category[]=هدايا', 'boutique[]=own', 'stock=راكد&q=صنف', 'boutique=1&category=هدايا'], 'export/customers': ['', 'q=سالم', 'q=9211', 'missing=language', 'sort=orders', 'sort=total_spent&dir=asc', 'sort=last_order', 'sort=points', 'sort=name&dir=asc'], 'customers/xlsx': ['', 'missing[]=language', 'missing=phone', 'missing=language', 'q=Sara'], 'export/orders': ['', 'channel=payment_link', 'channel=payment_link&q=Sara&range=all', 'channel=payment_link&sort=total&dir=asc', 'sort=total&dir=asc', 'q=Sara', 'q=%D9%A0%D9%A0%D9%A1', 'q[]=x', 'status[]=x', 'status=ملغي', 'status=جديد', 'payment=آجل', 'payment=بطاقة', 'channel=pos', 'channel=website', 'channel=unknown', 'when=today', 'when=tomorrow', 'when=upcoming', 'when=overdue', 'when=zz', 'q=INV', 'q=سالم', 'q=%25', 'from=2025-03-01&to=2025-03-31', 'from=2026-01-01', 'range=month', 'period=zz', 'sort=total', 'sort=items_count&dir=asc', 'sort=customer&dir=asc&channel=pos', 'sort=scheduled', 'sort=nope'], 'orders/export-xlsx': ['', 'channel=payment_link', 'range=month', 'channel=payment_link&period=x', 'period=x', 'status[]=x', 'status=ملغي&range=year', 'q=INV&sort=date&dir=asc', 'when=overdue'], 'export/expenses': ['', 'month[]=2026-03', 'type[]=x&range=all', 'q[]=a&range=all', 'range=all', 'month=2026-03', 'month=2025-02&type=إيجار', 'range=all&status=مدفوع', 'range=all&status=غير مدفوع', 'range=all&q=إيجار', 'range=all&sort=amount', 'range=all&sort=due_date&dir=asc', 'range=all&sort=type&dir=asc', 'range=year', 'from=2025-02-01&to=2025-02-28', 'month=x'], 'expenses/xlsx': ['', 'period=x', 'q[]=x', 'type[]=إيجار&range=all', 'range=all', 'month=2026-01', 'range=previous_month', 'period=previous_month', 'range=all&status=غير مدفوع', 'range=all&type=رواتب', 'period=year&year=2025'], 'finance/xlsx': ['period=x', 'kind[]=sale', 'range=month', 'kind=nope', 'period=month&month=2026-03'] }
    for (const [u, qs0] of Object.entries(LISTS)) for (const x of qs0) for (const [k, bid] of [['admin_a', 1], ['admin_b', 2]]) await csv(k, bid, `/admin/${u}?expected_business_id=${bid}&${x}`)
    for (const u of Object.keys(LISTS)) for (const k of ['sales_a', 'accountant_a', 'cashier_a', 'inventory_a', 'manual_a']) await csv(k, 1, `/admin/${u}?expected_business_id=1`)
    for (const u of Object.keys(LISTS)) await csv('admin_a', 1, `/admin/${u}?expected_business_id=2`)
    // C2-10 (قرار المالك 2026-12-23): ترتيبٌ على شكل مصفوفة ← 422 برسالةٍ مفهومة، ولا ملفّ، ولا سطرَ في السجلّ؛ والترتيبُ الصالح (أعلاه) لم يتغيّر
    for (const u of ['orders', 'expenses', 'transactions']) for (const json of [false, true]) { const from = await top(), r = await fetchPage(N, jars.admin_a, `/admin/export/${u}?expected_business_id=1&sort[]=total`, { headers: json ? { Accept: 'application/json' } : {} }), said = locale === 'ar' ? 'ترتيب القائمة في الرابط غير صالح' : 'The sort order in this link is not valid'
      check('C', `رفضُ sort[] ${u} ${locale}${json ? ' json' : ''}`, r.status === 422 && !r.headers['content-disposition'] && (json ? r.json?.message : r.text).includes(said) && (await logs(from)).length === 0, `${r.status} ${r.headers['content-disposition']} ${r.text.slice(0, 160)}`) }
    { const from = await top(); await pool(quiet); check('CL', `ملفّاتُ /admin/export (${quiet.length}) لا تكتب سطرًا`, (await logs(from)).length === 0, 'كُتب سطر') }
    { const u = `/admin/reports/vat/export/csv?expected_business_id=1&download_token=`; for (const tk of ['abc123XYZ', 'x', 'a b c d e f']) { const ck = async (b) => { const r = await fetch(b + u + encodeURIComponent(tk), { headers: { Cookie: jars.admin_a.ck() } }); await r.arrayBuffer(); return (r.headers.getSetCookie().find((c) => c.startsWith('download_token')) ?? '').replace(/expires=[^;]+; ?/i, '').toLowerCase().split('; ').sort().join('; ') }; const [a, b] = [await ck(L), await ck(N)]; check('CK', tk, a === b, `${a} ≠ ${b}`) } }
  }
  // P: جلسةُ دعم — مديرُ المنصّة بعين المالك وبعين المحاسب: القراءةُ بصلاحيّات صاحب الحساب، وسطرُ السجلّ يسمّي الاثنين
  if (run('P')) for (const who of ['admin_a', 'accountant_a']) {
    dropJar('super'); const s = await jarOf('super'), id = (await q('select id from users where email = $1', [who + '@poc.test']))[0].id
    const st = await post(s, `/super-admin/users/${id}/impersonate`); check('P', `بدء الدعم ${who}`, st < 400, String(st)); await fetchPage(L, s, '/admin/reports') // تُستهلك رسالةُ «دخلت بحساب…» قبل المقارنة
    for (const path of [...(PAGE ? ['/admin/dashboard'] : []), '/admin/dashboard/stats?range=year', '/admin/reports', '/admin/reports/sales?range=all', '/admin/reports/activity', '/admin/reports/vat', '/admin/reports/transfers', '/admin/reports/finance?range=all']) for (const xhr of [false, true]) await pair('P', `دعم:${who}`, s, path, { xhr })
    for (const u of ['reports/finance/export/csv', 'reports/vat/export/xlsx', 'export/orders', 'expenses/xlsx']) {
      const top = (await q('select coalesce(max(id), 0) m from activity_logs'))[0].m, got = []
      for (const b of [L, N]) { const r = await fetchPage(b, s, `/admin/${u}?expected_business_id=1`); got.push([r.status, r.headers['content-disposition'], /xlsx/.test(u) ? '' : r.text, JSON.stringify(await q('select business_id, user_id, user_name, impersonator_id, impersonator_name, action, description, icon, color, ip from activity_logs where id > $1 order by id', [top]))]); await q('delete from activity_logs where id > $1', [top]) }
      check('P', `دعم:${who} ${u}`, JSON.stringify(got[0]) === JSON.stringify(got[1]) && (got[0][0] !== 200 || u === 'export/orders' || got[0][3].includes('impersonator_id":')), JSON.stringify(got.map((x) => [x[0], x[1], x[3]])))
    }
    dropJar('super')
  }
  // PL: اشتراكٌ تبدّل والخادمان يعملان — إضافةٌ أُلغيت وبوتيكٌ فُتح وباقةٌ صار رمزُها ‎basic‎ (لا نقطةَ بيعٍ فيها): ما يُقرأ من القاعدة لا من ملفّ الإعداد
  if (run('PL')) { const [bid] = [PLANS.find(([k]) => k === 'c2-p-addon')[1]], who = ['c2-p-addon', 'c2-p-addon-inbox', 'c2-p-addon-shelf', 'c2-p-tobasic'], seen = []
    const look = async (why) => { for (const k of who) for (const path of ['/admin/reports', '/admin/dashboard/stats', ...(PAGE ? ['/admin/dashboard'] : [])]) { const r = await pair('PL', `${k} (${why})`, jars[k], path); seen.push(`${why} ${k} ${path} ${r?.[0].status} ${r?.[0].text.length}`) } }
    await look('قبل'); const was = await q('select id from business_addons where business_id = $1 and cancelled_at is null', [bid])
    undo = async () => { await q("update plans set code = 'c2-p-basic' where code = 'basic'"); await q('update business_addons set cancelled_at = null where id = any($1)', [was.map((r) => r.id)]); await q('update businesses set boutiques_enabled = false where id = $1', [bid]) }
    try { await q('update business_addons set cancelled_at = now() where business_id = $1 and cancelled_at is null', [bid]); await q('update businesses set boutiques_enabled = true where id = $1', [bid]); await q("update plans set code = 'basic' where code = 'c2-p-basic'"); await look('بعد') }
    finally { await undo(); undo = null }
    const strip = (w) => seen.filter((x) => x.startsWith(w)).map((x) => x.slice(w.length)); check('PL', 'التبدّلُ يغيّر الردَّ فعلًا (وإلّا فالفحصُ لا يثبت شيئًا)', who.filter((k) => k !== 'c2-p-addon-inbox' /* 403 نفسُه في الحالين: التقاريرُ تحتاج قسمًا لا صندوقًا */).every((k) => JSON.stringify(strip('قبل').filter((x) => x.startsWith(` ${k} `))) !== JSON.stringify(strip('بعد').filter((x) => x.startsWith(` ${k} `)))), seen.join(' | ')) }
  // تنبيهُ الهواتف أُغلق في الجلسة
  if (PAGE && run('D')) { dropJar('manager_a'); const j = await jarOf('manager_a'); await post(j, '/admin/dashboard/phone-review/dismiss'); await pair('D', 'manager_a بعد إغلاق التنبيه', j, '/admin/dashboard') }
  // B: الفرعُ المختار في الشريط يغيّر ملخّص المبيعات، وعملةُ العرض تغيّر بطاقات الملفّ
  locale0 = 'ar'; await setLocale('ar'); dropJar('admin_a'); const j = await jarOf('admin_a'), [own, foreign] = [(await q('select id from branches where business_id = 1 order by id offset 1 limit 1'))[0].id, (await q('select id from branches where business_id = 2 order by id limit 1'))[0].id]
  for (const id of [own, foreign]) {
    for (const u of [`/admin/branch/${id}/switch`, '/admin/currency/USD/switch']) j.ab(await fetch(L + u, { headers: { Cookie: j.ck(), Referer: L + '/admin/reports' }, redirect: 'manual' }))
    for (const path of ['/admin/dashboard/stats', '/admin/dashboard/stats?range=all', '/admin/reports/sales?range=year', '/admin/reports/feed?range=all', '/admin/reports/inventory', '/admin/reports/profit?range=year']) await pair('B', `admin_a@${id}`, j, path)
    const [l, n] = [await fetchPage(L, j, '/admin/reports/profit/export/csv?range=year&expected_business_id=1'), await fetchPage(N, j, '/admin/reports/profit/export/csv?range=year&expected_business_id=1')]; check('B', `USD csv@${id}`, l.text === n.text && l.text.includes('$'), n.text.slice(0, 200))
  }
} finally { for (const u of orig) await q('update users set locale = $2 where email = $1', [u.email, u.locale]) }
for (const f of fails) console.log(f.replace(/\s+/g, ' ').slice(0, 700))
console.log(`\nC2-HTTP ${fail ? 'FAIL' : 'PASS'} passed=${pass} failed=${fail} compared=${compared} rowKeyOrder=${order} seconds=${Math.round((Date.now() - t0) / 1000)} ${JSON.stringify(byGroup)}`)
await db.end(); process.exit(fail ? 1 : 0)
