// T5A — مقارنة شاشات القراءة بين Laravel المرجعيّ وAdonisJS. كلّ شيء محلّيّ واصطناعيّ.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { check, compare, both, get, jarOf, dropJar, L, N, POC, q, db, snapshot, finish, setUserLocale, switchBranch, results, same } from './lib.mjs'
const t0 = Date.now()
const ONLY = (process.env.T5A_GROUPS ?? '').split(',').filter(Boolean)
const on = (g) => ONLY.length === 0 || ONLY.includes(g)
const USERS = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'admin_b', 'cashier_b', 'super', 'psales', 'suspended_a', 'admin_c', 'admin_d', 'admin_e', 'admin_f', 'manualempty_a', 'bound_a']
const ROUTES = { feed: '/admin/products/stock-feed', inv: '/admin/inventory', stocktake: '/admin/inventory/stocktake', adj: '/admin/inventory/adjustments', addons: '/admin/addons', products: '/admin/products' }

// لقطة القاعدة كلّها (بلا الجلسات): قراءة الصفحات لا تكتب شيئًا
async function dbDigest() {
  const tables = (await q("select tablename from pg_tables where schemaname = 'public' and tablename <> 'sessions' order by 1")).map((r) => r.tablename)
  const out = {}
  for (const t of tables) out[t] = (await q(`select count(*)::int c, coalesce(max(id),0)::bigint m from "${t}"`).catch(() => q(`select count(*)::int c, 0 m from "${t}"`)))[0]
  return JSON.stringify(out)
}

// ───── S: stock-feed (JSON) لكلّ دور وكلا المتجرين ─────
if (on('S')) for (const u of USERS) {
  const jar = await jarOf(u)
  const l = await get(L, jar, ROUTES.feed, { headers: { Accept: 'application/json' } }), n = await get(N, jar, ROUTES.feed, { headers: { Accept: 'application/json' } })
  const d = compare(l, n, { json: true, stripTime: true })
  check('S-stock-feed', `${u} ⇒ ${l.status}${l.location ? '→' + l.location : ''}`, d.length === 0, { d, np: n.notPorted })
  // المتصفّح (Accept: text/html): الحالة والتحويل، والجسم حرفيًّا حين ينجح
  const l2 = await get(L, jar, ROUTES.feed), n2 = await get(N, jar, ROUTES.feed)
  const d2 = compare(l2, n2, { json: true, stripTime: true })
  check('S-stock-feed', `${u} متصفّح ⇒ ${l2.status}`, d2.length === 0 || (l2.status >= 400 && l2.status === n2.status && l2.location === n2.location), { d2 })
}

// ───── مصفوفة عامّة: صفحة × سياق (دور/متجر/لغة/فرع) × استعلامات ─────
const branchesOf = async (bid) => (await q('select id from branches where business_id = $1 and deleted_at is null order by id', [bid])).map((r) => Number(r.id))
async function matrix(group, path, queries, { ctxs = true, may501 = false } = {}) {
  for (const qs of queries) { const jar = await jarOf('admin_a'); await both(`${group}-query`, `admin_a ${path}${qs}`, jar, path + qs, { may501 }) }
  if (!ctxs) return
  for (const u of USERS.filter((x) => x !== 'admin_a')) await both(`${group}-roles`, `${u} ${path}`, await jarOf(u), path, { may501 })
  // الفرع الحاليّ: كلّ فرع ثمّ «كل الفروع»
  const jar = await jarOf('admin_a')
  for (const b of [...(await branchesOf(1)), 'all']) { await switchBranch(jar, b); await both(`${group}-branch`, `admin_a فرع ${b} ${path}`, jar, path); await both(`${group}-branch`, `admin_a فرع ${b} ${path}?sort=qty&dir=asc&page=2`, jar, path + '?sort=qty&dir=asc&page=2') }
  await switchBranch(jar, 'all')
  // اللغة الإنجليزيّة
  await setUserLocale('admin_a@poc.test', 'en'); await setUserLocale('admin_b@poc.test', 'en')
  try { await both(`${group}-locale`, `admin_a en ${path}`, jar, path, { may501 }); await both(`${group}-locale`, `admin_a en ${path}?q=rose`, jar, path + '?q=rose', { may501 }); await both(`${group}-locale`, `admin_b en ${path}`, await jarOf('admin_b'), path, { may501 }) }
  finally { await setUserLocale('admin_a@poc.test', 'ar'); await setUserLocale('admin_b@poc.test', 'ar') }
}

// ───── I: /admin/inventory ─────
const IQ = ['', '?q=ورد', '?q=T5-BULK', '?q=bulk 1', '?stock=منخفض', '?stock=نفد المخزون', '?stock=متوفر', '?stock=غير', '?sort=name&dir=asc', '?sort=name&dir=desc', '?sort=qty&dir=desc', '?sort=cost', '?sort=value&dir=asc', '?sort=bogus', '?page=2', '?page=3&sort=qty&dir=asc', '?page=0', '?page=abc', '?page=99', '?page=-1', '?page=1.5', '?q=%25&page=2', '?q=%20ورد%20', '?q=أحمر', '?q=احمر', '?q=RED', '?q=جوري&stock=متوفر&sort=cost&dir=asc&page=1', '?dir=asc', '?q=&stock=&sort=', '?a.b=1&z=2&a=3', '?q[]=x', '?q=x&q=y', '?stock=متوفر&stock=منخفض']
if (on('I')) await matrix('I-inventory', ROUTES.inv, IQ)

