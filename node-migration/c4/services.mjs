// C4 — الخدمات دالّةً بدالّة أمام Laravel: الصلاحيات (مستخدمون عشوائيّون)، وقدرات الباقة وحدودها (متاجر عشوائيّة تُكتب في القاعدة المعزولة ثمّ تُمحى).
//   node c4/services.mjs [--replay]
import { readFileSync } from 'node:fs'
import { M, POC, REPLAY, php, report, same } from './lib.mjs'
import { mulberry32 } from '../auto/fn-lib.mjs'
const P = await M('permissions.ts'), B = await M('business.ts'), A = await M('account.ts'), { C } = await M('constants.ts')
const rng = mulberry32(4), pick = (a) => a[Math.floor(rng() * a.length)], chance = (p) => rng() < p
const ROLES = [...Object.keys(C.ROLES.LABELS), 'ghost', '']
const KEYS = [...P.SECTIONS, ...P.ACTION_KEYS, ...C.PERMISSIONS.INBOX_ACTIONS, 'removed.action', 'removed']
const KNOWN = [null, '', '2026-11', '2026-12', '2026-12-31', '2027-01', '2027-02', C.PERMISSIONS.ACTIONS_VERSION]
const list = () => { const n = pick([0, 1, 2, 5, 12, 40]); const o = Array.from({ length: n }, () => pick(chance(0.6) ? P.SECTIONS : KEYS)); return chance(0.1) ? [...o, ...o.slice(0, 2)] : o }
let id = 0
const user = () => { const u = anyUser(); if (u.business_id === null) u.flags = { inboxAvailable: false, boutiquesHold: false, closed: [] }; return u } // بلا متجر: لا راية
const anyUser = () => ({ id: chance(0.05) ? 1 : ++id, business_id: chance(0.05) ? null : 1, role: pick(ROLES), permissions: chance(0.5) ? null : chance(0.08) ? pick([{ a: 'pos', b: 'orders' }, 'pos', 7, true, '["pos","settings"]', '"[\\"orders\\"]"', '[]', 'null', '{"a":"pos"}', '["pos"']) : list(), permissions_known: pick(KNOWN), whatsapp_inbox: pick([null, 'view', 'reply', 'none', '']), dashboard_money: pick([null, true, false]), flags: { inboxAvailable: chance(0.6), boutiquesHold: chance(0.4), closed: [] }, closed: [] })
const TEXTS = ['سدّد ورقة البوتيك بمبلغ 12.500 ر.ع', 'شرط مرتجع البوتيك «أ»: على البوتيك\nسطر', 'حركة عاديّة', 'بمبلغ 5 بمبلغ 6', null, '']
let failed = 0
const check = (name, kind, cases, ts) => {
  if (REPLAY && kind !== 'shop') cases = readFileSync(`${POC}/c4/results/${kind}.in.jsonl`, 'utf8').trimEnd().split('\n').slice(0, 1500).map((l) => JSON.parse(l))
  const want = php(kind, cases), bad = []
  let n = 0
  cases.forEach((c, i) => { let got; try { got = ts(c) } catch (e) { got = { threw: String(e) } } const w = want[i]
    if (w && typeof w === 'object' && !Array.isArray(w)) for (const k of Object.keys(w)) { n++; if (!same(w[k], got?.[k])) bad.push({ k, php: w[k], ts: got?.[k] ?? got?.threw, case: c }) }
    else { n++; if (!same(w, got)) bad.push({ php: w, ts: got, case: c }) } })
  failed += report(name, n, bad)
}
const N = Number(process.env.C4_N ?? 4000)
check('Permissions + User::allows/may + BoutiqueAccess', 'user', Array.from({ length: N }, () => ({ u: user(), locale: pick(['ar', 'en']), subject: pick(['boutique', 'boutique_settlement', 'order', null]), text: pick(TEXTS) })), ({ u, locale, subject, text }) => ({
  allows: [...P.SECTIONS, 'nope'].filter((s) => P.allows(u, s)), may: [...P.ACTION_KEYS, ...C.PERMISSIONS.INBOX_ACTIONS, 'x.y'].filter((a) => P.may(u, a)),
  inherited: P.inheritedActions(u), shown: P.shownList(u), roleGrants: P.shownRoleGrants(u), grantable: P.grantable(u), grantsInbox: P.grantsInbox(u), owner: P.isOwner(u), money: P.seesDashboardMoney(u),
  bySections: P.entersBySections(u), canView: P.inboxCanView(u), panel: P.entersPanel(u), entry: P.panelEntry(u), home: P.homeFor(u), label: P.roleLabel(locale, u.role), admin: P.isAdmin(u),
  productsOnly: P.productsOnly(u), dues: P.readsBoutiqueDues(u), text: P.activityText(subject, text, u), legacy: P.withLegacyActions(P.manualList(u) ?? []),
}))
check('beyond / mayAssignRole / permissionsPlan / الملخّص والبصمة', 'pair', Array.from({ length: N }, () => { const employee = user(); const same = Array.isArray(employee.permissions) && chance(0.3); return { actor: chance(0.02) ? null : user(), employee, role: chance(0.4) ? employee.role : pick(ROLES), present: chance(0.6), submitted: same ? [...employee.permissions].reverse() : chance(0.3) ? null : list(), locale: pick(['ar', 'en']) } }), (c) => {
  const plan = P.permissionsPlan(c.employee, c.role, c.present, c.submitted)
  return { beyond: P.beyond(c.actor, c.employee), touch: P.mayTouch(c.actor, c.employee), assign: P.mayAssignRole(c.actor, c.role), plan, change: P.permissionsChange(c.employee, c.submitted), summary: P.permissionsChangeSummary(c.locale, plan.before, plan.after) }
})
const routes = JSON.parse(readFileSync(`${POC}/manifest/routes.json`, 'utf8')).routes.map((r) => r.name)
check('اسم المسار ⇒ القسم والفعل والغلاف', 'route', [...new Set([...routes, null, '', '0', 'admin', 'pos.', 'pos.payments', 'admin.export', 'admin.export.reports', 'admin.export.x', 'x.y.z'])].map((r) => ({ r })), ({ r }) => ({ section: P.sectionFromRoute(r), action: P.routeAction(r), shell: P.isShell(r) }))
check('savedBefore', 'known', KNOWN.flatMap((known) => ['2026-12', '2027-01', '2026-11-30', ''].map((since) => ({ known, since }))), (c) => P.savedBefore(c.known, c.since))
check('التسميات والتلميحات', 'labels', ['ar', 'en'].flatMap((locale) => [true, false].flatMap((holds) => [null, '0', '1'].map((kill) => ({ locale, holds, kill })))), (c) => { const open = C.INVOICE_STOCK.AVAILABLE && c.kill !== '0'; return { sections: P.sectionLabels(c.locale), actions: P.actionLabels(c.locale), for: P.actionLabelsFor(c.locale, c.holds, open), hints: P.actionHints(c.locale), open } })
// كلمةُ المرور بالاتّجاهين: ما يجزّئه Node يقبله PHP ولا يعيد تجزئته، وما يجزّئه PHP يقبله Node؛ والخاطئةُ تُردّ عند الاثنين
if (!REPLAY) {
  const { hashPassword, checkPassword } = await M('password.ts'), plains = ['secret123', 'كلمة سرّ ١٢٣', 'a'.repeat(72), 'ب'.repeat(72), ' spaces 1 ', 'é"\\$2y$', A.temporaryPassword()], bad = []
  const cases = await Promise.all(plains.map(async (plain) => ({ plain, hash: await hashPassword(plain), short: await hashPassword('other1') })))
  const theirs = php('password', cases)
  for (const [i, t] of theirs.entries()) if (!t.theirs || t.wrong || t.rehash || !(await checkPassword(plains[i], t.made)) || (await checkPassword('other1', t.made))) bad.push({ plain: plains[i], ...t })
  if (await checkPassword('x', 'not-a-hash')) bad.push('نصٌّ ليس تجزئة')
  failed += report('كلمة المرور ⇄ password_hash/password_verify', plains.length * 5, bad)
}
const { parseStr } = await M('php.ts'), PIECES = ['a', 'b', '.', ' ', '+', '%20', '_', '[', ']', '[]', '[x]', '[x.y]', '1', '10', '9', '-1', '%5B', '%5D', '%2E', 'م', '%D9%85', '~', "'", '*', '%', '%zz', '%00', '1e1', '1.5', '%B9', '%D9']
const word = (n) => Array.from({ length: Math.floor(rng() * n) }, () => pick(PIECES)).join('')
const QUERIES = ['a.b=1', 'b=2&a.b=1&a_b=3', 'a b=1', 'a.b[c.d]=1', '10=a&9=b&x=c', '=1', '&&', 'a', 'a=&b', 'a[=1', 'a.b[=1', ' .a=1', ...Array.from({ length: 12000 }, () => Array.from({ length: 1 + Math.floor(rng() * 4) }, () => word(4) + (chance(0.85) ? '=' + word(3) : '')).join('&'))]
check('Request::normalizeQueryString', 'query', QUERIES.map((raw) => ({ raw })), (c) => ({ url: parseStr(c.raw) }))
const { diffForHumans } = await M('human.ts'), stampOf = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ')
check('diffForHumans', 'ago', Array.from({ length: 1500 }, (_, i) => { const now = Date.UTC(2024 + (i % 4), i % 12, 1 + (i % 31), i % 24, i % 60, i % 59), shift = new Date(now), at = i % 10 === 0 ? shift.setUTCMonth(shift.getUTCMonth() - (i % 27)) : now - (chance(0.05) ? -1 : 1) * Math.floor(1000 * 10 ** (rng() * 9)); return { now: stampOf(now), at: stampOf(at), locale: pick(['ar', 'en']) } }), (c) => diffForHumans(c.at, c.now, c.locale))
const { assess, receiptPrinter } = await M('till_health.ts')
check('TillHealth::assess', 'till', Array.from({ length: 2000 }, () => {
  const when = () => pick([null, '2026-01-01 00:00:00', '2026-02-01 00:00:00', '2026-03-01 00:00:00'])
  const devices = Array.from({ length: pick([1, 2, 3, 4]) }, (_, i) => ({ id: i + 1, business_id: 1, branch_id: pick([1, 1, 2]), status: pick([C.DEVICE_ACTIVE, C.DEVICE_ACTIVE, C.DEVICE_REVOKED]), activated_at: when(), last_seen_at: when() })).reverse()
  const peripherals = Array.from({ length: pick([0, 1, 2, 4, 6]) }, (_, i) => ({ id: i + 1, pos_device_id: pick(devices).id, name: pick(['EPSON', ' epson ', 'ب']), type: pick([C.PERIPHERALS.PRINTER, C.PERIPHERALS.PRINTER, C.PERIPHERALS.PRINTER, C.PERIPHERALS.TYPES[1]]), connection: pick(['usb', 'network', 'network']), address: pick([null, '', '192.168.1.5', ' 192.168.1.5', '192.168.1.6', '8.8.8.8', 'printer']), port: pick([null, 0, 9100, 9101]), active: chance(0.75), auto_print: chance(0.4), is_receipt_printer: chance(0.3) }))
  return { devices, peripherals }
}), (c) => ({ issues: Object.fromEntries(assess(c.devices, c.peripherals)), receipt: receiptPrinter(c.peripherals)?.id ?? null }))
check('بلا مستخدم', 'nobody', [{}], () => ({ owner: P.isOwner(null), money: P.seesDashboardMoney(null), bySections: P.entersBySections(null), canView: P.inboxCanView(null), panel: P.entersPanel(null), entry: P.panelEntry(null), grantable: P.grantable(null), grantsInbox: P.grantsInbox(null), dues: P.readsBoutiqueDues(null), holds: B.flagsOf(null).boutiquesHold, inbox: B.flagsOf(null).inboxAvailable }))
// قراءةُ الصفّ: ما تردّه القاعدة ⇒ المتجر (وPHP حَكَمُ «أمفتوحةٌ شاشةُ الجرد» في labels)
{
  const row = (o) => ({ query: async () => ({ rows: o ? [{ business: {}, plan: null, agreement: null, addons: [], included: [], boutiques_hold: null, stock_kill: null, ...o }] : [] }) }), seen = []
  for (const [o, holds, open] of [[{ boutiques_hold: true }, true, C.INVOICE_STOCK.AVAILABLE], [{ stock_kill: '0' }, false, false], [{ stock_kill: '1' }, false, C.INVOICE_STOCK.AVAILABLE], [{}, false, C.INVOICE_STOCK.AVAILABLE]]) { const s = await B.loadShop(1, row(o)); if (Boolean(s.boutiquesHold) !== holds || s.stockScreenOpen !== open) seen.push({ o, s }) }
  if ((await B.loadShop(1, row(null))) !== null || (await B.loadShop(null, row({}))) !== null) seen.push('متجرٌ غائب')
  failed += report('loadShop', 6, seen)
}
check('MerchantAccount', 'account', ['Ali', ' ALI.x ', 'a@b@c', 'x@ABAADAPP.OM', 'x@abaadapp.om', '', 'سالم', 'İx@abaadapp.om', 'x@abaadapp.om '].map((v) => ({ v })), ({ v }) => ({ email: A.accountEmail(v), username: A.accountUsername(v), on: A.onAccountDomain(v) }))

