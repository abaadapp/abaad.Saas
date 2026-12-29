// C11 — عالمُ الاختبار: القاعدةُ تُلتقط كما هي (مخطّط c11_base)، ثمّ تُبنى بيانات القسم بمسارات Laravel نفسها (لا قيدَ يُكتب باليد)، وتُلتقط أساسًا للسيناريوهات، وتعود كما كانت عند الانتهاء.
import { createHmac } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { AsyncLocalStorage } from 'node:async_hooks'
import { db, fetchPage as libFetch, jarOf, L, N, POC, q } from '../auto/lib.mjs'
import { login } from '../t2/lib.mjs'
import { expenses } from './world_expenses.mjs'
import * as state from '../auto/state.mjs'
export { db, L, N, POC, q, state }
// fetchPage المشتركة تُبقي سبعَ ترويساتٍ وتُسقط ما سواها (ومنها nosniff): هنا كلُّ ترويسةٍ إلّا ما يضعه الناقلُ أو الجلسة، وlocation يُقارن وحدَه
const SKIP_HEADERS = new Set(['date', 'set-cookie', 'connection', 'keep-alive', 'host', 'x-powered-by', 'server', 'content-length', 'transfer-encoding', 'location'])
const seenHeaders = new AsyncLocalStorage(), rawFetch = globalThis.fetch
globalThis.fetch = async (...a) => { const r = await rawFetch(...a), s = seenHeaders.getStore(); if (s) s.headers = r.headers; return r }
export async function fetchPage(...a) {
  const store = {}, r = await seenHeaders.run(store, () => libFetch(...a))
  return { ...r, headers: Object.fromEntries([...store.headers].filter(([k]) => !SKIP_HEADERS.has(k))) }
}
export const OUT = resolve(POC, 'c11/results')
mkdirSync(OUT, { recursive: true })

// النسخةُ الأصليّة: وحدةُ auto/state.mjs نفسها على مخطّطٍ آخر
const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c11_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)

const KNOWN = '2027-01'
/** فاعلون بصلاحياتٍ يدويّة: [المفتاح، الدور، أعمدة] */
const PEOPLE = [
  ['c11_buyer', 'cashier', { permissions: ['purchases', 'suppliers', 'invoice.view', 'invoice.create', 'receipt.create', 'receipt.view'] }],
  ['c11_blind', 'cashier', { permissions: ['purchases', 'suppliers'] }],
  ['c11_approver', 'cashier', { permissions: ['purchases', 'inventory', 'invoice.view', 'invoice.approve', 'receipt.approve', 'receipt.reject'] }],
  ['c11_payer', 'cashier', { permissions: ['purchases', 'invoice.view', 'invoice.pay'] }],
  ['c11_reverser', 'cashier', { permissions: ['purchases', 'invoice.view', 'invoice.pay', 'journal.reverse'] }],
  ['c11_hidden', 'cashier', { permissions: ['purchases', 'invoice.approve', 'invoice.create'] }],
  ['c11_boss2', 'cashier', { permissions: ['purchases', 'invoice.view', 'invoice.approve', 'invoice.create', 'invoice.pay'], business_id: 2 }],
  ['c11_spender', 'cashier', { permissions: ['expenses', 'expense.delete', 'attachment.view'] }],
  ['c11_spendro', 'cashier', { permissions: ['expenses', 'boutique.dues'] }],
  ['c11_sheets', 'cashier', { permissions: ['expenses', 'boutique.dues', 'boutique.pay', 'payroll.view', 'expense.delete'] }],
  ['c11_saudno', 'cashier', { permissions: ['purchases', 'expenses', 'invoice.view'], business_id: 5 }],
  ['c11_saudpay', 'cashier', { permissions: ['purchases', 'expenses', 'invoice.view', 'invoice.pay'], business_id: 5 }],
  ['c11_nopay2', 'cashier', { permissions: ['purchases', 'invoice.view', 'invoice.approve', 'invoice.create'], business_id: 2 }],
]
export const id = {}
const put = async (table, row) => {
  const keys = Object.keys(row)
  const rows = await q(`insert into ${table} (${keys.join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')}) returning id`, keys.map((k) => (row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k])))
  return Number(rows[0].id)
}
export const scalar = async (sql, values = []) => Object.values((await q(sql, values))[0] ?? {})[0] ?? null

