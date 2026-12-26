// C2 — طفرات خدمات التقارير: مشغّلاتٌ آليّة على كلّ موضع (عزل المتجر، المرشِّحات، الحدود، الحذف الناعم، الترتيب، الشروط) ثمّ تشغيل المقارنة الدالّيّة على النسخة المطفَّرة.
//   node c2/mutate.mjs [--jobs 4] [--file ledger.ts] [--list] · يتطلّب تشغيل c2/fn.mjs قبله (متّجهاته ونواتج Laravel تُعاد). التقرير: results/c2/mutants.json
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawn } from 'node:child_process'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app/reports'), RES = process.env.C2_DIR ?? resolve(POC, 'results/c2'), A = process.argv.slice(2), opt = (f, d) => (A.includes(f) ? A[A.indexOf(f) + 1] : d)
const JOBS = Number(opt('--jobs', 4)), only = opt('--file', null)
/** كلُّ مشغّل: نمطٌ ← بديل. يُطبَّق على موضعٍ واحدٍ في كلّ طفرة */
const OPS = [
  ['tenant', /\b((?:\w+\.)?business_id) = \$\{c\.bid\}/g, '$1 is not null'],
  ['filter', /\$\{eq\((?:[^()]|\([^()]*(?:\([^()]*\))?[^()]*\))*\)\}/g, ''],
  ['bound', /\$\{(?:p|period|orderPeriod\(c, query\)|periodOf\(c, f(?:, 'all')?\))\.bound\([^()]*\)\}/g, ''],
  ['bound-date', /\.bound\(('[^']+'), true\)/g, '.bound($1)'],
  ['sold', /\$\{SOLD\}/g, ' and true'],
  ['when', /when\(\s*((?:[^(),]|\([^()]*\))+?),\s*\(\) =>/g, 'when(!($1), () =>'],
  ['softdel', /\sand (?:\w+\.)?deleted_at is null/g, ''],
  ['null', / is null\b/g, ' is not null'],
  ['notnull', / is not null\b/g, ' is null'],
  ['noteq', / != \$\{/g, ' = ${'],
  ['cmp-ge', / >= (?=\$\{|\d)/g, ' > '],
  ['cmp-lt', / < (?=\$\{|\d)/g, ' <= '],
  ['cmp-le', / <= (?=\$\{)/g, ' < '],
  ['order', / desc\b/g, ' asc'],
  ['order-asc', /(order by [\w., ]*?) asc\b/g, '$1 desc'],
  ['sort', /\bsortDesc\(/g, '((x: any, _k: any) => x)('],
  ['posted', /posted = true/g, 'posted is not null'],
  ['take', /\btake\(c, /g, '((_c: any, x: any) => x)(c, '],
  ['minus', /credit - journal_lines\.debit/g, 'credit + journal_lines.debit'],
  ['minus2', /debit - journal_lines\.credit/g, 'debit + journal_lines.credit'],
  ['r3', /\br3\(/g, '('],
  ['pct', /\* 100\b/g, '* 101'],
  ['tern-null', /: null\b(?!;)/g, ': 0'],
  ['day', /[+-] DAY\b/g, '+ 0'],
  ['nonneg', /Math\.max\(/g, 'Math.min('],
  ['gt0', / > 0\b/g, ' >= 0'],
  ['truthy', /\btruthy\(/g, '!truthy('],
  ['search', /\$\{searchIn\((?:[^()]|\([^()]*\))*\)\}/g, ''],
  ['exists', /\bnot exists\b/g, 'exists'],
]
const HAND = [
  ['links-cap', 'payment_links.ts', 'Math.min(asked, left)', 'asked', 'dashboard'], ['links-issued', 'payment_links.ts', 'invoice?.status === STR.INVOICE_ISSUED ?', 'invoice ?', 'dashboard'], ['links-void', 'payment_links.ts', "meta.provider_refund === 'voided'", 'false', 'dashboard'], ['links-unknown', 'payment_links.ts', 'given(meta.provider_refund) ? null : 0', '0', 'dashboard'], ['links-ready', 'payment_links.ts', 'g.active &&', '', 'list-orders'], ['links-merge', 'sale_lists.ts', 'merges && (await paymentLinksReady(c))', 'await paymentLinksReady(c)', 'list-orders'], ['links-review', 'sale_lists.ts', "t(l, r.review ? 'مدفوع — يحتاج مراجعة' : r.status),\n    r.date", "t(l, r.status),\n    r.date", 'list-orders'],
  ['page-money', 'dashboard_page.ts', "m.unit === 'money' && !seesMoney(c)", 'false', 'dashboard-page'], ['page-link', 'dashboard_page.ts', 'P.allows(c.user, m.section)', 'true', 'dashboard-page'], ['page-phones', 'dashboard_page.ts', "P.allows(c.user, 'customers')", 'true', 'dashboard-page'], ['page-touch', 'dashboard_page.ts', '!P.allows(employee, s) ||', '', 'dashboard-page'], ['page-touch2', 'dashboard_page.ts', '!P.may(employee, a) || P.may(actor, a)', 'true', 'dashboard-page'], ['page-total', 'dashboard_page.ts', '...(money ? { total: fl(o.total) } : {}),', 'total: fl(o.total),', 'dashboard-page'],
  ['phone-walkin', 'phone_review.ts', '=== PHONE.WALK_IN) return false', '=== PHONE.WALK_IN) return true', 'list-customers dashboard-page'],
  ['dash-money', 'dashboard.ts', '(u as any).dashboard_money !== false', 'true', 'dashboard'], ['dash-owner', 'dashboard.ts', "u.role === 'super_admin' || P.isOwner(u) ||", '', 'dashboard'], ['dash-year', 'dashboard.ts', "p.range() === 'year' ?", 'false ?', 'dashboard'], ['dash-up', 'dashboard.ts', 'spending.up = !spending.up', 'spending.up = spending.up', 'dashboard'], ['dash-display', 'dashboard.ts', 'await displayMoney(c, display)', 'await displayMoney(c, null)', 'dashboard'], ['dash-free', 'dashboard.ts', 'branches.n > 1', 'true', 'dashboard'],
  ['payroll-hidden', 'sale_lists.ts', '${seesPayroll(c) ? NONE : NOT_PAYROLL}', '', 'list-expenses'], ['payroll-totals', 'sale_lists.ts', 'const wages = seesPayroll(c) ?', 'const wages = true ?', 'list-expenses'], ['seller-owner', 'sale_lists.ts', "P.isOwner(c.user!) ? t(", 'true ? t(', 'list-orders'], ['seller-unverified', 'sale_lists.ts', 'o.attribution !== SALE.UNVERIFIED', 'true', 'list-orders'], ['bills-filtered', 'sale_lists.ts', 'withBills && unfiltered', 'withBills', 'list-expenses'],
  ['activity-scope', 'period.ts', "c.user.role === 'super_admin' ||", 'true ||', 'activity services'], ['boutique-dues', 'report_data.ts', 'P.may(c.user, STR.BOUTIQUE_DUES)', 'true', 'activity'], ['boutique-dues-sales', 'sales.ts', 'P.may(c.user, STR.BOUTIQUE_DUES)', 'true', 'sales'],
  ['allowed-branches', 'costs.ts', 'allowed !== null && !allowed.includes(id)', 'false', 'costs'], ['allowed-scope', 'costs.ts', 'branch === null ? allowed : null', 'null', 'costs'], ['locale-ln', 'context.ts', "l === 'en' && filled(en)", 'false', 'products'], ['cat-ar', 'context.ts', "if (l !== 'en') return n", '', 'small'],
  ['vat-label', 'report_data.ts', 'D(c.now)', '1', 'vat'], ['week-start', 'php.ts', 'dow(x) * DAY', '((dow(x) + 6) % 7) * DAY', 'services'], ['refuse-order', 'period.ts', 'if (s > last) refuse(e, \'شهر البداية بعد شهر النهاية.\')', '', 'services'], ['refuse-dates', 'period.ts', 'if (s !== null && last !== null && s > last)', 'if (false)', 'services'],
  ['max-months', 'period.ts', 'monthsBetween(s, last) >= MAX_MONTHS', 'false', 'services'], ['dates-legacy', 'reports.ts', "fallback, ['dates']", 'fallback, []', 'services'], ['dates-all', 'reports.ts', 'p.preset && p.start === null ? fallback : p', 'p', 'costs waste services'], ['suppliers-all', 'report_data.ts', "periodOf(c, f, 'all')", 'periodOf(c, f)', null],
  ['top50', 'report_data.ts', 'const limit = 50', 'const limit = 49', 'customers'], ['channel-unknown', 'ledger.ts', "raw(' and channel is null')", "raw(' and true')", 'addons sales'], ['costed', 'ledger.ts', 'cost > 0 OR boutique_id IS NOT NULL', 'cost > 0', 'profit branches sales'], ['hour-join', 'ledger.ts', 'and journal_entries.sourceable_type = ${CLASS.Order}`', '`', 'profit sales'],
  // المتجر 5 (c2/seed_saud.php): سنداتُه، والسياسةُ المتاحة، وفاتورةُ النقاط
  ['saud-off', 'sale_lists.ts', '(BILLS.SAUD as readonly number[]).includes(c.bid)', 'false', 'list-expenses'], ['saud-approved', 'sale_lists.ts', 'approval_status = ${STR.APPROVED}', 'approval_status is not null', 'list-expenses'], ['saud-due', 'sale_lists.ts', 'then total - paid else 0', 'then total else 0', 'list-expenses'], ['saud-sum', 'sale_lists.ts', 'withBills ? bills?.profit : bills?.all', 'bills?.profit', 'list-expenses'],
  ['points-invoice', 'report_data.ts', '(loyalty_points > 0', '(loyalty_points < 0', 'customers'], ['points-total', 'report_data.ts', 'and total <= 0))', 'and total < 0))', 'customers'], ['comm-half', 'sales.ts', '+ 5000) / 10000)', '+ 4999) / 10000)', 'sales'], ['comm-floor', 'sales.ts', '+ 5000) / 10000)', ') / 10000)', 'sales'], ['policy-ignored', 'sales.ts', "kill !== '0' &&", 'false &&', 'sales'],
  ['line-rounding', 'sales.ts', "kill !== '0' &&", "kill === '0' &&", 'sales'], ['future-null', 'sales.ts', 'future ? null : r3', 'false ? null : r3', 'sales'], ['uncapped', 'context.ts', "c.cap ?? '9223372036854775807'", "'500'", 'orders finance'],
]
const SPEC = { 'payment_links.ts': 'dashboard list-orders', 'dashboard.ts': 'dashboard', 'dashboard_page.ts': 'dashboard-page', 'phone_review.ts': 'small list-customers dashboard-page', 'lists.ts': 'list-inventory list-suppliers list-transactions list-expenses', 'catalog_lists.ts': 'list-products list-customers', 'sale_lists.ts': 'list-orders list-expenses', 'addons.ts': 'addons orders sales', 'branches.ts': 'branches branchesWeekly transfers', 'costs.ts': 'costs services', 'waste.ts': 'waste services costs', 'seasons.ts': 'seasons small', 'ledger.ts': 'small profit branches sales', 'sales.ts': 'sales', 'period.ts': 'services activity', 'money.ts': 'small', 'lexicon.ts': 'small', 'common.ts': 'transfers finance expenses orders products waste' }
const FN = { vat: 'vat', payments: 'payments', customerSpend: 'customers', staff: 'staff', customers: 'customers', waste: 'waste', finance: 'finance', expenses: 'expenses', profit: 'profit', bank: 'bank', orders: 'orders', addons: 'addons', productRows: 'products inventory', products: 'products', inventory: 'inventory', purchases: 'purchases', suppliers: 'suppliers', activity: 'activity', activityText: 'activity', stocktake: 'stocktake', seasons: 'seasons', marketing: 'marketing', vatEnabled: 'vat', vatSettings: 'vat' }
/** طفراتٌ مكافئة: لا يمكن أن يراها أيُّ متّجه — والسببُ مكتوب */
const EQUIVALENT = JSON.parse(readFileSync(resolve(import.meta.dirname, 'mutants-equivalent.json'), 'utf8'))
const specOf = (file, src, at) => {
  if (file !== 'report_data.ts') return SPEC[file]
  const heads = [...src.matchAll(/^(?:export )?(?:async )?(?:const|function) (\w+)/gm)].filter((m) => m.index <= at); const name = heads.at(-1)?.[1]
  return FN[name] ?? ({ countOf: 'orders finance', sumOf: 'orders finance', eq: 'orders finance', NOT_CANCELLED: 'finance payments', invoiceLines: 'vat', vatMonthName: 'vat', catOf: 'products', channelLabel: 'addons', SEASON_LABEL: 'seasons' }[name] ?? 'orders finance')
}
const list = [], stale = []
for (const file of Object.keys({ ...SPEC, 'report_data.ts': 1 })) {
  if (only && file !== only) continue
  const src = readFileSync(resolve(APP, file), 'utf8')
  for (const [op, re, to] of OPS) for (const m of src.matchAll(re)) {
    const line = src.slice(0, m.index).split('\n').length; if (/^\s*(import|\/\/|\*|\/\*|export type|type )/.test(src.split('\n')[line - 1])) continue
    const rep = to.replace(/\$1/g, m[1] ?? ''); const col = m.index - src.lastIndexOf('\n', m.index)
    list.push({ id: `${file}:${line}:${col}:${op}`, file, out: src.slice(0, m.index) + rep + src.slice(m.index + m[0].length), was: m[0].slice(0, 60), ctx: src.slice(Math.max(0, m.index - 60), m.index + 90).replace(/\s+/g, ' '), spec: specOf(file, src, m.index) })
  }
}
for (const [id, file, from, to, spec] of HAND) { if (only && file !== only) continue; const src = readFileSync(resolve(APP, file), 'utf8'); if (!src.includes(from)) { stale.push(id); continue } if (spec) list.push({ id: `hand:${id}`, file, out: src.replace(from, to), was: from.slice(0, 60), spec }) }
// --undecided <mutants.json>: ما لم يُقتل هناك (الناجيةُ والمكافئة) — يُعاد على القاعدة العدائيّة (c2/hostile.php) بمتّجهات C2_DIR
const undecided = opt('--undecided', null) ? new Set(JSON.parse(readFileSync(opt('--undecided'), 'utf8')).res.filter((r) => !r.killed).map((r) => r.id)) : null
const ofOp = opt('--op', null) // --op tenant,posted
if (undecided) list.splice(0, list.length, ...list.filter((m) => undecided.has(m.id) && (!ofOp || ofOp.split(',').some((o) => m.id.endsWith(':' + o)))))
const pick = opt('--id', null); if (pick) list.splice(0, list.length, ...list.filter((m) => new RegExp(pick).test(m.id))) // --id <نمط>
const again = A.includes('--again') ? new Set(JSON.parse(readFileSync(resolve(RES, 'mutants.json'), 'utf8')).res.filter((r) => !r.killed && !r.equivalent).map((r) => r.ctx ?? r.id)) : null // --again: ما نجا في آخر تشغيلٍ وحده
if (again) list.splice(0, list.length, ...list.filter((m) => again.has(m.ctx ?? m.id)))
if (stale.length) { console.log('STALE hand mutants', stale.join(' ')); process.exit(2) }
if (A.includes('--list')) { console.log(list.length); process.exit(0) }
const trees = Array.from({ length: JOBS }, (_, k) => {
  const d = resolve(POC, `results/c2-mut/${k}`); rmSync(d, { recursive: true, force: true }); mkdirSync(resolve(d, 'server'), { recursive: true })
  cpSync(resolve(POC, 'server/app'), resolve(d, 'server/app'), { recursive: true }); cpSync(resolve(POC, 'server/lang'), resolve(d, 'server/lang'), { recursive: true }); if (existsSync(resolve(POC, 'server/start/links_c2.ts'))) cpSync(resolve(POC, 'server/start/links_c2.ts'), resolve(d, 'server/start/links_c2.ts')); cpSync(resolve(POC, 'server/package.json'), resolve(d, 'server/package.json')); symlinkSync(resolve(POC, 'server/node_modules'), resolve(d, 'server/node_modules'))
  cpSync(resolve(POC, 'c2'), resolve(d, 'c2'), { recursive: true }); cpSync(resolve(POC, 'auto/fn-lib.mjs'), resolve(d, 'auto/fn-lib.mjs')); return d
})
const res = []; let next = 0; const t0 = Date.now()
const run = (d, m) => new Promise((ok) => { let o = ''; const p = spawn('node', [resolve(d, 'c2/fn.mjs'), ...m.spec.split(' '), '--reuse', '--bail', '--jobs', '1'], { env: { ...process.env, C2_DIR: RES } }); p.stdout.on('data', (x) => (o += x)); p.stderr.on('data', (x) => (o += x)); let late = false; const k = setTimeout(() => { late = true; p.kill('SIGKILL') }, 900000); p.on('close', (c) => { clearTimeout(k); ok([late ? 'timeout' : c, o]) }) })
await Promise.all(trees.map(async (d) => { while (next < list.length) { const m = list[next++]; const f = resolve(d, 'server/app/reports', m.file); writeFileSync(f, m.out); const [c, o] = await run(d, m); cpSync(resolve(APP, m.file), f); const eq = EQUIVALENT.find((e) => (e.id && m.id === e.id) || (e.op && m.id.endsWith(':' + e.op) && (!e.file || e.file.split(' ').includes(m.file)) && new RegExp(e.ctx).test(m.ctx ?? ''))); res.push({ id: m.id, was: m.was, ctx: m.ctx, spec: m.spec, killed: c !== 0 && c !== 'timeout', timeout: c === 'timeout', why: c !== 0 && !/KILLED/.test(o) ? o.replace(/\s+/g, ' ').slice(-300) : null, how: c !== 0 ? (/KILLED/.test(o) ? 'diff' : 'crash') : null, equivalent: c === 0 ? (eq?.reason ?? null) : null }); if (c === 'timeout' || (c === 0 && !eq)) console.log(c ? '… تجاوز الوقت' : '… نجت', m.id, '|', m.ctx ?? m.was); if (res.length % 50 === 0) console.log(`… ${res.length}/${list.length}`, Math.round((Date.now() - t0) / 1000) + 's') } }))
for (const d of trees) rmSync(d, { recursive: true, force: true })
const by = {}; for (const r of res) { const op = r.id.startsWith('hand:') ? 'hand' : r.id.split(':').pop(); const b = (by[op] ??= { total: 0, killed: 0, crash: 0, equivalent: 0, survived: 0 }); b.total++; if (r.killed) { b.killed++; if (r.how === 'crash') b.crash++ } else if (r.equivalent) b.equivalent++; else b.survived++ }
res.sort((a, b) => (a.id < b.id ? -1 : 1)); if (!only && !again && !pick) writeFileSync(resolve(RES, undecided ? opt('--save', 'mutants-hostile.json') : 'mutants.json'), JSON.stringify({ by, res }, null, 1))
console.table(by); const left = res.filter((r) => !r.killed && !r.equivalent)
for (const r of left) console.log('SURVIVED', r.id, '|', r.ctx ?? r.was, '|', r.spec)
console.log(`\nC2-MUTANTS total=${res.length} killed=${res.filter((r) => r.killed).length} (بانهيار الاستعلام ${res.filter((r) => r.how === 'crash').length}) timeout=${res.filter((r) => r.timeout).length} equivalent=${res.filter((r) => r.equivalent).length} survived=${left.length} seconds=${Math.round((Date.now() - t0) / 1000)}`)
process.exit(left.length ? 1 : 0)