// ───── T: stocktake ─────
if (on('T')) await matrix('T-stocktake', ROUTES.stocktake, ['', '?x=1', '?page=2'])
// ───── A: adjustments ─────
const AQ = ['', '?q=كسرت', '?q=T5-SA', '?q=وردة', '?q=%25', '?reason=تلف', '?reason=فقد', '?reason=جرد', '?reason=0', '?reason=bogus', '?reason=', '?sort=number&dir=asc', '?sort=reason', '?sort=delta&dir=asc', '?sort=date&dir=asc', '?sort=bogus', '?per_page=2', '?per_page=2&page=2', '?per_page=1000', '?per_page=100', '?per_page=101&page=2', '?per_page=50&page=3', '?reason=تلف&per_page=7&page=2', '?q=ملاحظة', '?per_page=0', '?per_page=abc', '?page=9', '?range=all', '?range=today', '?period=all', '?period=month', '?period=custom&from=2026-12-01&to=2026-12-31', '?range=week', '?q[]=x']
if (on('A')) await matrix('A-adjustments', ROUTES.adj, AQ, { may501: true })
// ───── D: addons ─────
if (on('D')) {
  await matrix('D-addons', ROUTES.addons, ['', '?x=1'], { may501: true })
  // علَم البوتيك على المتجر وحده (بلا بوتيك ولا قطعة أمانة): Laravel يرسم الشاشة بخيارات البوتيك؛ AdonisJS يردّ 501 ولا يكتب
  await q('update businesses set boutiques_enabled = true where id = 2')
  try { await both('D-addons-flag', 'admin_b بعلَم boutiques_enabled', await jarOf('admin_b'), ROUTES.addons, { may501: true }); const r = await get(N, await jarOf('admin_b'), ROUTES.addons); check('D-addons-flag', 'AdonisJS يردّ 501 للمتجر الذي يؤوي بوتيكًا ولو بلا بوتيك', r.status === 501, { s: r.status }) }
  finally { await q('update businesses set boutiques_enabled = false where id = 2') }
}
// ───── P: /admin/products ─────
const PQ = ['', '?q=ورد', '?q=T5-BULK', '?q=bulk 1', '?q=628', '?q=Plain rose', '?q=احمر', '?q=أحمر', '?q=جوري أحمر', '?q=RED damask', '?q=%25', '?q=_', '?q=a!b', '?category=T5 ورود', '?category=T5 هدايا', '?category=0', '?category=nope', '?status=active', '?status=inactive', '?status=other', '?stock=منخفض', '?stock=نفد المخزون', '?stock=متوفر', '?stock=0', '?stock=bogus', '?stock=راكد', '?sort=name&dir=asc', '?sort=price&dir=desc', '?sort=cost&dir=asc', '?sort=qty', '?sort=active&dir=asc', '?sort=bogus', '?page=2', '?page=4', '?page=0', '?page=99', '?q=T5&page=2&sort=qty&dir=asc', '?boutique=own', '?boutique=1', '?boutique=abc', '?q=ورد&category=T5 ورود&status=active&stock=متوفر&sort=price&dir=desc&page=1', '?q[]=x', '?a.b=1']
if (on('P')) await matrix('P-products', ROUTES.products, PQ, { may501: true })

// الإنجليزيّة مع أقسام لها أسماء إنجليزيّة (Lexicon::translate لا يُنقل): تُمنح مؤقّتًا وتُعاد
if (on('P')) {
  const saved = await q('select id, name_en from categories where business_id in (1,2)')
  await q("update categories set name_en = 'EN cat ' || id where business_id in (1,2)")
  await setUserLocale('admin_a@poc.test', 'en'); await setUserLocale('admin_b@poc.test', 'en')
  try {
    for (const qs of ['', '?q=rose', '?category=T5 ورود', '?sort=name&dir=asc', '?page=2', '?stock=منخفض']) await both('P-products-en', `admin_a en ${qs}`, await jarOf('admin_a'), ROUTES.products + qs)
    await both('P-products-en', 'admin_b en', await jarOf('admin_b'), ROUTES.products)
  } finally {
    for (const r of saved) await q('update categories set name_en = $2 where id = $1', [r.id, r.name_en])
    await setUserLocale('admin_a@poc.test', 'ar'); await setUserLocale('admin_b@poc.test', 'ar')
  }
}

// php فيه intl (Collator): T5A_PHP صراحةً، وإلّا php في PATH إن كان فيه intl (CI)، وإلّا Homebrew المحلّيّ
function phpWithIntl(execFileSync) {
  for (const bin of [process.env.T5A_PHP, 'php', '/opt/homebrew/bin/php'].filter(Boolean)) {
    try { if (execFileSync(bin, ['-r', 'exit(class_exists("Collator") ? 0 : 1);'], { stdio: 'ignore' }) !== undefined) return bin } catch {}
  }
  throw new Error('لا php فيه intl (Collator) — T5A_PHP')
}