// ───── الجلسات ─────
const jars = new Map()
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
/** جلسةُ دخولٍ حقيقيّة من Laravel؛ و«support:مفتاح» جلسةُ دعمٍ باسم صاحبها ببصمة ‎#470‎؛ و«node:مفتاح» جلسةٌ ثانيةٌ له */
export async function actor(key) {
  if (jars.has(key)) return jars.get(key)
  const [kind, who] = key.includes(':') ? key.split(':') : [null, key]
  const jar = kind ? { ...(await login(who)) } : await jarOf(who)
  jar.id = id[who]
  jar.sid = (await q('select id from sessions where user_id = $1 order by last_activity desc, id limit 50', [jar.id])).map((r) => r.id).find((sid) => ![...jars.values()].some((j) => j.sid === sid))
  if (kind === 'support') {
    const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
    const [admin] = await q("select id, remember_token from users where email = 'super@poc.test'")
    await patch(jar.sid, { impersonator_id: Number(admin.id), impersonator_fp: createHmac('sha256', env).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex') })
  }
  jars.set(key, jar)
  return jar
}
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => {
  const [r] = await q('select payload from sessions where id = $1', [sid])
  return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null
}

// ───── القرص: ما كُتب وما حُذف في storage/app/private ─────
export const DISK = resolve(POC, 'laravel-ref/storage/app/private')
const DIRS = ['purchase-orders', 'purchase-receipts', 'receipts', 'supplier-invoices', 'expenses']
export function disk() {
  const out = {}
  for (const d of DIRS) {
    const root = resolve(DISK, d)
    if (existsSync(root)) for (const f of readdirSync(root, { recursive: true })) if (statSync(resolve(root, f)).isFile()) out[`${d}/${f}`] = readFileSync(resolve(root, f)).toString('base64')
  }
  return out
}
export function restoreDisk(files) {
  for (const f of Object.keys(disk())) if (!(f in files)) {
    rmSync(resolve(DISK, f))
    try { rmdirSync(resolve(DISK, f, '..')) } catch { /* فيه غيرُه */ } // مجلّدٌ لم يكن: يُنشئه أوّلُ مرفقٍ في كلّ مرّة
  }
  for (const [f, b] of Object.entries(files)) if (!existsSync(resolve(DISK, f))) { mkdirSync(resolve(DISK, f, '..'), { recursive: true }); writeFileSync(resolve(DISK, f), Buffer.from(b, 'base64')) }
}

// ───── البناء بمسارات Laravel ─────
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
export const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n')
async function laravel(who, method, path, body, files) {
  const jar = await actor(who)
  const headers = { 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/purchases' }
  let data
  if (files) {
    data = new FormData()
    const add = (k, v) => (v !== null && typeof v === 'object' ? Object.entries(v).forEach(([i, x]) => add(`${k}[${i}]`, x)) : v === null || data.append(k, String(v)))
    for (const [k, v] of Object.entries(body)) add(k, v)
    for (const [k, f] of Object.entries(files)) data.append(k, new Blob([f.bytes], { type: f.type }), f.name)
  } else {
    data = JSON.stringify(body ?? {})
    headers['Content-Type'] = 'application/json'
  }
  const r = await fetchPage(L, jar, path, { method, xhr: true, body: data, headers })
  const s = await payload(jar.sid)
  if (![302, 303].includes(r.status) || s.errors || s.toast?.type === 'danger') throw new Error(`بذرة ${who} ${method} ${path}: ${r.status} ${JSON.stringify(s.errors ?? s.toast ?? r.text.slice(0, 300))}`)
}
export const last = (table) => scalar(`select max(id) from ${table}`)
const ymd = (offsetDays) => new Date(Date.now() + 4 * 3600e3 + offsetDays * 864e5).toISOString().slice(0, 10)
const monthDay = (months, day) => { const d = new Date(Date.now() + 4 * 3600e3); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, day)).toISOString().slice(0, 10) }
export const T = { today: ymd(0), yesterday: ymd(-1), tomorrow: ymd(1), week: ymd(-7), nextMonth: ymd(35), prev5: monthDay(-1, 5), prev15: monthDay(-1, 15), prev28: monthDay(-1, 28), old: monthDay(-3, 10), this1: monthDay(0, 1) }

async function order(name, who, body, files) {
  await laravel(who, 'POST', '/admin/purchases', { payment_method: 'آجل', ordered_at: T.week, ...body }, files)
  id[name] = Number(await last('purchase_orders'))
  id[name + '_items'] = (await q('select id from purchase_order_items where purchase_order_id = $1 order by id', [id[name]])).map((r) => Number(r.id))
}
async function receive(name, who, po, quantities, body = {}, files) {
  await laravel(who, 'POST', `/admin/purchases/${id[po]}/receive`, { ...body, items: quantities.map((quantity, i) => ({ id: id[po + '_items'][i], quantity })) }, files)
  id[name] = Number(await last('goods_receipt_notes'))
}
const accept = (who, grn) => laravel(who, 'POST', `/admin/inventory/receipts/${id[grn]}/approve`)
async function bill(name, who, body, files) {
  await laravel(who, 'POST', '/admin/purchases/invoices', { issued_at: T.week, ...body }, files)
  id[name] = Number(await last('supplier_invoices'))
}
// ومصروفٌ في القاعدة بمبلغ السند صدفةً يُقرّ عنه: لا أثرَ للإقرار حيث لا اشتباه
const settle = (who, what, name, body) => laravel(who, 'POST', `/admin/purchases/invoices/${id[name]}/${what}`, { acknowledge_overlap: 1, overlap_reason: 'بذرة', ...body })

async function seed() {
  // مصروفاتُ بذورٍ أخرى قد تساوي سندًا من سندات القسم صدفةً: تُبعَد فلا تحجب ما كُتب له السيناريو (والاشتباهُ نفسُه في scenarios_overlap)
  await q("update expenses set spent_at = spent_at - interval '2 years', created_at = created_at - interval '2 years'")
  const [me] = await q("select * from users where email = 'admin_a@poc.test'")
  const at = '2026-02-03 04:05:06'
  for (const [key, role, extra] of PEOPLE) id[key] = await put('users', { business_id: 1, name: `موظف ${key}`, email: `${key}@poc.test`, role, status: 'نشط', password: me.password, permissions_known: KNOWN, created_at: at, updated_at: at, ...extra })
  for (const r of await q("select id, email from users where email like '%@poc.test'")) id[r.email.replace('@poc.test', '')] ??= Number(r.id)
  // متجر سعود (المعرّف 5 في config/storefront.php): أصنافُه نسخةٌ من أصناف المتجر الأوّل
  id.e_product = await put('products', { business_id: 5, name: 'ورد هـ', price: '2', cost: '1.5', quantity: 10, alert_qty: 3, active: true, tracks_stock: true, created_at: at, updated_at: at })
  id.boutique = await put('boutiques', { business_id: 2, name: 'بوتيك جار', commission_rate: '10', created_at: at, updated_at: at }).catch(async () => put('boutiques', { business_id: 2, name: 'بوتيك جار', created_at: at, updated_at: at }))
  id.consigned = await put('products', { business_id: 2, boutique_id: id.boutique, name: 'قطعة بوتيك', price: '5', cost: '0', quantity: 4, alert_qty: 0, active: true, tracks_stock: true, created_at: at, updated_at: at })
  id.free = await put('products', { business_id: 2, name: 'خدمة بلا تكلفة', price: '5', cost: '0', quantity: 0, alert_qty: 0, active: true, tracks_stock: true, created_at: at, updated_at: at })
  await q("update products set alert_qty = 20 where id in (9, 19)")
  await put('settings', { business_id: 2, key: 'vat_enabled', value: '1', created_at: at, updated_at: at })
  await put('expense_types', { business_id: 2, name: 'إيجار', account_key: 'rent', created_at: at, updated_at: at })
  await put('expense_types', { business_id: 2, name: 'قرطاسية', account_key: null, created_at: at, updated_at: at })
  id.b1 = 1; id.b2 = 2; id.bb = 3; id.be = 9

  // الموردون والبنوك
  for (const [name, who, body] of [
    ['s1', 'admin_a', { name: 'مزارع الجبل', phone: '91234567', email: 'farm@example.test', contact_person: 'سالم', notes: 'توريد أسبوعيّ' }],
    ['s2', 'admin_a', { name: 'Ahmed Salem', phone: '٩٢٠٠٠٠٠٠' }],
    ['s3', 'admin_a', { name: 'مورّد بلا أوراق', name_en: 'No papers' }],
    ['s2b', 'admin_b', { name: 'شركة الورود', name_en: 'Roses Co' }],
    ['s2c', 'admin_b', { name: 'مؤسسة الشرائط' }],
    ['s5', 'admin_e', { name: 'مورّد سعود' }],
  ]) { await laravel(who, 'POST', '/admin/suppliers', body); id[name] = Number(await last('suppliers')) }
  for (const [name, who, body] of [
    ['bank1', 'admin_a', { bank_name: 'بنك مسقط', iban: 'OM000000000000001234' }],
    ['bank2', 'admin_b', { bank_name: 'بنك ظفار', label: 'الجاري' }],
    ['bank2b', 'admin_b', { bank_name: 'بنك نزوى', account_name: 'توفير', iban: 'OM000000000000009876' }],
    ['bank5', 'admin_e', { bank_name: 'بنك صحار' }],
  ]) { await laravel(who, 'POST', '/admin/finance/banks', { opening_balance: 0, ...body }); id[name] = Number(await last('bank_accounts')) }
  id.bankdead = await put('bank_accounts', { business_id: 2, label: 'بلا حساب', active: true, is_primary: false, created_at: at, updated_at: at })

  // ── المتجر 1: النمطُ القديم، غير مسجَّلٍ في الضريبة (ضريبةُ المورّد تكلفة)
  const png = { bytes: PNG, type: 'image/png', name: 'عرض سعر.png' }, pdf = { bytes: PDF, type: 'application/pdf', name: 'invoice.pdf' }
  await order('po_draft', 'admin_a', { branch_id: 1, supplier_id: id.s1, draft: true, notes: 'مسودّة\nسطران', items: [{ product_id: 1, name: 'ورد أحمر (تجريبي)', cost: '1.100', quantity: 10, purchase_unit: 'كرتون', units_per_purchase_unit: 12 }] })
  await order('po_open', 'admin_a', { branch_id: 1, supplier_id: id.s1, supplier_discount: '1.250', shipping_cost: '2.5', tax_rate: 5, supplier_reference: 'Q-77', expected_delivery_at: T.tomorrow, payment_terms_days: 30, items: [
    { product_id: 1, name: 'ورد أحمر (تجريبي)', cost: '1.333', quantity: 7, purchase_unit: 'صندوق', units_per_purchase_unit: 3 }, { product_id: 10, name: 'ثلث بيسة (تجريبي)', cost: '0.167', quantity: 11 }, { name: 'أجرة تغليف حرّة', cost: '3', quantity: 2 }, { product_id: 6, name: 'خدمة بلا مخزون (تجريبي)', cost: '4.005', quantity: 3 }] }, { attachment: png })
  await order('po_part', 'admin_a', { branch_id: 2, supplier_id: id.s1, tax_rate: 5, items: [{ product_id: 2, name: 'شريط بالبيسة (تجريبي)', cost: '0.117', quantity: 100, purchase_unit: 'رول' }, { product_id: 9, name: 'صنف قليل (تجريبي)', cost: '2.345', quantity: 9 }] })
  await receive('grn_part', 'admin_a', 'po_part', [33, 4], { receiver: 'أمين', notes: 'ناقص', received_at: T.yesterday }, { attachment: pdf })
  await accept('admin_a', 'grn_part')
  await receive('grn_wait', 'admin_a', 'po_part', [10, 2])
  await order('po_done', 'admin_a', { branch_id: 1, supplier_id: id.s1, items: [{ product_id: 5, name: 'صنف بنسبة عشرة (تجريبي)', cost: '3.100', quantity: 5 }] })
  await receive('grn_done', 'admin_a', 'po_done', [5]); await accept('admin_a', 'grn_done')
  await order('po_reject', 'admin_a', { branch_id: 1, supplier_id: id.s2, ordered_at: T.old, items: [{ product_id: 5, name: 'صنف بنسبة عشرة (تجريبي)', cost: '3.100', quantity: 5 }] })
  await receive('grn_reject', 'admin_a', 'po_reject', [5])
  await laravel('admin_a', 'POST', `/admin/inventory/receipts/${id.grn_reject}/reject`, { reason: 'تالف' })
  await laravel('admin_a', 'POST', `/admin/purchases/${id.po_done}/receipt`, {}, { receipt: { ...png, name: 'إيصال.png' } })
  await bill('inv_wait', 'admin_a', { supplier_id: id.s1, purchase_order_id: id.po_part, supplier_ref: 'F-100', subtotal: '32.805', tax: '1.640', due_at: T.tomorrow, notes: 'سند جزئيّ' }, { attachment: pdf })
  await bill('inv_done', 'admin_a', { supplier_id: id.s1, purchase_order_id: id.po_done, supplier_ref: 'F-101', subtotal: '15.5', due_at: T.yesterday }); await settle('admin_a', 'approve', 'inv_done')
  await bill('inv_free', 'admin_a', { supplier_id: id.s2, supplier_ref: 'F-102 100%', subtotal: '20.005', tax: '1' }); await settle('admin_a', 'approve', 'inv_free')
  await settle('admin_a', 'pay', 'inv_free', { amount: '5.005', paid_at: T.yesterday, from: 'cash', request_key: 'seed-1' })
  await bill('inv_paid', 'admin_a', { supplier_id: id.s2, supplier_ref: 'F-103', subtotal: '7' }); await settle('admin_a', 'approve', 'inv_paid')
  await settle('admin_a', 'pay', 'inv_paid', { amount: '7', paid_at: T.today, from: 'bank', request_key: 'seed-2' })
  await bill('inv_no', 'admin_a', { supplier_id: id.s1, supplier_ref: 'F-104', subtotal: '9' }); await settle('admin_a', 'reject', 'inv_no', { reason: 'ليس لنا' })
  await bill('inv_void', 'admin_a', { supplier_id: id.s1, supplier_ref: 'F-105', subtotal: '11' }); await settle('admin_a', 'approve', 'inv_void'); await settle('admin_a', 'cancel', 'inv_void', { reason: 'مكرّر' })
  // سندٌ سبق الاستلام: قيدُه في المخزون ثمّ يُستلم جزءٌ منه
  await order('po_ahead', 'admin_a', { branch_id: 1, supplier_id: id.s1, items: [{ product_id: 1, name: 'ورد أحمر (تجريبي)', cost: '2', quantity: 10 }] })
  await bill('inv_ahead', 'admin_a', { supplier_id: id.s1, purchase_order_id: id.po_ahead, supplier_ref: 'F-106', subtotal: '20' }); await settle('admin_a', 'approve', 'inv_ahead', { override_reason: 'دُفع مقدَّمًا' })
  await receive('grn_ahead', 'admin_a', 'po_ahead', [4]); await accept('admin_a', 'grn_ahead')
  await receive('grn_ahead2', 'admin_a', 'po_ahead', [3])
  await laravel('admin_a', 'DELETE', '/admin/purchases/units', { unit: 'ربطة' })

  // ── المتجر 2: مسجَّلٌ في الضريبة؛ شهريٌّ أوّلًا ثمّ مباشر
  await laravel('admin_b', 'POST', '/admin/purchases/settings/bill-mode', { mode: 'monthly', confirm: true })
  const nature = (purchase_nature, extra = {}) => ({ purchase_nature, ...extra })
  await bill('m1', 'admin_b', { supplier_id: id.s2b, supplier_ref: 'M-1', issued_at: T.prev5, due_at: T.prev28, subtotal: '100', tax: '5', ...nature('operating', { expense_type: 'إيجار', branch_id: 3 }) })
  await bill('m2', 'admin_b', { supplier_id: id.s2c, supplier_ref: 'M-2', issued_at: T.prev15, subtotal: '40.500', tax: '2.025', ...nature('direct_nonstock', { product_id: id.free }) })
  await bill('m3', 'admin_b', { supplier_id: id.s2b, supplier_ref: 'M-3', issued_at: T.prev15, due_at: T.prev15, subtotal: '10', ...nature('direct_nonstock') })
  for (const m of ['m1', 'm2', 'm3']) await settle('admin_b', 'approve', m)
  id.set_prev = Number(await scalar('select settlement_id from supplier_invoices where id = $1', [id.m1]))
  await laravel('admin_b', 'POST', `/admin/purchases/settlements/${id.set_prev}/approve`)
  await laravel('admin_b', 'POST', `/admin/purchases/settlements/${id.set_prev}/pay`, { amount: '12', from: 'bank', bank_account_id: id.bank2b, request_key: 'seed-s1', paid_at: T.yesterday })
  id.set_pay = Number(await last('supplier_settlement_payments'))
  id.m3_entry = Number(await scalar('select journal_entry_id from supplier_settlement_payment_lines where supplier_invoice_id = $1', [id.m3]))
  await bill('m4', 'admin_b', { supplier_id: id.s2b, supplier_ref: 'M-4', issued_at: T.prev28, subtotal: '3.333', ...nature('direct_nonstock') }); await settle('admin_b', 'approve', 'm4')
  id.set_more = Number(await scalar('select settlement_id from supplier_invoices where id = $1', [id.m4]))
  await bill('m5', 'admin_b', { supplier_id: id.s2b, supplier_ref: 'M-5', issued_at: T.today, subtotal: '8', tax: '0.4', ...nature('direct_nonstock') }); await settle('admin_b', 'approve', 'm5')
  id.set_now = Number(await scalar('select settlement_id from supplier_invoices where id = $1', [id.m5]))
  await laravel('admin_b', 'POST', '/admin/purchases/settings/bill-mode', { mode: 'direct', confirm: true })
  await laravel('admin_b', 'POST', '/admin/purchases/invoices/stock', { supplier_id: id.s2b, branch_id: 3, supplier_ref: 'D-1', issued_at: T.week, items: [{ product_id: 11, quantity: 7, cost: '1.234', discount: '0.500' }, { product_id: 12, quantity: 13, cost: '0.117' }] })
  id.d1 = Number(await last('supplier_invoices')); id.po_d1 = Number(await last('purchase_orders'))
  id.po_d1_items = (await q('select id from purchase_order_items where purchase_order_id = $1 order by id', [id.po_d1])).map((r) => Number(r.id))
  await laravel('admin_b', 'POST', '/admin/purchases/invoices/stock', { supplier_id: id.s2b, branch_id: 3, supplier_ref: 'D-2', issued_at: T.week, tax_rate: 0, items: [{ product_id: 13, quantity: 3, cost: '6.789', discount: '1' }] })
  id.d2 = Number(await last('supplier_invoices')); id.po_d2 = Number(await last('purchase_orders')); id.po_d2_items = [Number(await last('purchase_order_items'))]
  await receive('grn_d2', 'admin_b', 'po_d2', [2]); await accept('admin_b', 'grn_d2')
  await receive('grn_d2b', 'admin_b', 'po_d2', [1])
  await bill('d3', 'admin_b', { supplier_id: id.s2c, supplier_ref: 'D-3', subtotal: '50', tax: '2.5', due_at: T.yesterday, ...nature('operating', { expense_type: 'قرطاسية' }) })
  await settle('admin_b', 'approve', 'd3', { pay_now: true, pay_amount: '20', bank_account_id: id.bank2, request_key: 'seed-d3', pay_at: T.yesterday })
  id.d3_entry = Number(await scalar("select max(id) from journal_entries where source = 'سداد مورّد'"))
  await bill('d4', 'admin_b', { supplier_id: id.s2c, supplier_ref: 'D-4', subtotal: '30', ...nature('direct_nonstock') }); await settle('admin_b', 'approve', 'd4', { bank_account_id: id.bank2b })
  await bill('d5', 'admin_b', { supplier_id: id.s2c, supplier_ref: 'D-5', subtotal: '5', ...nature('direct_nonstock') })
  await bill('dq', 'admin_b', { supplier_id: id.s2c, supplier_ref: 'D-6', subtotal: '4.321', ...nature('direct_nonstock') })
  await q('update supplier_invoices set purchase_nature = null where id = $1', [id.dq]) // كُتب معلَّقًا قبل أن يختار المتجرُ طريقتَه

  // ── المتجر 5: صفّةُ سعود القديمة
  await order('po_e', 'admin_e', { branch_id: 9, supplier_id: id.s5, items: [{ product_id: id.e_product, name: 'ورد هـ', cost: '1.750', quantity: 8 }] })
  await receive('grn_e', 'admin_e', 'po_e', [8]); await accept('admin_e', 'grn_e')
  await bill('e1', 'admin_e', { supplier_id: id.s5, purchase_order_id: id.po_e, supplier_ref: 'E-1', subtotal: '14' })
  await bill('e2', 'admin_e', { supplier_id: id.s5, supplier_ref: 'E-2', subtotal: '6.5' }); await settle('admin_e', 'approve', 'e2', { pay_now: true, pay_from: 'cash', pay_amount: '2.5', request_key: 'seed-e2' })
  id.e2_entry = Number(await scalar("select max(id) from journal_entries where source = 'سداد مورّد'"))
  await expenses({ id, put, q, laravel, last, scalar, T, pdf, at })
}

let files = null
/** القرصُ كما كان بعد البذرة */
export const rewind = async () => { await state.restoreBaseline(); restoreDisk(files) }
/** يشغّل العمل في العالم المزاد ثمّ يعيد القاعدة والقرص كما كانا مهما حدث */
export async function world(actors, work) {
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c11_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  const before = disk()
  await original.createBaseline()
  try {
    await seed()
    for (const a of actors) await actor(a) // الدخولُ قبل اللقطة: جلساتُهم منها
    for (const a of ['admin_a', 'admin_b', 'admin_e']) await fetchPage(L, await actor(a), '/admin/suppliers') // وميضُ البذرة يُستهلك
    files = disk()
    await state.createBaseline()
    return await work()
  } finally {
    await original.restoreBaseline(); await original.dropBaseline(); await state.dropBaseline(); restoreDisk(before); await db.end()
  }
}
