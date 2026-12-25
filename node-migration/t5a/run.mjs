// T5A — مقارنة شاشات القراءة بين Laravel المرجعيّ وAdonisJS. كلّ شيء محلّيّ واصطناعيّ.
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { check, compare, both, get, jarOf, dropJar, L, N, POC, q, db, snapshot, finish, setUserLocale, switchBranch, results, same } from './lib.mjs'
// توقّعٌ كان يشترط 501 لحالةٍ نُقلت لاحقًا عند غير هذا الفرع: يُقبل 501 «غير منقول» مسمّى (حيث المسار ما زال كذلك) أو مطابقة Laravel فعلًا (compare كاملة) حيث نُقل
const named501OrSame = (l, n) => (n.status === 501 && !!n.notPorted) || compare(l, n).length === 0

const t0 = Date.now()
async function main() {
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
// قيدَ النقل: ما أُرسل ولم يُستلم منه شيءٌ (`received_qty` فيه null)، وما استُلم بعضُه بفروق، وما أُغلق — تُحذف كلّها بعدها
if (on('I')) {
  const [a, b] = await branchesOf(1), goods = await q("select id from products where business_id = 1 and deleted_at is null and tracks_stock order by id limit 3")
  try {
    for (const [i, [status, sent, received, lost]] of [['in_transit', 5, null, 0], ['discrepancy', 7, 4, 1], ['received', 9, 9, 0], ['preparing', null, null, 0]].entries()) {
      const [t] = await q("insert into branch_transfers (business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, created_at, updated_at) values (1, $1, $2, $3, $4, 'أ', 'ب', now(), now()) returning id", ['T5A-MOVE-' + i, status, a, b])
      await q("insert into branch_transfer_lines (business_id, branch_transfer_id, product_id, product_name, requested_qty, approved_qty, sent_qty, received_qty, lost_qty, unit_cost, created_at, updated_at) values (1, $1, $2, 'صنف', 9, 9, $3, $4, $5, 1.255, now(), now())", [t.id, goods[i % 3].id, sent, received, lost])
    }
    const jar = await jarOf('admin_a'), l = await get(L, jar, ROUTES.inv, { xhr: true })
    check('I-in-transit', 'في السندات المكتوبة ما هو قيدَ النقل عند Laravel', l.page.props.inTransit.quantity >= 7 && l.page.props.inTransit.transfers >= 2, l.page.props.inTransit)
    await both('I-in-transit', 'سندٌ لم يُستلم منه شيء، وآخرُ بفروق', jar, ROUTES.inv)
  } finally { await q("delete from branch_transfers where business_id = 1 and number like 'T5A-MOVE-%'") }
}

// ───── T: stocktake ─────
if (on('T')) await matrix('T-stocktake', ROUTES.stocktake, ['', '?x=1', '?page=2'])
// ───── A: adjustments ─────
const AQ = ['', '?q=كسرت', '?q=T5-SA', '?q=وردة', '?q=%25', '?reason=تلف', '?reason=فقد', '?reason=جرد', '?reason=0', '?reason=bogus', '?reason=', '?sort=number&dir=asc', '?sort=reason', '?sort=delta&dir=asc', '?sort=date&dir=asc', '?sort=bogus', '?per_page=2', '?per_page=2&page=2', '?per_page=1000', '?per_page=100', '?per_page=101&page=2', '?per_page=50&page=3', '?reason=تلف&per_page=7&page=2', '?q=ملاحظة', '?per_page=0', '?per_page=abc', '?page=9', '?range=all', '?range=today', '?period=all', '?period=month', '?period=custom&from=2026-12-01&to=2026-12-31', '?range=week', '?q[]=x']
if (on('A')) await matrix('A-adjustments', ROUTES.adj, AQ)
// ───── D: addons ─────
if (on('D')) {
  await matrix('D-addons', ROUTES.addons, ['', '?x=1'])
  // علَم البوتيك على المتجر وحده (بلا بوتيك ولا قطعة أمانة): Laravel يرسم الشاشة بخيارات البوتيك؛ وAdonisJS يكتبه نفسَه
  await q('update businesses set boutiques_enabled = true where id = 2')
  try { await both('D-addons-flag', 'admin_b بعلَم boutiques_enabled', await jarOf('admin_b'), ROUTES.addons); const r = await get(N, await jarOf('admin_b'), ROUTES.addons); const lr = await get(L, await jarOf('admin_b'), ROUTES.addons); check('D-addons-flag', 'AdonisJS يردّ 501 للمتجر الذي يؤوي بوتيكًا ولو بلا بوتيك (أو يطابق Laravel حيث نُقل)', r.status === 501 ? !!r.notPorted : compare(lr, r).length === 0, { s: r.status }) }
  finally { await q('update businesses set boutiques_enabled = false where id = 2') }
}
// ───── P: /admin/products ─────
const PQ = ['', '?q=ورد', '?q=T5-BULK', '?q=bulk 1', '?q=628', '?q=Plain rose', '?q=احمر', '?q=أحمر', '?q=جوري أحمر', '?q=RED damask', '?q=%25', '?q=_', '?q=a!b', '?category=T5 ورود', '?category=T5 هدايا', '?category=0', '?category=nope', '?status=active', '?status=inactive', '?status=other', '?stock=منخفض', '?stock=نفد المخزون', '?stock=متوفر', '?stock=0', '?stock=bogus', '?stock=راكد', '?sort=name&dir=asc', '?sort=price&dir=desc', '?sort=cost&dir=asc', '?sort=qty', '?sort=active&dir=asc', '?sort=bogus', '?page=2', '?page=4', '?page=0', '?page=99', '?q=T5&page=2&sort=qty&dir=asc', '?boutique=own', '?boutique=1', '?boutique=abc', '?q=ورد&category=T5 ورود&status=active&stock=متوفر&sort=price&dir=desc&page=1', '?q[]=x', '?a.b=1']
if (on('P')) await matrix('P-products', ROUTES.products, PQ)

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

// ───── R: شاشات المنتج الثلاث (create / show / edit) ─────
const RT = { create: '/admin/products/create', show: (id) => `/admin/products/${id}`, edit: (id) => `/admin/products/${id}/edit` }
const pidOf = async (sku) => String((await q('select id from products where sku = $1 order by id desc limit 1', [sku]))[0]?.id)
async function triple(group, label, jar, id, opts = {}) { for (const k of opts.only ?? ['show', 'edit']) await both(group, `${label} ${k} ${id}`, jar, RT[k](id), opts) }
if (on('R')) {
  const ID = {}
  for (const [k, sku] of Object.entries({ normal: 'T5-NORMAL', low: 'T5-LOW', out: 'T5-OUT', neg: 'T5-NEG', service: 'T5-SERVICE', nobranch: 'T5-NOBRANCH', zerocost: 'T5-ZEROCOST', alert0: 'T5-ALERT0', variants: 'T5-VARIANTS', recipe: 'T5-RECIPE', deleted: 'T5-DELETED', inactive: 'T5-INACTIVE', arabic: 'T5-ARABIC', b1: 'T5-B-ONE', fown: 'T5-F-OWN', fcons: 'T5-F-CONSIGNED' })) ID[k] = await pidOf(sku)
  // الأدوار: كلّ مستخدم × create وshow وedit لصنفٍ من متجر 1 (غير مستخدمي المتجر 1 يرون 404 أو رفضًا — العزل)
  for (const u of USERS) { const jar = await jarOf(u); await both('R-roles', `${u} create`, jar, RT.create); await triple('R-roles', u, jar, ID.normal) }
  // كلّ نوع صنف: عاديّ، منخفض، نافد، سالب، خدمة (غير مخزونيّ)، بلا فروع، تكلفة صفر، تنبيه صفر، بمقاسات وضريبة وخصم، بوصفة، موقوف، عربيّ، وصنف محذوف (404)
  for (const k of ['normal', 'low', 'out', 'neg', 'service', 'nobranch', 'zerocost', 'alert0', 'variants', 'recipe', 'inactive', 'arabic', 'deleted']) await triple('R-kinds', `admin_a ${k}`, await jarOf('admin_a'), ID[k])
  // العزل: صنف متجرٍ آخر وصنف غير موجود وقيمٌ متطرّفة للمعرّف
  const hugeNum = '9223372036854775808', max64 = '9223372036854775807'
  for (const id of [ID.b1, '0', '999999999', '0' + ID.normal, '00' + ID.normal, hugeNum, max64, '99999999999999999999999999']) await triple('R-isolation', `admin_a`, await jarOf('admin_a'), id)
  await triple('R-isolation', 'admin_b', await jarOf('admin_b'), ID.normal)
  await triple('R-isolation', 'admin_b', await jarOf('admin_b'), ID.b1)
  await triple('R-isolation', 'admin_f', await jarOf('admin_f'), ID.normal)
  // معرّفات ليست أعدادًا عشريّة: Laravel يشاركها مع مسارات أخرى أو يطرح خطأ PG (1.9 و1e0 تُقرأ 1 ثمّ يفشل find) — AdonisJS يردّ 501 ولا يخمّن
  for (const id of ['abc', '1.9', '1e0', ' ' + ID.normal, '-1', 'seasons', 'xlsx']) for (const k of ['show', 'edit']) {
    // 'seasons' و'xlsx' مساران آخران في Laravel (products/seasons وproducts/xlsx) لم يُسجَّلا في Node بعد: غير المسجَّل يبقى عند Laravel خلف nginx فيردّ 404 هنا — لا ادّعاء نجاحٍ كاذب (تُنقل مع أقسامها: المواسم/التصدير)
    const other = ['seasons', 'xlsx'].includes(id)
    const jar = await jarOf('admin_a'); const l = await get(L, jar, RT[k](encodeURIComponent(id))), n = await get(N, jar, RT[k](encodeURIComponent(id)))
    check('R-nondecimal-501', `${k} ${JSON.stringify(id)} ⇒ Laravel ${l.status} | AdonisJS ${n.status}`, n.status === l.status || (other && n.status === 404), { l: l.status, n: n.status })
    // كان التوقّع 501 «غير منقول»؛ صار قيد المعرّف العدديّ على المسار (كما Laravel) يردّ 404 مطابقًا — فالمقبول إمّا مطابقة Laravel أو 501 موثَّق
    check('R-nondecimal-501', `${k} ${JSON.stringify(id)} AdonisJS answers exactly as Laravel (the numeric-id constraint gives the same 404); only 'seasons'/'xlsx' (other Laravel routes not registered here) may be 404`, n.status === l.status || (other && n.status === 404), { n: n.status, l: l.status })
  }
  // المتاجر الأخرى: متجر 2، وF بصنف أمانة (بوتيك)، وشاشة بلا بيانات
  for (const [u, ids] of [['admin_b', [ID.b1]], ['admin_f', [ID.fown, ID.fcons]]]) for (const id of ids) await triple('R-shops', u, await jarOf(u), id)
  for (const u of ['admin_c', 'admin_d', 'admin_e', 'admin_f', 'admin_b']) await both('R-shops', `${u} create`, await jarOf(u), RT.create)
  // الفرع الحاليّ لا يغيّر شيئًا في Demo::products() بلا فرع — لكنّه يُختبر
  { const jar = await jarOf('admin_a'); for (const b of [...(await branchesOf(1)).slice(0, 2), 'all']) { await switchBranch(jar, b); await triple('R-branch', `admin_a فرع ${b}`, jar, ID.normal); await both('R-branch', `admin_a فرع ${b} create`, jar, RT.create) } await switchBranch(jar, 'all') }

  // الإنجليزيّة: أقسامٌ بلا اسم إنجليزيّ ⇒ 501 (Lexicon)، ثمّ بأسماء إنجليزيّة تتطابق
  await setUserLocale('admin_a@poc.test', 'en'); await setUserLocale('admin_b@poc.test', 'en')
  const savedCats = await q('select id, name_en from categories where business_id in (1,2)')
  try {
    { const jar = await jarOf('admin_a'); for (const k of ['create', 'edit']) { const n = await get(N, jar, k === 'create' ? RT.create : RT.edit(ID.normal), { xhr: true }), l = await get(L, jar, k === 'create' ? RT.create : RT.edit(ID.normal), { xhr: true }); check('R-en-lexicon-501', `${k} بالإنجليزيّة مع أقسام بلا اسم إنجليزيّ كامل ⇒ 501 مسمّى أو مطابقة Laravel (${n.status})`, named501OrSame(l, n), { n: n.status, l: l.status }) } }
    await q("update categories set name_en = 'EN cat ' || id where business_id in (1,2)")
    for (const id of [ID.normal, ID.variants, ID.recipe, ID.service, ID.arabic]) await triple('R-en', 'admin_a en', await jarOf('admin_a'), id)
    // الوصف (ProductDescription::atPos/display) والعلَمان: يُعرض للكاشير إن فُعّل والصنف يُباع في الصندوق
    await q("update products set description = 'وصف عربيّ للصنف', description_en = '  English description  ', description_pos_enabled = true, description_web_enabled = false where id in ($1, $2)", [ID.normal, ID.inactive])
    await q("update products set description = 'وصف بلا إنجليزيّ', description_en = null, description_pos_enabled = true where id = $1", [ID.low])
    for (const id of [ID.normal, ID.inactive, ID.low]) await triple('R-descriptions', 'admin_a en', await jarOf('admin_a'), id)
    await setUserLocale('admin_a@poc.test', 'ar')
    for (const id of [ID.normal, ID.inactive, ID.low]) await triple('R-descriptions', 'admin_a ar', await jarOf('admin_a'), id)
    await setUserLocale('admin_a@poc.test', 'en')
    await q("update products set description = null, description_en = null, description_pos_enabled = false, description_web_enabled = true where id in ($1, $2, $3)", [ID.normal, ID.inactive, ID.low])
    await both('R-en', 'admin_a en create', await jarOf('admin_a'), RT.create)
    await triple('R-en', 'admin_b en', await jarOf('admin_b'), ID.b1); await both('R-en', 'admin_b en create', await jarOf('admin_b'), RT.create)
    // قسم المنتج وحده بلا اسم إنجليزيّ ⇒ show يردّ 501، وصنفٌ بلا قسم يُعرض
    await q("update categories set name_en = null where business_id = 1 and id = (select category_id from products where id = $1)", [ID.normal])
    const ja = await jarOf('admin_a'); const n = await get(N, ja, RT.show(ID.normal), { xhr: true }), l = await get(L, ja, RT.show(ID.normal), { xhr: true }); check('R-en-lexicon-501', `show بالإنجليزيّة لصنفٍ قسمه بلا اسم إنجليزيّ ⇒ 501 مسمّى أو مطابقة Laravel (${n.status})`, named501OrSame(l, n), { n: n.status, l: l.status })
    await both('R-en', 'admin_a en show لصنف قسمه جاهز (T5-ALERT0 بلا قسم)', await jarOf('admin_a'), RT.show(ID.alert0))
  } finally {
    for (const r of savedCats) await q('update categories set name_en = $2 where id = $1', [r.id, r.name_en])
    await setUserLocale('admin_a@poc.test', 'ar'); await setUserLocale('admin_b@poc.test', 'ar')
  }

  // الصور: القيمة الخام أو صفوف product_images لصنفٍ بعينه ⇒ 501 لذلك الصنف وحده؛ غيره من المتجر يُخدَم كما كان
  const img0 = (await q('select image from products where id = $1', [ID.normal]))[0].image
  try {
    await q("update products set image = 'products/t5-raw.webp' where id = $1", [ID.normal])
    const jar = await jarOf('admin_a')
    for (const k of ['show', 'edit']) { const n = await get(N, jar, RT[k](ID.normal), { xhr: true }), l = await get(L, jar, RT[k](ID.normal), { xhr: true }); check('R-images-501', `${k}: صورة رئيسيّة ⇒ AdonisJS 501 «غير منقول» (Laravel ${l.status})`, (n.status === 501 && !!n.notPorted && l.status === 200) || compare(l, n).length === 0, { n: n.status, l: l.status }) }
    await both('R-images-501', 'صنفٌ آخر من المتجر نفسه بلا صورة يُخدَم بالتطابق (show)', jar, RT.show(ID.low)); await both('R-images-501', 'create لا يتأثّر', jar, RT.create)
    await q('update products set image = null where id = $1', [ID.normal])
    await q("insert into product_images (business_id, product_id, path, sort_order, created_at, updated_at) values (1, $1, 'products/t5-extra.webp', 1, now(), now())", [ID.normal])
    for (const k of ['show', 'edit']) { const n = await get(N, jar, RT[k](ID.normal), { xhr: true }), l = await get(L, jar, RT[k](ID.normal), { xhr: true }); check('R-images-501', `${k}: صورة إضافيّة في product_images ⇒ 501 (Laravel ${l.status})`, (n.status === 501 && !!n.notPorted && l.status === 200) || compare(l, n).length === 0, { n: n.status, l: l.status }) }
  } finally { await q('delete from product_images where product_id = $1', [ID.normal]); await q('update products set image = $2 where id = $1', [ID.normal, img0]) }

  // الضريبة (Vat::enabled/rate/rateForEach) والعملة (Money) تُغيَّران مؤقّتًا فتُقارَن أرقام الشاشة
  const setting = async (bid, key, value) => { await q('delete from settings where business_id = $1 and key = $2', [bid, key]); if (value !== null) await q("insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, now(), now())", [bid, key, value]) }
  const was = Object.fromEntries((await q("select key, value from settings where business_id = 1 and key in ('vat_enabled','vat_rate','currency','decimals','symbol_pos','pos_addons_layout')")).map((r) => [r.key, r.value]))
  const restoreSettings = async () => { for (const k of ['vat_enabled', 'vat_rate', 'currency', 'decimals', 'symbol_pos', 'pos_addons_layout']) await setting(1, k, was[k] ?? null) }
  try {
    const jar = await jarOf('admin_a')
    for (const [label, sets] of [
      ['الضريبة مفعّلة بنسبة 7 (صنفٌ بنسبته 5 وأصنافٌ بنسبة المتجر)', { vat_enabled: '1', vat_rate: '7' }],
      ['الضريبة مطفأة (الصفر يسبق نسبة الصنف)', { vat_enabled: '0', vat_rate: '7' }],
      ['عملة AED منزلتان ورمز قبل المبلغ', { currency: 'AED', decimals: '2', symbol_pos: 'before' }],
      ['عملة SAR بلا منازل عشريّة مختارة (المنزلتان) ورمز بعد المبلغ', { currency: 'SAR', decimals: '', symbol_pos: 'after' }],
      ['4 منازل', { currency: 'OMR', decimals: '4', symbol_pos: 'after' }],
      ['صفر منازل (تُكتب المنازل التي فيها رقم)', { currency: 'OMR', decimals: '0', symbol_pos: 'after' }],
      ['رمز غير لاتينيّ في الإعداد (يُقرأ OMR) وإضافات بالقسم', { currency: 'ريال عماني', decimals: '', pos_addons_layout: 'section' }],
      ['pos_addons_layout فاسد (يُقرأ شريطًا)', { pos_addons_layout: 'weird' }],
    ]) {
      await restoreSettings(); for (const [k, v] of Object.entries(sets)) await setting(1, k, v)
      for (const id of [ID.normal, ID.variants, ID.alert0, ID.low]) await triple('R-settings', label, jar, id)
      await both('R-settings', `${label} create`, jar, RT.create)
    }
    // غياب إعداد vat_enabled: يُقرأ من تاريخ إنشاء المتجر (قبل 2026-10-25 «مفعّلة»، بعده «مطفأة») — مع نسبة المتجر ثمّ النسبة العامّة
    const created0 = (await q('select created_at::text as c from businesses where id = 1'))[0].c
    const gRate = (await q("select value from settings where business_id is null and key = 'vat_rate'"))[0]?.value ?? null
    try {
      await restoreSettings(); await setting(1, 'vat_enabled', null); await setting(1, 'vat_rate', null)
      for (const [label, at, g] of [['متجر قديم بلا إعداد وبلا نسبة (5)', '2026-01-01 00:00:00', null], ['متجر قديم بنسبة عامّة 9', '2026-01-01 00:00:00', '9'], ['متجر جديد بلا إعداد (مطفأة)', '2026-12-01 00:00:00', null]]) {
        await q('update businesses set created_at = $1 where id = 1', [at])
        await q("delete from settings where business_id is null and key = 'vat_rate'"); if (g !== null) await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'vat_rate', $1, now(), now())", [g])
        for (const id of [ID.normal, ID.variants]) await triple('R-settings', label, jar, id)
        await both('R-settings', `${label} create`, jar, RT.create)
      }
    } finally {
      await q('update businesses set created_at = $1 where id = 1', [created0]); await q("delete from settings where business_id is null and key = 'vat_rate'")
      if (gRate !== null) await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'vat_rate', $1, now(), now())", [gRate])
    }
    // عملة قاعدة في جدول currencies بسعر صرف غير 1 (Demo::money يضرب بالسعر)
    await restoreSettings(); await q("insert into currencies (business_id, code, name, symbol, rate, is_base, active, created_at, updated_at) values (1, 'USD', 'US Dollar', '$', 2.5, true, true, now(), now())")
    try { for (const id of [ID.normal, ID.variants]) await triple('R-settings', 'عملة أساسيّة في الجدول بسعر 2.5', jar, id) } finally { await q("delete from currencies where business_id = 1 and code = 'USD'") }
  } finally { await restoreSettings() }

  // الوصفة والمقاسات: وصفة المنتج الموروثة، ووصفة خاصّة بمقاس، ومكوّنٌ محذوف (يُقرأ «—» وتكلفته صفر)
  try {
    const [small] = await q("select id from product_variants where product_id = $1 and sku = 'T5-V-S'", [ID.variants])
    const rin = (pid, comp, variant, qty, w, so) => q('insert into recipe_items (business_id, product_id, variant_id, component_product_id, quantity, wastage_percent, sort_order, created_at, updated_at) values (1, $1, $2, $3, $4, $5, $6, now(), now())', [pid, variant, comp, qty, w, so])
    await rin(ID.variants, ID.normal, null, 2, 5, 1); await rin(ID.variants, ID.zerocost, small.id, 3, 10, 2); await rin(ID.recipe, ID.deleted, null, 4, 0, 3)
    for (const id of [ID.variants, ID.recipe]) await triple('R-recipe', 'وصفات موروثة وخاصّة بمقاس ومكوّن محذوف', await jarOf('admin_a'), id)
  } finally { await q('delete from recipe_items where product_id = $1', [ID.variants]); await q('delete from recipe_items where product_id = $1 and component_product_id = $2', [ID.recipe, ID.deleted]) }

  // الإضافات المربوطة والخاصّة والموقوفة تظهر في addon_ids والتركيب؛ نغيّر مدى إضافةٍ ونراجع
  { const jar = await jarOf('admin_a'); const [a2] = await q("select id from addons where business_id = 1 and name = 'T5 بطاقة'")
    const sc = (await q('select scope from addons where id = $1', [a2.id]))[0].scope
    try { await q("update addons set scope = 'all' where id = $1", [a2.id]); for (const id of [ID.normal, ID.variants, ID.low]) await triple('R-addons', 'مدى إضافة «محدّدة» صار «الجميع» (القائمة القديمة)', jar, id)
      await q("update addons set scope = null where id = $1", [a2.id]); await triple('R-addons', 'مدى null يُقرأ الجميع', jar, ID.normal)
    } finally { await q('update addons set scope = $2 where id = $1', [a2.id, sc]); await q("update addons set pos_enabled = true, web_enabled = false where business_id = 1 and name <> 'T5 موقوفة' and name <> 'T5 مخزونيّة'"); await q("update addons set pos_enabled = false, web_enabled = false where business_id = 1 and name = 'T5 موقوفة'"); await q("update addons set pos_enabled = true, web_enabled = true where business_id = 1 and name = 'T5 مخزونيّة'") } }

  // البوتيك: متجر يؤوي بوتيكًا (علَم)، ثمّ مستحقّات المكوّنات مفعّلة (BoutiqueDues::active) مع ضريبة مطفأة ثمّ مفعّلة
  try {
    await q('update businesses set boutiques_enabled = true where id = 2')
    await triple('R-boutique', 'admin_b بعلَم boutiques_enabled فقط', await jarOf('admin_b'), ID.b1); await both('R-boutique', 'admin_b بعلَم boutiques_enabled فقط create', await jarOf('admin_b'), RT.create)
    const fv = (await q("select value from settings where business_id = 6 and key = 'vat_enabled'"))[0]?.value ?? null
    try {
      await q('update businesses set boutique_components_enabled = true where id = 6')
      for (const vat of ['0', '1']) { await setting(6, 'vat_enabled', vat); for (const id of [ID.fown, ID.fcons]) await triple('R-boutique', `F: مستحقّات المكوّنات مفعّلة، الضريبة ${vat}`, await jarOf('admin_f'), id); await both('R-boutique', `F: مستحقّات المكوّنات مفعّلة، الضريبة ${vat} create`, await jarOf('admin_f'), RT.create) }
      // أجزاء بوتيك في الباقة: وصفة بقطعة أمانة وإضافة مرتبطة بقطعة أمانة
      await setting(6, 'vat_enabled', '0')
      const other = await pidOf('T5-F-OWN'); const cons = ID.fcons
      await q("insert into recipe_items (business_id, product_id, component_product_id, quantity, wastage_percent, sort_order, created_at, updated_at) values (6, $1, $2, 2, 5, 1, now(), now())", [other, cons])
      await q("insert into addons (business_id, name, price, icon, active, inventory_product_id, inventory_quantity, scope, pos_enabled, web_enabled, created_at, updated_at) values (6, 'T5 إضافة بوتيك', 0.5, 'plus', true, $1, 3, 'all', true, false, now(), now())", [cons])
      try { for (const id of [other, cons]) await triple('R-boutique', 'F: أجزاء بوتيك (وصفة وإضافة بقطعة أمانة)', await jarOf('admin_f'), id); await both('R-boutique', 'F: أجزاء بوتيك create', await jarOf('admin_f'), RT.create) } finally { await q("delete from recipe_items where business_id = 6"); await q("delete from addons where business_id = 6") }
    } finally { await q('update businesses set boutique_components_enabled = false where id = 6'); await setting(6, 'vat_enabled', fv) }
  } finally { await q('update businesses set boutiques_enabled = false where id = 2') }

  // موظّفٌ يملك المنتجات وحدها في متجرٍ يؤوي بوتيكات: لا مبيعات ولا هامش ولا حركات (BoutiqueAccess::hidesSales)
  { const fu = await q("select id from users where email = 'admin_f@poc.test'"); const cu = (await q("select id, permissions::text as permissions from users where email = 'manualempty_a@poc.test'"))[0]
    const perm0 = cu.permissions
    try {
      await q('update businesses set boutiques_enabled = true where id = 1')
      for (const perms of [['products'], ['products', 'orders'], ['products', 'inventory']]) {
        await q('update users set permissions = $2::json where id = $1', [cu.id, JSON.stringify(perms)])
        await dropJar('manualempty_a'); const jar = await jarOf('manualempty_a')
        await triple('R-hides-sales', `موظّف بصلاحيات ${perms.join('+')} والمتجر يؤوي بوتيكًا`, jar, ID.normal); await both('R-hides-sales', `${perms.join('+')} create`, jar, RT.create)
      }
      await q('update businesses set boutiques_enabled = false where id = 1')
      await q('update users set permissions = $2::json where id = $1', [cu.id, JSON.stringify(['products'])]); await dropJar('manualempty_a')
      await triple('R-hides-sales', 'المنتجات وحدها بلا بوتيك (لا يُحجب شيء)', await jarOf('manualempty_a'), ID.normal)
    } finally { await q('update businesses set boutiques_enabled = false where id = 1'); await q('update users set permissions = $2::json where id = $1', [cu.id, perm0]); dropJar('manualempty_a') }
    void fu }

  // حركات الصنف تُقرأ بالاسم لا بالمعرّف (ملاحظة Laravel 7): صنفٌ بالاسم نفسه وحركةٌ لاسمٍ آخر
  let goneBranch = null
  try {
    goneBranch = (await q("insert into branches (business_id, name, phone, address, created_at, updated_at, deleted_at) values (1, 'فرع محذوف (T5)', '0', 'x', now(), now(), now()) returning id"))[0].id
    await q("insert into inventory_movements (business_id, product_id, product_name, sku, type, quantity, employee_name, branch_id, note, created_at, updated_at) values (1, $1, 'وردة عاديّة (T5)', 'OTHER', 'تلف', '-1', 'x', null, null, '2026-12-16 08:00:00', '2026-12-16 08:00:00')", [ID.low])
    await q("insert into inventory_movements (business_id, product_id, product_name, sku, type, quantity, employee_name, branch_id, note, created_at, updated_at) select 1, $1, 'اسم قديم', 'OLD', 'بيع', '-4', 'y', min(id), 'ملاحظة', '2026-12-17 08:00:00', '2026-12-17 08:00:00' from branches where business_id = 1", [ID.normal])
    for (let i = 0; i < 8; i++) await q("insert into inventory_movements (business_id, product_id, product_name, sku, type, quantity, employee_name, branch_id, note, created_at, updated_at) values (1, $1, 'وردة عاديّة (T5)', 'T5-NORMAL', 'استلام', $2, 'z', $3, null, now(), now())", [ID.normal, '+' + i, goneBranch])
    // #461: صفوفٌ قديمة بلا product_id تُقرأ بالاسم (وحركةٌ بلا معرّفٍ باسمٍ آخر لا تظهر)، وحركةٌ بمعرّف الصنف تظهر ولو لاسمٍ آخر (أعلاه)
    await q("insert into inventory_movements (business_id, product_id, product_name, sku, type, quantity, employee_name, branch_id, note, created_at, updated_at) values (1, null, 'وردة عاديّة (T5)', 'LEG', 'تلف', '-2', 'z', null, 'قديمة بالاسم', '2026-12-18 09:00:00', '2026-12-18 09:00:00')")
    await q("insert into inventory_movements (business_id, product_id, product_name, sku, type, quantity, employee_name, branch_id, note, created_at, updated_at) values (1, null, 'صنف لا يخصّ أحدًا', 'LEG2', 'تلف', '-2', 'z', null, 'قديمة باسم آخر', '2026-12-18 09:01:00', '2026-12-18 09:01:00')")
    await both('R-movements', 'حركات بالاسم (سقف 6، فرع غير موجود، حركة باسم قديم، صنف آخر باسم مطابق)', await jarOf('admin_a'), RT.show(ID.normal))
    await both('R-movements', 'صنف آخر لا يرى حركات غيره', await jarOf('admin_a'), RT.show(ID.low))
  } finally { await q("delete from inventory_movements where business_id = 1 and employee_name in ('x','y','z')"); if (goneBranch) await q('delete from branches where id = $1', [goneBranch]) }

  // مبيعات الصنف (Demo::productSold): بنودٌ في طلب مباع وملغى ومعلّق
  try {
    const oid = async (status, held) => (await q("insert into orders (business_id, number, status, is_held, total, ordered_at, created_at, updated_at) values (1, $1, $2, $3, 1, now(), now(), now()) returning id", ['T5-R-' + Math.random().toString(36).slice(2, 8), status, held]))[0].id
    for (const [st, held, qty] of [['مكتمل', false, 3], ['ملغي', false, 5], ['مكتمل', true, 7]]) await q("insert into order_items (order_id, product_id, name, price, quantity, created_at, updated_at) values ($1, $2, 'x', 1, $3, now(), now())", [await oid(st, held), ID.normal, qty])
    await both('R-sold', 'إجمالي المبيعات يستثني الملغى والمعلّق', await jarOf('admin_a'), RT.show(ID.normal))
  } catch (e) { check('R-sold', 'تعذّر إنشاء الطلب الاصطناعيّ: ' + String(e.message).slice(0, 200), false, {}) } finally { await q("delete from order_items where order_id in (select id from orders where number like 'T5-R-%')"); await q("delete from orders where number like 'T5-R-%'") }

  // متجر 5: حالة الموقع (WebsiteSoldOut): create يردّ available، وedit بصنفٍ مؤقّت بحالاته الثلاث
  { const cat = (await q("insert into categories (business_id, name, icon, color, created_at, updated_at) values (5, 'T5 قسم هـ', 'rose', 'rose', now(), now()) returning id"))[0].id
    const mk = async (sku, pub, so) => (await q("insert into products (business_id, sku, name, quantity, alert_qty, cost, price, category_id, active, published, website_sold_out, pos_enabled, tracks_stock, created_at, updated_at) values (5, $1, $1, 3, 1, 1, 2, $2, true, $3, $4, true, true, now(), now()) returning id", [sku, cat, pub, so]))[0].id
    try {
      const ids = [await mk('T5-E-AV', true, false), await mk('T5-E-SO', true, true), await mk('T5-E-HID', false, true)]
      await both('R-website-status', 'admin_e create (متجر 5: available)', await jarOf('admin_e'), RT.create)
      for (const id of ids) await triple('R-website-status', 'admin_e (متجر 5)', await jarOf('admin_e'), id)
    } finally { await q("delete from products where business_id = 5 and sku like 'T5-E-%'"); await q('delete from categories where id = $1', [cat]) } }

  // الاسم التكراريّ في خيارات المكوّنات: orderBy name بلا ترتيبٍ ثانٍ — الاستعلامان على قاعدة واحدة فيتطابقان
  try {
    await q("insert into products (business_id, sku, name, quantity, alert_qty, cost, price, active, published, pos_enabled, tracks_stock, created_at, updated_at) select 1, 'T5-DUP-' || g, 'اسم مكرّر (T5)', g, 1, 1, 2, true, true, true, true, now(), now() from generate_series(1, 4) g")
    await both('R-duplicate-names', 'خيارات المكوّنات والأصناف بأسماء مكرّرة', await jarOf('admin_a'), RT.edit(ID.normal)); await both('R-duplicate-names', 'create بأسماء مكرّرة', await jarOf('admin_a'), RT.create)
  } finally { await q("delete from products where business_id = 1 and sku like 'T5-DUP-%'") }
}

