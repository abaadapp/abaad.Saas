// ما سجّلته الحزمةُ الجديدة يبقى بعد الرجوع منها، ويُقرأ بالأرقام نفسها: من الحزمة السابقة ومن Laravel. لمتاجر قائمةٍ ولمتجرٍ يُنشأ في التمرين. على النسخة المعزولة وحدها.
//   DRILL_DIR=… PW_FILE=… node money.mjs write            يسجّل بالحزمة القائمة
//   DRILL_DIR=… PW_FILE=… node money.mjs read <ملفّ>       يحفظ شاشاتِ كلّ متجرٍ وأرصدتَه
//   node money.mjs same <ملفّ> <ملفّ>                       يقارن
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const [what, a1, a2] = process.argv.slice(2), B = 'https://app.abaadapp.om', D = process.env.DRILL_DIR
let bad = 0; const ok = (w, p, m = '') => { if (!p) bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${w}${p ? '' : '  ' + m}`) }
if (what === 'same') {
  const [x, y] = [a1, a2].map((f) => JSON.parse(readFileSync(f, 'utf8'))), TICK = /^(csrf|liveStamp|flash|errors|auth|ziggy)$/, ADDED = /^(statement_until|paymob_waiting)$/, // حقلان جديدان في «البنوك»: السابقةُ لا ترسلهما
    diff = (p, l, r, out) => { if (JSON.stringify(l) === JSON.stringify(r)) return out; if (l && r && typeof l === 'object' && typeof r === 'object') { for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) if (!TICK.test(k) && !(ADDED.test(k) && (l[k] === undefined || r[k] === undefined))) diff(`${p}.${k}`, l[k], r[k], out); return out } out.push(`${p}: ${JSON.stringify(l)?.slice(0, 90)} ≠ ${JSON.stringify(r)?.slice(0, 90)}`); return out }
  for (const k of Object.keys(x.shops)) { const d = diff('', x.shops[k].books, y.shops[k].books, []); ok(`متجر ${k}: الأرصدةُ والصفوفُ كما هي (${x.by} ثمّ ${y.by})`, !d.length, d.slice(0, 6).join(' | ')); const e = diff('', x.shops[k].pages, y.shops[k].pages, []); ok(`متجر ${k}: ${Object.keys(x.shops[k].pages).length} شاشةً بالقيم نفسها`, !e.length, `${e.length}: ` + e.slice(0, 8).join(' | ')) }
  process.exit(bad ? 1 : 0)
}
const pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg'), env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(D + '/abaad/.env', 'utf8'))?.[1].replace(/^"|"$/g, '')
if (env('DB_PORT') === '5432') throw new Error('not an isolated copy')
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, one = async (s, p) => (await q(s, p))[0], PW = readFileSync(process.env.PW_FILE, 'utf8').trim()
let served = ''
class Client { j = {}
  async go(p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { cookie: Object.entries(this.j).map(([k, v]) => `${k}=${v}`).join('; '), 'x-xsrf-token': decodeURIComponent(this.j['XSRF-TOKEN'] ?? ''), referer: B + (o.from ?? '/admin'), ...o.headers } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.j[k] = v.join('=') } r.text_ = await r.text(); served = r.headers.get('x-request-id') ? 'node' : 'laravel'; return r }
  post(p, body, method = 'POST') { return this.go(p, { method, headers: { 'content-type': 'application/json', accept: 'application/json', 'x-requested-with': 'XMLHttpRequest' }, body: JSON.stringify(body) }) }
  async page(p) { const r = await this.go(p, { headers: { accept: 'text/html' } }); const m = r.status !== 200 ? null : /<script[^>]*data-page[^>]*>([\s\S]*?)<\/script>/.exec(r.text_) ?? /data-page="([^"]*)"/.exec(r.text_); return { status: r.status, props: m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')).props : null } }
  async login(email) { await this.go('/login'); const r = await this.post('/login', { email, password: PW }); if (r.status >= 400) throw new Error(`login ${email} ${r.status} ${r.text_.slice(0, 200)}`); return this } }
const fine = (r) => r.status < 400, NEW = 'متجر التمرين الماليّ', today = new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 10), T0 = (await one("select max(id) n from businesses where name like $1", [NEW + '%'])).n
const shops = [[1, 'admin_a@poc.test'], [2, 'admin_b@poc.test'], [5, 'admin_e@poc.test']]
const books = async (b) => ({
  accounts: await q('select a.code, sum(l.debit - l.credit)::text v, count(*)::int n from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = $1 group by 1 order by 1', [b]),
  unbalanced: (await one('select count(*)::int n from (select e.id from journal_entries e join journal_lines l on l.journal_entry_id = e.id where e.business_id = $1 group by 1 having round(sum(debit) - sum(credit), 3) <> 0) x', [b])).n,
  doubled: (await one("select count(*)::int n from (select sourceable_type, sourceable_id, source from journal_entries where business_id = $1 and reverses_id is null and sourceable_id is not null and sourceable_type ~ 'Order$|Expense$' group by 1, 2, 3 having count(*) > 1) x", [b])).n,
  rows: await one("select (select count(*)::int from orders where business_id = $1) orders, (select count(*)::int from expenses where business_id = $1) expenses, (select coalesce(sum(amount), 0)::text from expenses where business_id = $1) spent, (select count(*)::int from supplier_invoices where business_id = $1) bills, (select coalesce(sum(paid), 0)::text from supplier_invoices where business_id = $1) paid, (select count(*)::int from expenses where business_id = $1 and overlap_ack is not null) acknowledged, (select count(*)::int from bank_accounts where business_id = $1) banks, (select count(*)::int from products where business_id = $1) products, (select md5(coalesce(string_agg(e::text, '' order by e.id), '')) from expenses e where business_id = $1) expenses_md5, (select md5(coalesce(string_agg(e::text, '' order by e.id), '')) from supplier_invoices e where business_id = $1) bills_md5", [b]) })
if (what === 'write') {
  for (const t of ['subscriptions', 'businesses']) await q(`update ${t} set status = (select status from ${t} where ${t === 'businesses' ? 'id' : 'business_id'} = 1 order by id desc limit 1), ends_at = now() + interval '1 year' where ${t === 'businesses' ? 'id' : 'business_id'} = 5`) // اشتراكُ سعود القائمة في النسخة منتهٍ
  const boss = await new Client().login('super@poc.test'), n = Date.now().toString(36), plan = await one("select id, sector_id from plans order by price desc nulls last limit 1").catch(() => one('select id, sector_id from plans order by id desc limit 1'))
  const r = await boss.post('/super-admin/businesses', { name: `${NEW} ${n}`, type: 'محل ورود', owner_name: 'س', phone: '9' + String(Date.now()).slice(-7), email: `${n}@poc.test`, city: 'مسقط', status: 'نشط', login_username: `drill.${n}`, login_password: PW, sector_id: plan.sector_id ?? 1, subscription_mode: 'grant', grant_until: `${Number(today.slice(0, 4)) + 1}-12-31`, grant_reason: 'تمرين', plan_id: plan.id })
  const born = await one('select id from businesses where name = $1', [`${NEW} ${n}`]); ok(`متجرٌ جديدٌ أُنشئ (${served})`, fine(r) && born, `${r.status} ${r.text_.slice(0, 300)}`)
  if (born) shops.push([born.id, (await one('select email from users where business_id = $1 order by id limit 1', [born.id])).email])
  for (const [b, email] of shops) {
    const t = await new Client().login(email), S = (w, r2, want = true) => ok(`متجر ${b}: ${w}`, fine(r2) === want && r2.status < 500 && r2.status !== 403 && r2.status !== 419 && r2.status !== 404, `${r2.status} ${r2.text_.slice(0, 260)}`), last = async (tb) => (await one(`select max(id)::int id from ${tb} where business_id = $1`, [b])).id, before = await books(b)
    S('موردٌ', await t.post('/admin/suppliers', { name: 'مورد ' + n, phone: '9' + String(Date.now() + b).slice(-7) })); const sup = await last('suppliers')
    S('حسابٌ بنكيٌّ برصيدٍ افتتاحيّ', await t.post('/admin/finance/banks', { label: 'بنك ' + n, bank_name: 'بنك', opening_balance: '100.500', opening_date: today, active: true, confirm_opening: 1 }))
    if (!(await one("select 1 from expense_types where business_id = $1 and account_key = 'direct_purchases'", [b]))) await q("insert into expense_types (business_id, name, account_key, created_at, updated_at) values ($1, 'مشتريات التمرين', 'direct_purchases', now(), now())", [b])
    const type = (await one("select name from expense_types where business_id = $1 and account_key = 'direct_purchases' order by id desc limit 1", [b])).name, legacy = b === 5 || b === 2 // هذان بلا اختيار: سعودُ القائمة، ومن لم يختر
    if (!legacy) S('اختار «سندٌ لكلّ شراء»', await t.post('/admin/purchases/settings/bill-mode', { mode: 'direct', confirm: 1 }))
    const amount = (20 + b / 1000 + (Date.now() % 900) / 1000).toFixed(3)
    S('سندُ مورد', await t.post('/admin/purchases/invoices', { supplier_id: sup, supplier_ref: 'M-' + n, issued_at: today, subtotal: amount, tax: 0, ...(legacy ? {} : { purchase_nature: 'direct_nonstock' }) })); const bill = await last('supplier_invoices'), INV = `/admin/purchases/invoices/${bill}`
    if ((await one('select approval_status s from supplier_invoices where id = $1', [bill])).s !== 'معتمد') S('اعتُمد', await t.post(INV + '/approve', {}))
    // الضغطةُ مرّتين معًا، ومن نافذةٍ ثانية: سدادٌ واحد
    const pay = () => t.post(INV + '/pay', { amount, paid_at: today, from: 'cash', request_key: `drill-${n}-${b}` }), [p1, p2] = await Promise.all([pay(), pay()]); const p = (await one('select paid::text from supplier_invoices where id = $1', [bill])).paid
    ok(`متجر ${b}: سدادٌ ضُغط مرّتين يُسجَّل مرّة`, Number(p) === Number(amount) && (fine(p1) || fine(p2)), `${p} من ${amount} ${p1.status} ${p2.status} ${p1.text_.slice(0, 160)}`)
    const spend = (o = {}) => t.post('/admin/expenses', { type, amount, method: 'نقدي', spent_at: today, ...o }), n0 = (await books(b)).rows.expenses; const s = await spend()
    ok(`متجر ${b}: الثمنُ نفسُه مصروفًا — رُدّ ولم يُكتب`, s.status === 422 && (await books(b)).rows.expenses === n0, `${s.status} ${s.text_.slice(0, 200)}`)
    S('وبإقرارٍ وسبب كُتب', await spend({ acknowledge_overlap: 1, overlap_reason: 'عمليّةٌ أخرى' })); S('مصروفُ مشترياتٍ لا يتجاوز سنداتِ الشهر: نُبّه عنه', await spend({ amount: '1.250' }), false); S('وبإقرارٍ كُتب', await spend({ amount: '1.250', acknowledge_overlap: 1, overlap_reason: 'شراءٌ آخر' }))
    const after = await books(b), sum = (x, code) => Number(x.accounts.find((v) => v.code === code)?.v ?? 0); ok(`متجر ${b}: القيودُ متوازنة ولا قيدَ مرّتين`, after.unbalanced === before.unbalanced && !after.unbalanced && after.doubled === before.doubled, JSON.stringify([before.unbalanced, after.unbalanced, before.doubled, after.doubled]))
    ok(`متجر ${b}: الصندوقُ نقص بما سُدّد وصُرف وحدَه`, Math.abs(sum(before, '1100') - sum(after, '1100') - (2 * Number(amount) + 1.25)) < 0.0005, `${sum(before, '1100')} → ${sum(after, '1100')}، ${amount}`)
  }
} else if (what === 'read') {
  if (T0) shops.push([T0, (await one('select email from users where business_id = $1 order by id limit 1', [T0])).email])
  const PAGES = ['expenses', 'purchases/invoices', 'purchases/settlements', 'suppliers', 'finance', 'finance/cheques', 'finance/transactions', 'finance/chart', 'finance/journal', 'finance/balance-sheet', 'finance/receivables', 'finance/summary', 'finance/uncollected', 'finance/dues', 'finance/assets', 'reports/suppliers', 'reports/expenses', 'reports/profit'].map((p) => '/admin/' + p), out = { shops: {} }, SHARED = Object.keys((await (await new Client().login('admin_a@poc.test')).page('/admin/profile')).props ?? {})
  for (const [b, email] of shops) { const t = await new Client().login(email), pages = {}; for (const p of PAGES) { const r = await t.page(p); pages[p] = { status: r.status, props: r.props ? Object.fromEntries(Object.entries(r.props).filter(([k]) => !SHARED.includes(k))) : null } } out.shops[b] = { books: await books(b), pages }; console.log(`متجر ${b} (${served}): ${Object.entries(pages).map(([k, v]) => `${k.split('/').pop()} ${v.status}`).join('، ')}`) }
  out.by = `${served} ${served === 'node' ? readFileSync(D + '/opt/abaad-node/SOURCE_COMMIT', 'utf8').slice(0, 9) : ''}`.trim(); writeFileSync(a1, JSON.stringify(out))
}
await c.end(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0)