// ───── C: الترتيب بـCollator('ar') (يعمل حين يكون AdonisJS في وضع collator؛ بوضع bytes يُتخطّى) ─────
if (on('C') && process.env.T5_SORT_ORDER !== 'bytes') {
  const { execFileSync } = await import('node:child_process')
  const jar = await jarOf('admin_a')
  const names = (await q("select name from products where business_id = 1 and deleted_at is null order by id")).map((r) => r.name)
  for (const dir of ['asc', 'desc']) {
    const want = JSON.parse(execFileSync(phpWithIntl(execFileSync), [resolve(POC, 't5a/collator_sort.php')], { input: JSON.stringify({ names, dir }) }).toString())
    const got = []
    for (let p = 1; p <= 3; p++) { const r = await get(N, jar, `${ROUTES.inv}?sort=name&dir=${dir}&page=${p}`, { xhr: true }); got.push(...r.page.props.inventory.map((i) => i.name)) }
    check('C-collator', `ترتيب الاسم ${dir} بوضع collator = ترتيب PHP intl (ICU 78.3) على ${names.length} اسمًا`, JSON.stringify(got) === JSON.stringify(want.slice(0, got.length)) && got.length === names.length, { got: got.slice(0, 8), want: want.slice(0, 8) })
  }
}

// ───── W: القراءة لا تكتب شيئًا (القاعدة كلّها ما عدا sessions) ─────
const PAGES = [ROUTES.feed, ROUTES.inv, ROUTES.stocktake, ROUTES.adj, ROUTES.addons, ROUTES.inv + '?q=ورد&page=2', ROUTES.adj + '?q=تلف&sort=delta']
if (on('W')) {
  for (const u of ['admin_a', 'admin_b', 'inventory_a', 'admin_f']) {
    const jar = await jarOf(u)
    const d0 = await dbDigest(); for (const p of PAGES) await get(N, jar, p, { xhr: true }); const d1 = await dbDigest()
    check('W-writes-nothing', `AdonisJS ${u}: 7 صفحات لا تغيّر أيّ جدول`, d0 === d1, { before: d0.length })
    const l0 = await dbDigest(); for (const p of PAGES) await get(L, jar, p, { xhr: true }); const l1 = await dbDigest()
    const ld = Object.keys(JSON.parse(l1)).filter((t) => JSON.stringify(JSON.parse(l0)[t]) !== JSON.stringify(JSON.parse(l1)[t]))
    // مرصود: Laravel يكتب جدول cache وحده (مخبأ إطار العمل) — لا بيانات أعمال
    check('W-writes-nothing', `Laravel ${u}: نفس الصفحات تكتب cache وحده (مرصود: ${ld.join(',') || 'لا شيء'})`, ld.every((t) => ['cache', 'cache_locks'].includes(t)), { diff: ld })
  }
  // Ledger::ensureSystemAccounts: Laravel يكتب حسابًا ناقصًا في طلب قراءة؛ AdonisJS يردّ 501 ولا يكتب
  const acct = (await q("select * from accounts where business_id = 2 and system_key = 'prepaid_expenses'"))[0]
  const used = acct ? (await q('select count(*)::int c from journal_lines where account_id = $1', [acct.id]))[0].c : -1
  if (acct && used === 0) {
    const jar = await jarOf('admin_b')
    await q('delete from accounts where id = $1', [acct.id])
    const d0 = await dbDigest(); const n = await get(N, jar, ROUTES.adj, { xhr: true }); const d1 = await dbDigest()
    check('W-ensure-accounts', `حساب نظام ناقص: AdonisJS يردّ ${n.status} ويكتب شيئًا؟ ${d0 !== d1}`, n.status === 501 && d0 === d1, { status: n.status })
    const l = await get(L, jar, ROUTES.adj, { xhr: true }); const d2 = await dbDigest()
    check('W-ensure-accounts', `Laravel يكتب الحساب الناقص عند القراءة (مرصود: ${d1 !== d2})`, l.status === 200)
    const back = (await q("select count(*)::int c from accounts where business_id = 2 and system_key = 'prepaid_expenses'"))[0].c
    if (back === 0) await q('insert into accounts select * from (select $1::accounts a) x', [acct]).catch(() => {})
    check('W-ensure-accounts', 'الحساب أُعيد (Laravel أنشأه) ويقارن الآن', back === 1, { back })
    await both('W-ensure-accounts', 'بعد الإصلاح: التطابق عاد', jar, ROUTES.adj, { may501: true })
  } else check('W-ensure-accounts', 'حساب prepaid_expenses للمتجر 2 غير موجود أو مستعمل — الاختبار لم يُجرَ', false, { acct: !!acct, used })
}
finish(resolve(POC, 'results/' + (process.env.T5A_OUT ?? 't5a-results.json')), t0)
await db.end(); process.exit(0)