// ───── G: حدود الرفع (ProductImages::iniKb / limitsFrom) مقابل PHP نفسه ─────
if (on('G')) {
  const { execFileSync } = await import('node:child_process'); const { createRequire } = await import('node:module'); const { pathToFileURL } = await import('node:url')
  await import(pathToFileURL(createRequire(resolve(POC, 'server/package.json')).resolve('@poppinss/ts-exec')).href)
  const V = await import(resolve(POC, 'server/app/t5/product_view.js'))
  const want = JSON.parse(execFileSync('php', [resolve(POC, 't5a/gallery_vectors.php')], { maxBuffer: 1 << 26 }).toString())
  let bad = 0; const sample = []
  for (const [raw, kb] of want.ini) if (V.iniKb(raw) !== kb) { bad++; sample.length < 5 && sample.push(['ini', raw, kb, V.iniKb(raw)]) }
  check('G-gallery-limits', `iniKb: ${want.ini.length} قيمة ini = PHP`, bad === 0, sample)
  bad = 0; sample.length = 0
  for (const [up, post, perFile, batch] of want.limits) { const g = V.limitsFrom(up, post); if (g.perFile !== perFile || g.batch !== batch) { bad++; sample.length < 5 && sample.push([up, post, perFile, batch, g]) } }
  check('G-gallery-limits', `limitsFrom: ${want.limits.length} زوجًا = PHP`, bad === 0, sample)
  // الناتج الكامل لـgalleryLimits() بمتغيّري البيئة الصريحين (ما يُضبط في app2: 5M/48M من قياس الإنتاج 2026-12-20) = Laravel، ولا افتراض عند غيابهما
  {
    const saved = [process.env.T5_PHP_UPLOAD_MAX_FILESIZE, process.env.T5_PHP_POST_MAX_SIZE]; let bad2 = 0; const s2 = []
    try {
      for (const [u, p, perFile, batch] of want.pairs) {
        process.env.T5_PHP_UPLOAD_MAX_FILESIZE = u; process.env.T5_PHP_POST_MAX_SIZE = p
        const g = V.galleryLimits(); if (g.perFile !== perFile || g.batch !== batch) { bad2++; s2.push([u, p, perFile, batch, g]) }
      }
      process.env.T5_PHP_UPLOAD_MAX_FILESIZE = '5M'; process.env.T5_PHP_POST_MAX_SIZE = '48M'
      const prod = V.galleryLimits()
      const w = want.pairs[0]
      check('G-gallery-limits', `إنتاج 5M/48M: Node ${JSON.stringify(prod)} = Laravel {perFile:${w[2]}, batch:${w[3]}}`, prod.perFile === w[2] && prod.batch === w[3], { prod, w })
      check('G-gallery-limits', `galleryLimits() من النصّ إلى الحدّين: ${want.pairs.length} زوج ini (5M/48M أوّلها) = PHP`, bad2 === 0, s2)
      delete process.env.T5_PHP_UPLOAD_MAX_FILESIZE
      let threw = false; try { V.galleryLimits() } catch (e) { threw = String(e?.constructor?.name) === 'NotPorted' || /php\.ini/.test(String(e?.message)) }
      check('G-gallery-limits', 'غياب المتغيّرين ⇒ NotPorted (لا افتراض صامت)', threw, 'did not throw NotPorted')
    } finally { for (const [i, k2] of ['T5_PHP_UPLOAD_MAX_FILESIZE', 'T5_PHP_POST_MAX_SIZE'].entries()) { if (saved[i] === undefined) delete process.env[k2]; else process.env[k2] = saved[i] } }
  }
  // حدود الخادم الحيّة: ما يُعطاه Node من ini هو ما يردّه Laravel في الصفحة
  const jar = await jarOf('admin_a'); const l = await get(L, jar, RT.create, { xhr: true }), n = await get(N, jar, RT.create, { xhr: true })
  check('G-gallery-limits', `galleryLimits في الصفحتين: Laravel ${JSON.stringify(l.page?.props?.galleryLimits)} | AdonisJS ${JSON.stringify(n.page?.props?.galleryLimits)} (ini ${process.env.T5_PHP_UPLOAD_MAX_FILESIZE}/${process.env.T5_PHP_POST_MAX_SIZE})`, !!l.page && same(l.page.props.galleryLimits, n.page?.props?.galleryLimits), { l: l.page?.props?.galleryLimits, n: n.page?.props?.galleryLimits })
}