// ── المتاجر: تُكتب صفوفًا حقيقيّة، ويقرؤها النظامان، ثمّ تُستعاد القاعدة ──
const SHOPS = Number(process.env.C4_SHOPS ?? 600)
if (REPLAY) {
  const saved = JSON.parse(readFileSync(`${POC}/c4/results/shops.json`, 'utf8'))
  await shops(saved.cases, async (c) => saved.shops[c.id ?? 'null'], (key, id) => saved.used[id][key])
} else {
  const { q, db } = await import('../auto/lib.mjs'), S = await import('../auto/state.mjs'), { writeFileSync } = await import('node:fs')
  await S.createBaseline()
  try {
    const caps = [...B.CAPABILITY_KEYS, 'pos'], subset = (a, p) => a.filter(() => chance(p))
    const addon = {}; for (const k of Object.keys(C.CATALOG.CAPABILITIES)) addon[k] = (await q(`insert into subscription_addons (code, name, capability) values ($1, $1, $2) on conflict do nothing returning id`, [`c4_${k}`, k]).catch(async () => []))[0]?.id ?? (await q('select id from subscription_addons where capability = $1', [k]))[0].id
    const basic = (await q("insert into plans (name, code, max_branches) values ('أساسيّة', 'basic', 1) on conflict (code) do update set name = excluded.name returning id"))[0].id
    const sector = (await q('select id from sectors order by id limit 1'))[0].id, ids = []
    for (let i = 0; i < SHOPS; i++) {
      const cap = () => pick([null, 0, 1, 2, 3, 100])
      const plan = chance(0.08) ? null : chance(0.1) ? basic : (await q('insert into plans (name, name_en, max_branches, max_employees, max_products, capabilities, sector_id) values ($1,$2,$3,$4,$5,$6,$7) returning id', [`باقة ${i}`, 'Plan', cap(), cap(), cap(), chance(0.3) ? null : JSON.stringify(subset(caps, 0.5)), sector]))[0].id
      if (plan && plan !== basic && chance(0.5)) for (const k of subset(Object.keys(addon), 0.4)) await q('insert into subscription_addon_plans (subscription_addon_id, plan_id, mode) values ($1,$2,$3)', [addon[k], plan, pick(['included', 'eligible'])])
      const biz = (await q("insert into businesses (name, plan_id, pricing_policy, whatsapp_enabled, whatsapp_own_allowed, boutiques_enabled, sector_id) values ($1,$2,$3,$4,$5,$6,$7) returning id", [`متجر ${i}`, plan, pick(['legacy', 'addons_v1']), chance(0.8), chance(0.7), chance(0.3), sector]))[0].id
      ids.push(biz)
      for (const k of subset(Object.keys(addon), 0.25)) await q(`insert into business_addons (business_id, subscription_addon_id, quantity, source, starts_at, ends_at, cancelled_at) values ($1,$2,$3,'grant',(now() at time zone '${C.APP_TZ}')::date + $4::int, case when $5::int is null then null else (now() at time zone '${C.APP_TZ}')::date + $5::int end, $6)`, [biz, addon[k], pick([1, 2, 5]), pick([-9, -1, 0, 1]), pick([null, null, -1, 0, 30]), chance(0.15) ? '2026-01-01' : null])
      if (chance(0.5)) {
        const src = (ks) => Object.fromEntries(subset(ks, 0.6).map((k) => [k, pick(['plan', 'custom'])])), LK = ['branches', 'employees', 'products']
        await q('insert into subscription_agreements (business_id, reference_plan_id, features, limits, strict_integrations, terms) values ($1,$2,$3,$4,$5,$6)', [biz, chance(0.5) ? plan : null, chance(0.1) ? null : JSON.stringify(Object.fromEntries(subset(caps, 0.6).map((k) => [k, pick([true, false, false, 'yes'])]))), chance(0.1) ? null : JSON.stringify(Object.fromEntries(subset(LK, 0.8).map((k) => [k, pick([{ mode: 'plan' }, { mode: 'unlimited' }, { mode: 'custom', value: pick([0, 1, 2, 3, -1, '4', null]) }, { mode: 'custom' }, {}])]))), chance(0.4), chance(0.2) ? null : JSON.stringify({ sources: src(caps), limit_sources: src(LK) })])
      }
      for (let n = pick([0, 1, 2, 3]); n--;) await q('insert into branches (business_id, name, deleted_at) values ($1,$2,$3)', [biz, `ف${n}`, chance(0.2) ? '2026-01-01' : null])
      for (let n = pick([0, 1, 2, 3]); n--;) await q('insert into users (business_id, name, email, password, status, deleted_at) values ($1,$2,$3,$4,$5,$6)', [biz, `م${n}`, `c4-${i}-${n}@poc.test`, 'x', pick(['نشط', 'نشط', 'معطل']), chance(0.2) ? '2026-01-01' : null])
      for (let n = pick([0, 1, 2, 3]); n--;) await q('insert into products (business_id, name, deleted_at) values ($1,$2,$3)', [biz, `ص${n}`, chance(0.2) ? '2026-01-01' : null])
      if (chance(0.15)) await q('insert into boutiques (business_id, name) values ($1, $2)', [biz, 'بوتيك'])
    }
    const cases = [...ids.map((id) => ({ id, locale: pick(['ar', 'en']), field: pick(['name', 'x']) })), { id: null, locale: 'ar', field: 'name' }, { id: null, locale: 'en', field: 'name' }]
    const saved = { cases, shops: {}, used: {} }
    for (const id of [...ids, null]) { saved.shops[id ?? 'null'] = await B.loadShop(id, db); if (id) saved.used[id] = Object.fromEntries(await Promise.all(['branches', 'employees', 'products'].map(async (k) => [k, await B.limitUsed(db, id, k)]))) }
    // t5/plan.ts ‏(L-T5B) تفوّض إلى business.ts: تُسأل على المتاجر نفسها. يُقاس على business.ts، وهي مقيسةٌ أدناه على Laravel
    const Port = await M('../t5/plan.ts'); let ported = 0, off = 0
    for (const id of [...ids, null]) {
      const b = id && { id }, shop = saved.shops[id ?? 'null'], LK = ['branches', 'employees', 'products']
      const got = [await Port.featureMap(b), await Port.allows(b, 'website'), ...await Promise.all(LK.map(async (k) => [await Port.cap(b, k), await Port.reached(b, k), id ? await Port.used(id, k) : null]))]
      const want = [B.featureMap(shop), B.featureMap(shop).website, ...LK.map((k) => { const cap = B.limitCap(shop, k), n = id ? saved.used[id][k] : null; return [cap, cap !== null && n >= cap, n] })]
      ported++; if (JSON.stringify(got) !== JSON.stringify(want)) { off++; console.log('  ✗ t5/plan', id, JSON.stringify(got).slice(0, 300), JSON.stringify(want).slice(0, 300)) }
    }
    if (off) failed = true
    console.log(`${off ? 'FAIL' : 'PASS'}  [c4] t5/plan = business — ${ported} متجرًا، ${off} فرق`)
    writeFileSync(`${POC}/c4/results/shops.json`, JSON.stringify(saved))
    await shops(cases, async (c) => saved.shops[c.id ?? 'null'], (key, id) => saved.used[id][key])
  } finally { await S.restoreBaseline(); await S.dropBaseline(); await db.end() }
}
async function shops(cases, shopOf, used) {
  const keys = [...B.CAPABILITY_KEYS, 'pos', 'gift_orders', 'whatsapp_own_number', 'instagram', 'nope'], results = new Map()
  for (const c of cases) {
    const s = await shopOf(c), r = { map: B.featureMap(s), allows: keys.filter((k) => B.featureAllowed(s, k)), refusals: keys.map((k) => B.featureRefusal(c.locale, s, k)), limits: {} }
    if (s) Object.assign(r, { service: B.servicePurchased(s), inbox: B.inboxAvailable(s), holds: B.flagsOf(s).boutiquesHold })
    for (const k of ['branches', 'employees', 'products']) {
      const stub = { query: async (sql) => ({ rows: [{ n: used(/from (branches|users|products)/.exec(sql)[1].replace('users', 'employees'), c.id) }] }) }
      let enforce = null; try { await B.enforceLimit(stub, c.locale, s, k, c.field) } catch (e) { enforce = e.errors ? { errors: e.errors } : { throws: true } }
      r.limits[k] = { cap: B.limitCap(s, k), used: s ? used(k, c.id) : null, reached: await B.limitReached(stub, s, k), enforce }
    }
    results.set(c, r)
  }
  check('PlanFeatures + PlanLimits + Agreement + Entitlements + WhatsAppFeature', 'shop', cases, (c) => results.get(c))
}
process.exit(failed ? 1 : 0)