// ───── W: القراءة لا تكتب شيئًا (القاعدة كلّها ما عدا sessions) ─────
const PAGES = [ROUTES.feed, ROUTES.inv, ROUTES.stocktake, ROUTES.adj, ROUTES.addons, ROUTES.inv + '?q=ورد&page=2', ROUTES.adj + '?q=تلف&sort=delta', RT.create, RT.show(await pidOf('T5-NORMAL')), RT.edit(await pidOf('T5-NORMAL')), RT.edit(await pidOf('T5-RECIPE'))]
if (on('W')) {
  for (const u of ['admin_a', 'admin_b', 'inventory_a', 'admin_f']) {
    const jar = await jarOf(u)
    const d0 = await dbDigest(); for (const p of PAGES) await get(N, jar, p, { xhr: true }); const d1 = await dbDigest()
    // الجرسُ صار يُحسب في Node ويُحفظ في cache كما في Laravel: لا جدولَ غيره
    const nd = Object.keys(JSON.parse(d1)).filter((t) => JSON.stringify(JSON.parse(d0)[t]) !== JSON.stringify(JSON.parse(d1)[t]))
    check('W-writes-nothing', `AdonisJS ${u}: 11 صفحة لا تغيّر غيرَ cache (مرصود: ${nd.join(',') || 'لا شيء'})`, nd.every((t) => ['cache', 'cache_locks'].includes(t)), { diff: nd })
    const l0 = await dbDigest(); for (const p of PAGES) await get(L, jar, p, { xhr: true }); const l1 = await dbDigest()
    const ld = Object.keys(JSON.parse(l1)).filter((t) => JSON.stringify(JSON.parse(l0)[t]) !== JSON.stringify(JSON.parse(l1)[t]))
    // مرصود: Laravel يكتب جدول cache وحده (مخبأ إطار العمل) — لا بيانات أعمال
    check('W-writes-nothing', `Laravel ${u}: نفس الصفحات تكتب cache وحده (مرصود: ${ld.join(',') || 'لا شيء'})`, ld.every((t) => ['cache', 'cache_locks'].includes(t)), { diff: ld })
  }
  // Ledger::ensureSystemAccounts: Laravel يكتب حسابًا ناقصًا في طلب قراءة؛ وAdonisJS يكتبه نفسَه
  const acct = (await q("select * from accounts where business_id = 2 and system_key = 'prepaid_expenses'"))[0]
  const used = acct ? (await q('select count(*)::int c from journal_lines where account_id = $1', [acct.id]))[0].c : -1
  if (acct && used === 0) {
    const jar = await jarOf('admin_b')
    await q('delete from accounts where id = $1', [acct.id])
    const made = async () => (await q("select code, name, type, normal_side, system_key, active, parent_id from accounts where business_id = 2 and system_key = 'prepaid_expenses'"))[0]
    const n = await get(N, jar, ROUTES.adj, { xhr: true }), ours = await made()
    await q("delete from accounts where business_id = 2 and system_key = 'prepaid_expenses'")
    const l = await get(L, jar, ROUTES.adj, { xhr: true }), theirs = await made()
    check('W-ensure-accounts', 'حساب نظام ناقص: كلاهما يُنشئه بالصفّ نفسِه عند القراءة', l.status === 200 && n.status === 200 && !!ours && JSON.stringify(ours) === JSON.stringify(theirs), { l: l.status, n: n.status, theirs, ours })
    const back = (await q("select count(*)::int c from accounts where business_id = 2 and system_key = 'prepaid_expenses'"))[0].c
    if (back === 0) await q('insert into accounts select * from (select $1::accounts a) x', [acct]).catch(() => {})
    check('W-ensure-accounts', 'الحساب أُعيد (Laravel أنشأه) ويقارن الآن', back === 1, { back })
    await both('W-ensure-accounts', 'بعد الإصلاح: التطابق عاد', jar, ROUTES.adj)
  } else check('W-ensure-accounts', 'حساب prepaid_expenses للمتجر 2 غير موجود أو مستعمل — الاختبار لم يُجرَ', false, { acct: !!acct, used })
}
finish(resolve(POC, 'results/' + (process.env.T5A_OUT ?? 't5a-results.json')), t0)
}
try { await main() } catch (e) {
  if (e?.killedBy) { console.log('KILLED_BY', e.killedBy); await db.end(); process.exit(3) }
  throw e
}
await db.end(); process.exit(0)
