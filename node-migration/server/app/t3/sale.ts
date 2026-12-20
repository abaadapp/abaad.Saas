/**
 * T3 — «بيعة الصندوق» منقولةً من Laravel:
 *   PosController::checkout + completeSale، SaleLines (تسعير، ضريبة، مخزون)، OrderNumbers، StockLedger::move،
 *   BranchStock، Books::recordSale + Ledger::post، وCoupon.
 *
 * المنقول (T3): عميل نقديّ بلا بطاقة، أصناف بسيطة (بلا مقاسات ولا تركيبات ولا إضافات ولا بوتيك)، خصم الصنف، كوبون نسبة أو مبلغ،
 *   ضريبة مطفأة أو مضافة أو متضمَّنة (بنسبة المتجر أو نسبة الصنف أو معفى)، رسم توصيل، نقد أو بطاقة أو تحويل بلا حساب بنكيّ،
 *   خصم المخزون وتوزيع الفروع، الحركة الماليّة، قيد البيع وقيد التكلفة، ومفتاح منع التكرار client_uuid.
 * المنقول (T3B): العميل المسجَّل (بالمعرّف ثمّ الهاتف ثمّ الاسم الفريد)، أعلامه (CustomerFlags::assertSellable وتجاوز المدير)، لغته،
 *   حدّ الكوبون لكلّ عميل (CouponLimits)، الولاء (اكتساب، واستبدال متّفق عليه عبر Loyalty::quote، ورفض RedemptionChanged)،
 *   والآجل لعميل الفوترة الشهريّة (CreditSales::assertAllowed وتجاوزه، قيد الذمم، وسند الجزء المدفوع الآن CustomerPayments::record).
 * غير المنقول يُرفض صراحةً (NotPorted → 501) ولا يُخمَّن: آجلٌ بفاتورة عميل (CustomerInvoices::fromOrder + issue)، عميل له فواتير
 *   عميل، due_at، استبدال بلا مبلغ متّفق عليه (بيع الطابور بعد الانقطاع)، تحصيل بشيك أو Paymob، متجر بوّابة العملاء فيه مفعّلة أو
 *   أتمتة واتساب فيه غير محجوبة، السلّة المعلّقة، المقاسات والتركيبات والإضافات والطلب المخصّص والمواسم والبوتيك، جهاز الصندوق
 *   المسجّل، الحسابات البنكيّة، العملات غير الافتراضيّة، الفترة المقفلة، حقول الورود. وخارج البيعة: ردّ النقاط عند الإلغاء والمرتجع.
 * حقائق لكلّ متجر تؤخذ من Laravel نفسه لا من محرّكٍ منقول (t3b/oracle.php): PlanFeatures::allows(loyalty)، RibbonPortal، WhatsAppFeature.
 *
 * الحساب بأعداد double كما في PHP سطرًا بسطر (round3 = round(x,3))، والضريبة بالبيسة أعدادًا صحيحة — انظر money.ts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type pg from 'pg'
import { K, pocRoot } from '../t4/env.js'
import type { LaravelUser } from '../t4/session.js'
import { normalizeNumbers } from '../t2/expense.js'
import { amount3, baisa, documentTax, float14, lineTax, round3 } from './money.js'
import { may } from '../t4/permissions.js'
import { quote, rulesFrom, type Rules } from './loyalty.js'
import { assertOpen } from '../t3d/period.js'

export const S = JSON.parse(readFileSync(resolve(pocRoot, 't3/data/constants.json'), 'utf8'))
/** T3B — ثوابت العميل والولاء والآجل (t3b/oracle.php) */
export const B = JSON.parse(readFileSync(resolve(pocRoot, 't3b/data/constants.json'), 'utf8'))

export class NotPorted extends Error {}
/** ValidationException: 422 بمفاتيح ورسائل؛ `extra` لما يُضاف إلى الجسم (totals) */
export class Invalid extends Error {
  constructor(public errors: Record<string, string[]>, public extra: Record<string, any> = {}, public generic = false) { super('invalid') }
}
/** LedgerRefused: البيعة تبقى والقيد لا يُكتب */
export class Refused extends Error {}
/** ClosedPeriod (LedgerRefused): دفترٌ مقفلٌ عن تاريخ القيد */
export class ClosedPeriod extends Refused {}
/** عدد float في JSON كما تكتبه PHP: أقصر نصٍّ يعيد العدد نفسه، والصحيح بلا «.0» (لا JSON_PRESERVE_ZERO_FRACTION) */
export class PhpFloat { constructor(public v: number) {} }

export const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
const len = (v: string) => [...v].length
const norm = (v: any): any => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : Array.isArray(v) ? v.map(norm) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v)
const isNumeric = (v: any) => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v))
const isInt = (v: any) => (typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^-?\d+$/.test(v))
/** (float) في PHP لنصٍّ من القاعدة أو من الطلب */
const f = (v: any): number => { if (v === null || v === undefined) return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
/** قيمة تمرّ من cast «decimal:3» ثمّ (float): تقريب عشريّ على نصّ العدد كما تكتبه PHP */
const dec3 = (x: number) => round3(Number(float14(x)))
/** نصّ العدد كما يصل PostgreSQL */
const sql = (x: number) => String(x)
const fill = (t: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, String(v)), t)

const ALLOWED = ['items', 'payment_method', 'delivery_fee', 'coupon_code', 'client_uuid', 'expected_total',
  'customer', 'customer_id', 'customer_phone', 'customer_language', 'block_override_reason', 'redeem_points', 'redeem_discount', 'loyalty_rules',
  'credit', 'paid_now', 'credit_override_reason', 'due_at']
const ITEM_ALLOWED = ['id', 'name', 'qty', 'note', 'price']

export type SaleInput = {
  items: { id: number | null; name: string; qty: number; note: string | null }[]
  payment_method: string; delivery_fee: any; coupon_code: string | null; client_uuid: string | null; expected_total: any
  customer: string | null; customer_id: number | null; customer_phone: string | null; customer_language: string | null; block_override_reason: string | null
  redeem_points: number; redeem_discount: number | null; credit: boolean; paid_now: number; credit_override_reason: string | null; due_at: string | null
}

/** وسطاء web (Trim، فارغ→null، NormalizeNumbers) ثمّ قواعد `$request->validate` للحقول المنقولة */
export function readInput(raw: Record<string, any>): SaleInput {
  const b = normalizeNumbers(norm(raw)) as Record<string, any>
  for (const k of Object.keys(b)) if (!ALLOWED.includes(k) && b[k] !== null && b[k] !== undefined && b[k] !== false && b[k] !== 0 && b[k] !== '0') throw new NotPorted(`field ${k}`)
  const bad: Record<string, string[]> = {}
  if (!Array.isArray(b.items) || b.items.length < 1) bad.items = [b.items === null || b.items === undefined ? 'required' : Array.isArray(b.items) ? 'required' : 'array']
  else b.items.forEach((it: any, i: number) => {
    if (it === null || typeof it !== 'object') { bad[`items.${i}.name`] = ['required']; bad[`items.${i}.qty`] = ['required']; return }
    for (const k of Object.keys(it)) if (!ITEM_ALLOWED.includes(k) && it[k] !== null && it[k] !== undefined && !(Array.isArray(it[k]) && it[k].length === 0)) throw new NotPorted(`item field ${k}`)
    if (it.id !== null && it.id !== undefined && !isInt(it.id)) bad[`items.${i}.id`] = ['integer']
    if (it.name === null || it.name === undefined) bad[`items.${i}.name`] = ['required']
    else if (typeof it.name !== 'string') bad[`items.${i}.name`] = ['string']
    if (it.qty === null || it.qty === undefined) bad[`items.${i}.qty`] = ['required']
    else if (!isInt(it.qty)) bad[`items.${i}.qty`] = ['integer']
    else if (Number(it.qty) < 1) bad[`items.${i}.qty`] = ['min']
    if (it.note !== null && it.note !== undefined && (typeof it.note !== 'string' || len(it.note) > 255)) bad[`items.${i}.note`] = [typeof it.note !== 'string' ? 'string' : 'max']
    if (it.price !== null && it.price !== undefined && !isNumeric(it.price)) bad[`items.${i}.price`] = ['numeric']
  })
  if (b.payment_method === null || b.payment_method === undefined) bad.payment_method = [S.MESSAGES.ar.pay]
  else if (typeof b.payment_method !== 'string') bad.payment_method = ['string']
  for (const k of ['delivery_fee', 'expected_total']) {
    if (b[k] === null || b[k] === undefined) continue
    if (!isNumeric(b[k])) bad[k] = ['numeric']
    else if (Number(b[k]) < 0) bad[k] = ['min']
  }
  for (const [k, max] of [['coupon_code', 40], ['client_uuid', 64]] as const) {
    if (b[k] === null || b[k] === undefined) continue
    if (typeof b[k] !== 'string') bad[k] = ['string']
    else if (len(b[k]) > max) bad[k] = ['max']
  }
  // ── T3B: العميل والولاء والآجل ──
  for (const [k, max] of [['customer', 0], ['customer_phone', 50], ['credit_override_reason', 200], ['block_override_reason', 200]] as const) {
    if (b[k] === null || b[k] === undefined) continue
    if (typeof b[k] !== 'string') bad[k] = ['string']
    else if (max && len(b[k]) > max) bad[k] = ['max']
  }
  if (b.customer_id !== null && b.customer_id !== undefined && !isInt(b.customer_id)) bad.customer_id = ['integer']
  if (b.customer_language !== null && b.customer_language !== undefined && (typeof b.customer_language !== 'string' || !(B.LANGUAGES as string[]).includes(b.customer_language))) bad.customer_language = [typeof b.customer_language !== 'string' ? 'string' : 'in']
  if (b.credit !== null && b.credit !== undefined && ![true, false, 0, 1, '0', '1'].includes(b.credit)) bad.credit = ['boolean']
  if (b.redeem_points !== null && b.redeem_points !== undefined) {
    if (!isInt(b.redeem_points)) bad.redeem_points = ['integer']
    else if (Number(b.redeem_points) < 0) bad.redeem_points = ['min']
  }
  for (const k of ['paid_now', 'redeem_discount']) {
    if (b[k] === null || b[k] === undefined) continue
    if (!isNumeric(b[k])) bad[k] = ['numeric']
    else if (Number(b[k]) < 0) bad[k] = ['min']
  }
  // due_at: قاعدة `date` في Laravel تقبل ما يفهمه strtotime (مئات الصيغ)؛ تُنقل صيغة YYYY-MM-DD وحدها، وغيرها 501
  if (b.due_at !== null && b.due_at !== undefined) {
    const m = typeof b.due_at === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(b.due_at) : null
    if (!m) throw new NotPorted('due_at in a format other than YYYY-MM-DD')
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
    if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3]) || Number(m[2]) < 1) bad.due_at = ['date']
  }
  if (b.loyalty_rules !== null && b.loyalty_rules !== undefined && (typeof b.loyalty_rules !== 'object')) bad.loyalty_rules = ['array']
  if (Object.keys(bad).length) throw new Invalid(bad, {}, true)
  return {
    customer: b.customer ?? null, customer_id: b.customer_id === null || b.customer_id === undefined ? null : Number(b.customer_id), customer_phone: b.customer_phone ?? null,
    customer_language: b.customer_language ?? null, block_override_reason: b.block_override_reason ?? null,
    redeem_points: b.redeem_points === null || b.redeem_points === undefined ? 0 : Math.trunc(Number(b.redeem_points)),
    redeem_discount: b.redeem_discount === null || b.redeem_discount === undefined ? null : f(b.redeem_discount),
    credit: b.credit === true || b.credit === 1 || b.credit === '1', paid_now: f(b.paid_now ?? 0), credit_override_reason: b.credit_override_reason ?? null, due_at: b.due_at ?? null,
    items: b.items.map((it: any) => ({ id: it.id === null || it.id === undefined ? null : Number(it.id), name: it.name, qty: Number(it.qty), note: it.note ?? null })),
    payment_method: b.payment_method, delivery_fee: b.delivery_fee ?? null, coupon_code: b.coupon_code ?? null, client_uuid: b.client_uuid ?? null, expected_total: b.expected_total ?? null,
  }
}

type Line = { product: any; name: string; price: number; cost: number; qty: number; note: string | null; rate: number | null }
export type Q = pg.PoolClient

const settingsOf = async (c: Q, bid: number) => Object.fromEntries((await c.query('select key, value from settings where business_id = $1', [bid])).rows.map((r) => [r.key, r.value])) as Record<string, string | null>
const globalSetting = async (c: Q, key: string) => (await c.query('select value from settings where business_id is null and key = $1 limit 1', [key])).rows[0]?.value ?? null

/** Ledger::account + isPostable */
async function account(c: Q, bid: number, key: string) {
  const row = (await c.query('select id, name, active from accounts where business_id = $1 and system_key = $2 order by id limit 1', [bid, key])).rows[0]
  if (!row) throw new NotPorted(`system account ${key} missing (Laravel creates it lazily)`)
  const children = (await c.query('select 1 from accounts where parent_id = $1 limit 1', [row.id])).rowCount
  if (!row.active || children) throw new Refused(`لا يُرحَّل إلى «${row.name}»: حسابٌ مغلق أو له حسابات فرعية`)
  return row
}

/** Ledger::post — قيدٌ مُرحَّل متوازن، أو Refused */
export async function post(c: Q, bid: number, description: string, lines: { account: string; debit?: number; credit?: number }[], at: string, source: string, branchId: number | null, userId: number | null, orderId: number, sourceable: string = S.SOURCEABLE) {
  if (lines.length < 2) throw new Refused('القيد يحتاج سطرين على الأقل: مدين ودائن')
  await c.query('select id from businesses where id = $1 for update', [bid])
  await assertOpen(c, bid, at)
  const n = (await c.query(`select coalesce(max(substr(number, 4)::int), 0) as n from journal_entries where business_id = $1 and number like 'JV-%' and substr(number, 4) ~ '^[0-9]+$'`, [bid])).rows[0].n
  const entryId = (await c.query(
    `insert into journal_entries (business_id, branch_id, number, entry_date, description, source, sourceable_type, sourceable_id, created_by, updated_at, created_at)
     values ($1,$2,$3,$4::timestamp::date,$5,$6,$7,$8,$9,${STAMP},${STAMP}) returning id`,
    [bid, branchId, 'JV-' + String(Number(n) + 1).padStart(6, '0'), at, description, source, sourceable, orderId, userId]
  )).rows[0].id
  const sides: Record<string, string> = {}
  for (const l of lines) {
    const acc = await account(c, bid, l.account)
    const debit = round3(l.debit ?? 0); const credit = round3(l.credit ?? 0)
    if ((debit > 0) === (credit > 0)) throw new Refused('كل سطر إمّا مدينٌ وإمّا دائن — لا كلاهما ولا واحدَ منهما')
    const side = debit > 0 ? 'd' : 'c'
    if (sides[acc.id] !== undefined && sides[acc.id] !== side) throw new Refused(`«${acc.name}» في طرفي القيد معًا`)
    sides[acc.id] = side
    await c.query(`insert into journal_lines (journal_entry_id, account_id, debit, credit, memo, updated_at, created_at) values ($1,$2,$3::numeric,$4::numeric,null,${STAMP},${STAMP})`, [entryId, acc.id, sql(debit), sql(credit)])
  }
  const sum = (await c.query('select count(*)::int as n, sum(debit) = sum(credit) as balanced from journal_lines where journal_entry_id = $1', [entryId])).rows[0]
  // JournalEntry::post يرمي RuntimeException عامًّا (لا LedgerRefused) → تسقط البيعة كلّها في Laravel
  if (sum.n < 2 || !sum.balanced) throw new Error('unbalanced entry')
  await c.query(`update journal_entries set posted = true, posted_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [entryId])
}

/** PHP: `$a ?: $b` — الفارغ و«0» و null كلّها كاذبة */
const orElse = (a: any, b: any) => (a !== null && a !== undefined && a !== '' && a !== '0' && a !== 0 ? a : b)
/** Baisa::toMoney لمبلغٍ بالبيسة غير سالب */
const money3 = (b: number) => `${Math.trunc(b / 1000)}.${String(b % 1000).padStart(3, '0')}`

/**
 * CustomerInvoices::fromOrder + issue لطلبٍ مدفوعٍ آجلًا. ما يُكتب: الفاتورة وبنودها وربطها بالطلب، ونشاطان (مسودّة، إصدار).
 * لا قيد (الفاتورة المولودة من طلب لا تُرحَّل — Books::recordSale رحّلت بيعتها)، ولا مخزون (InvoiceStock::applies تنفيها لفاتورة تحمل طلبًا).
 * العملة: لا صفّ عملةٍ أساسيّة في هذه التجربة (يُردّ قبل هذا). الورقة لا تحمل نقاط استبدال (fromOrder تمسح redeem_points).
 */
async function issueInvoiceForOrder(c: Q, a: { bid: number; user: LaravelUser; customer: any; orderId: number; lines: Line[]; vatOn: boolean; inclusive: boolean; defaultRate: number; snapshot: string; dueAt: string | null; logIn: (...x: any[]) => Promise<any> }): Promise<number> {
  const { bid, user, customer, orderId } = a
  const order = (await c.query('select subtotal, discount, tax, total, delivery_fee, branch_id, ordered_at::text as ordered_at from orders where id = $1', [orderId])).rows[0]
  const items = (await c.query('select id, product_id, name, price, quantity, note from order_items where order_id = $1 order by id', [orderId])).rows
  // السطور: كما في orderItemLines (لا إضافات ولا مقاسات هنا) ونسبة كلّ سطر Vat::rateFor
  const raw = items.map((it: any, i: number) => ({
    item: it, rate: a.vatOn ? (a.lines[i].rate ?? a.defaultRate) : 0, qty: f(it.quantity), price: f(it.price),
    note: String(it.note ?? '').trim(),
  }))
  const grossAll = round3(raw.reduce((t: number, l: any) => t + l.price * l.qty, 0))
  const orderDiscount = round3(f(order.discount))
  const rows: any[] = []
  let sort = 0
  for (const l of raw) {
    const net = round3(l.price * l.qty)
    const share = grossAll > 0 ? net / grossAll : 0
    const lineDiscount = round3(orderDiscount * share)
    const qty = round3(l.qty); const price = round3(l.price)
    if (qty <= 0) continue
    const grossB = Number((BigInt(baisa(qty)) * BigInt(baisa(price)) * 2n + 1000n) / 2000n)
    const discB = Math.min(baisa(lineDiscount), grossB)
    const netB = grossB - discB
    const taxB = lineTax(netB, l.rate, a.inclusive)
    rows.push({ l, qty, price, discB, taxB, lineB: a.inclusive ? netB : netB + taxB, sort: sort++ })
  }
  const issuedAt = String(order.ordered_at).slice(0, 10)
  const terms = customer.payment_terms_days
  const inv = (await c.query(
    `insert into customer_invoices (business_id, customer_id, branch_id, number, status, issued_at, due_at, payment_terms_days, currency, subtotal, discount_total, tax_total, total,
       customer_name, customer_tax_number, customer_cr, customer_address, po_number, contract_number, external_reference, department, cost_center, attention_to, notes, internal_notes,
       created_by, loyalty_points, loyalty_discount, updated_at, created_at)
     values ($1,$2,$3,null,'مسودة',$4::date,coalesce($5::date, case when $6::int is not null then $4::date + $6::int end),$6::int,null,0,0,0,0,$7,$8,$9,$10,null,null,null,$11,null,$12,null,null,$13,0,0,${STAMP},${STAMP}) returning id`,
    [bid, customer.id, order.branch_id, issuedAt, a.dueAt, terms ?? null, orElse(customer.legal_name, customer.name) ?? null, customer.tax_number ?? null, customer.commercial_registration ?? null,
      orElse(customer.billing_address, customer.address) ?? null, customer.department ?? null, customer.contact_person ?? null, user.id])).rows[0]
  const invoiceId = Number(inv.id)
  // الأرقام في compute() بالبيسة؛ الإجماليّات تُكتب لاحقًا من الطلب (fromOrder → update)
  for (const r of rows) {
    await c.query(
      `insert into customer_invoice_items (customer_invoice_id, product_id, order_item_id, description, quantity, unit_price, discount, tax_rate, tax_amount, line_total, sort_order, addon_id, parent_item_id, details, loyalty_discount, updated_at, created_at)
       values ($1,$2,$3,$4,$5::numeric,$6::numeric,$7::numeric,$8::numeric,$9::numeric,$10::numeric,$11,null,null,$12::json,0,${STAMP},${STAMP})`,
      [invoiceId, r.l.item.product_id, r.l.item.id, r.l.item.name || 'بند', sql(r.qty), sql(r.price), money3(r.discB), float14(r.l.rate), money3(r.taxB), money3(r.lineB), r.sort,
        r.l.note !== '' ? phpJson({ note: r.l.note }) : null])
  }
  await a.logIn('customer_invoice', invoiceId, 'أنشأ مسودّة فاتورة عميل — ' + customer.name, 'created', 'plus-circle', 'success')
  await c.query('insert into customer_invoice_orders (customer_invoice_id, order_id) values ($1,$2)', [invoiceId, orderId])
  await c.query(`update customer_invoices set subtotal = $2::numeric, discount_total = $3::numeric, tax_total = $4::numeric, total = $5::numeric, updated_at = ${STAMP} where id = $1`,
    [invoiceId, sql(round3(f(order.subtotal) + f(order.delivery_fee))), sql(round3(f(order.discount))), sql(round3(f(order.tax))), sql(round3(f(order.total)))])
  // ── issue ──
  await c.query('select id from businesses where id = $1 for update', [bid])
  await c.query('select id from customer_invoices where id = $1 for update', [invoiceId])
  const nums = (await c.query(`select number from customer_invoices where business_id = $1 and number like 'CINV-%'`, [bid])).rows
  const highest = nums.reduce((m: number, r: any) => Math.max(m, Number.parseInt(String(r.number).slice(5), 10) || 0), 0)
  const number = 'CINV-' + String(highest + 1).padStart(6, '0')
  await c.query(`update customer_invoices set number = $2, status = 'صادرة', issued_by_at = ${STAMP}, document_snapshot = $3::json, updated_at = ${STAMP} where id = $1`, [invoiceId, number, a.snapshot])
  const total = (await c.query('select total::text t from customer_invoices where id = $1', [invoiceId])).rows[0].t
  await a.logIn('customer_invoice', invoiceId, 'أصدر فاتورة عميل ' + number + ' بمبلغ ' + total)
  return invoiceId
}

export type Done = { duplicate: true; invoice: string } | { duplicate: false; orderId: number; invoice: string; total: number; refusedEntry: string | null; loyalty: { earned: number; redeemed: number; balance: number | null } }

/** completeSale — كلّ الكتابة في معاملةٍ واحدة يفتحها المنادي. ترتيب الأقفال كما في Laravel: الرفوف، الكوبون، ثمّ صفّ المتجر. */
export async function completeSale(c: Q, user: LaravelUser, session: Record<string, any>, input: SaleInput, locale: string, ip: string): Promise<Done> {
  const bid = user.business_id as number
  const M = S.MESSAGES[locale] ?? S.MESSAGES.ar
  const MB = B.MESSAGES[locale] ?? B.MESSAGES.ar
  const shop = B.SHOPS[String(bid)]
  /** Activity::log داخل المعاملة — يسقط مع البيعة إن سقطت */
  const logIn = (subjectType: string, subjectId: number, description: string, action = 'updated', icon = 'pencil', color = 'info') => c.query(
    `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
     values ($1,$2,$3,null,null,$8,$4,$5,$6,$9,$10,$7,${STAMP},${STAMP})`,
    [bid, user.id, user.name, subjectType, subjectId, [...description].slice(0, 255).join(''), ip, action, icon, color])
  const one = (key: string, msg: string) => new Invalid({ [key]: [msg] })

  // ── الفرع: المختار في الجلسة إن كان من فروع المتجر، وإلّا أوّل فروعه (Demo::activeBranchId) ──
  const chosen = Number(session.current_branch ?? 0)
  const branchRow = (chosen > 0 ? (await c.query('select id, name from branches where id = $1 and business_id = $2 and deleted_at is null', [chosen, bid])).rows[0] : null)
    ?? (await c.query('select id, name from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0] ?? null
  const branchId: number | null = branchRow ? Number(branchRow.id) : null
  const branchName: string = branchRow?.name ?? 'الفرع الرئيسي'

  // ── priceItems ──
  const ids = [...new Set(input.items.map((i) => i.id).filter((x): x is number => !!x))]
  const products = new Map<number, any>((await c.query('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [bid, ids])).rows.map((p) => [Number(p.id), p]))
  if ((await c.query('select 1 from addons where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('addons present')
  if (ids.length && (await c.query('select 1 from product_variants where product_id = any($1) limit 1', [ids])).rowCount) throw new NotPorted('variants present')
  if (ids.length && (await c.query('select 1 from recipe_items where product_id = any($1) limit 1', [ids])).rowCount) throw new NotPorted('recipes present')
  const lines: Line[] = []
  const errors: Record<string, string[]> = {}
  input.items.forEach((i, idx) => {
    const qty = Math.max(1, Math.trunc(i.qty))
    if (!i.id) { errors[`items.${idx}.name`] = [M.unavailable]; return }
    const p = products.get(i.id)
    if (!p) { errors[`items.${idx}.id`] = [M.missing]; return }
    if (!p.active) { errors[`items.${idx}.id`] = [fill(M.stopped, { name: p.name })]; return }
    if (!(p.pos_enabled ?? true)) { errors[`items.${idx}.id`] = [fill(M.not_pos, { name: p.name })]; return }
    if (p.boutique_id !== null) throw new NotPorted('boutique product')
    const off = Math.max(0, Math.min(100, f(p.discount)))
    lines.push({ product: p, name: p.name, price: round3(f(p.price) * (1 - off / 100)), cost: f(p.cost), qty, note: i.note, rate: p.tax === null ? null : Math.max(0, Math.min(100, f(p.tax))) })
  })
  if (Object.keys(errors).length) throw new Invalid(errors)

  // ── lockShelves + assertStock ──
  const shelf = [...new Set(lines.map((l) => Number(l.product.id)))].sort((a, b) => a - b)
  await c.query('select id from products where business_id = $1 and id = any($2) order by id for update', [bid, shelf])
  const settings = await settingsOf(c, bid)
  const needed = new Map<number, number>()
  for (const l of lines) needed.set(Number(l.product.id), (needed.get(Number(l.product.id)) ?? 0) + l.qty)
  if (String(settings.allow_negative_stock ?? '0') !== '1' && needed.size) {
    const locked = new Map<number, any>((await c.query('select * from products where business_id = $1 and id = any($2) and deleted_at is null order by id for update', [bid, [...needed.keys()]])).rows.map((p) => [Number(p.id), p]))
    const here = new Map<number, number>(); const allocated = new Set<number>()
    if (branchId) for (const r of (await c.query('select product_id, branch_id, quantity from branch_stocks where business_id = $1 and product_id = any($2) order by id for update', [bid, [...needed.keys()]])).rows) {
      allocated.add(Number(r.product_id)); if (Number(r.branch_id) === branchId) here.set(Number(r.product_id), Number(r.quantity))
    }
    const short: string[] = []
    for (const [pid, want] of needed) {
      const p = locked.get(pid)
      if (!p || !(p.tracks_stock ?? true)) continue
      const have = branchId && allocated.has(pid) ? here.get(pid) ?? 0 : Number(p.quantity)
      if (have < want) short.push(fill(M.short, { name: p.name, have, want }))
    }
    if (short.length) throw new Invalid({ items: short })
  }

  let subtotal = round3(lines.reduce((s, l) => s + (l.price * l.qty + 0), 0))

  // ── الكوبون ──
  let coupon: any = null
  if (input.coupon_code) {
    coupon = (await c.query('select *, (expires_at is not null and (date_trunc(\'day\', expires_at) + interval \'1 day\' - interval \'1 microsecond\') < (now() at time zone $3)) as expired from coupons where business_id = $1 and upper(code) = $2 limit 1 for update', [bid, input.coupon_code.trim().toUpperCase(), K.APP_TZ])).rows[0] ?? null
    const refusal = !coupon ? M.coupon_wrong
      : !coupon.active ? M.coupon_off
      : coupon.expired ? M.coupon_old
      : coupon.max_uses !== null && Number(coupon.used_count) >= Number(coupon.max_uses) ? M.coupon_used
      : subtotal < f(coupon.min_order) ? fill(M.coupon_min, { amount: amount3(f(coupon.min_order)) + ' ' + M.symbol })
      : null
    if (refusal !== null) throw one('coupon_code', refusal)
  }
  let couponDiscount = 0
  if (coupon) {
    const d = coupon.type === 'نسبة' ? (subtotal * f(coupon.value)) / 100 : f(coupon.value)
    couponDiscount = Math.min(subtotal < f(coupon.min_order) ? 0 : round3(Math.min(d, subtotal)), subtotal)
  }

  // ── صفّ المتجر ──
  await c.query('select id from businesses where id = $1 for update', [bid])

  // ── customerFor: بالمعرّف، ثمّ بالهاتف، ثمّ بالاسم إن لم يحمله إلّا عميلٌ واحد ──
  let customer: any = null
  if (input.customer_id) customer = (await c.query('select * from customers where business_id = $1 and id = $2 and deleted_at is null limit 1', [bid, input.customer_id])).rows[0] ?? null
  else {
    if (input.customer_phone !== null && input.customer_phone !== '') customer = (await c.query('select * from customers where business_id = $1 and phone = $2 and deleted_at is null order by id limit 1', [bid, input.customer_phone])).rows[0] ?? null
    if (!customer && input.customer && input.customer !== 'عميل نقدي') {
      const matches = (await c.query('select * from customers where business_id = $1 and (name = $2 or name_en = $2) and deleted_at is null limit 2', [bid, input.customer])).rows
      customer = matches.length === 1 ? matches[0] : null
    }
  }
  if (customer) {
    // ما لا تنقله التجربة ممّا يتبع بيعةً لعميلٍ مسجَّل: رابط بوّابة العملاء في الردّ، ورسالة واتساب عند اكتمال الطلب
    if (!shop) throw new NotPorted('customer sale in a shop without T3B oracle facts')
    if (shop.portal_on) throw new NotPorted('customer portal is on for this shop')
    if (!shop.whatsapp_blocked) throw new NotPorted('whatsapp automation may write a message for this shop')
  }

  // ── CustomerFlags::assertSellable ──
  const flagOn = (key: string) => (settings[key] ?? '1') !== '0'
  if (customer && customer.alert_type === B.FLAGS.block && flagOn(B.FLAGS.alerts) && flagOn(B.FLAGS.blocking)) {
    const mayOverride = flagOn(B.FLAGS.override) && may(user, B.BLOCK_OVERRIDE)
    const reason = String(input.block_override_reason ?? '').trim()
    if (mayOverride && reason !== '') await logIn('customer', Number(customer.id), 'تجاوز حظرَ البيع على «' + customer.name + '» — ' + reason)
    else throw one('customer_block', mayOverride ? MB.blocked_reason : MB.blocked)
  }

  // ── CouponLimits::identity + refusal ──
  const phoneKey = (() => {
    const raw = customer?.phone ? String(customer.phone) : input.customer_phone
    if (raw === null || raw === undefined || String(raw).trim() === '') return null
    let digits = String(raw).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/\D+/g, '')
    if (digits === '') return null
    if (digits.startsWith('00')) digits = digits.slice(2)
    if (digits.length <= 9) digits = B.COUNTRY_CODE + digits.replace(/^0+/, '')
    return digits.length >= 8 && digits.length <= 15 ? digits : null
  })()
  const couponKey: string | null = phoneKey !== null ? 'phone:' + phoneKey : customer ? 'customer:' + customer.id : null
  const customerId: number | null = customer ? Number(customer.id) : null
  if (coupon) {
    const NOW = `(now() at time zone '${K.APP_TZ}')`
    let why: string | null = null
    if (coupon.max_uses !== null) {
      const reserved = (await c.query(`select count(*)::int n from coupon_redemptions where business_id = $1 and coupon_id = $2 and order_id is null and reserved_until > ${NOW}`, [coupon.business_id, coupon.id])).rows[0].n
      if (Number(coupon.used_count) + reserved >= Number(coupon.max_uses)) why = M.coupon_used
    }
    if (why === null && coupon.per_customer_limit !== null) {
      const limit = Number(coupon.per_customer_limit)
      if (couponKey === null && customerId === null) why = MB.coupon_needs_phone
      else {
        const used = (await c.query(
          `select count(*)::int n from coupon_redemptions where business_id = $1 and coupon_id = $2
             and (($3::text is not null and customer_key = $3) or ($4::bigint is not null and customer_id = $4))
             and ($5::timestamp is null or redeemed_at >= $5::timestamp or reserved_until is not null)
             and (order_id is not null or reserved_until > ${NOW})`,
          [coupon.business_id, coupon.id, couponKey, customerId, coupon.per_customer_since])).rows[0].n
        if (used >= limit) why = fill(MB.coupon_customer_limit, { n: limit })
      }
    }
    if (why !== null) throw one('coupon_code', why)
  }

  // ── لغة رسائل العميل ──
  if (customer && customer.language === null) {
    if (input.customer_language === null) throw one('customer_language', MB.language)
    await c.query(`update customers set language = $2, updated_at = ${STAMP} where id = $1`, [customer.id, input.customer_language])
    customer.language = input.customer_language
  }

  // ── resolveRedemption: ما وافق عليه الكاشير أو لا شيء ──
  const rules: Rules = rulesFrom(settings, B.LOYALTY_DEFAULTS, !!shop?.loyalty_allowed)
  const redemptionChanged = async () => {
    const balance = Number((await c.query('select points from customers where id = $1 and business_id = $2', [customer.id, bid])).rows[0]?.points ?? 0)
    const offer = quote(rules, balance, redeemBase, couponDiscount, null)
    const msg = offer.points > 0
      ? fill(MB.redeem_changed, { balance, discount: amount3(offer.discount) + ' ' + M.symbol, points: offer.points })
      : fill(MB.redeem_none, { balance })
    return new Invalid({ redeem_points: [msg] }, { loyalty: {
      balance, points: offer.points, discount: new PhpFloat(offer.discount), reason: offer.reason,
      settings: {
        loyaltyEnabled: rules.on, redeemEnabled: rules.redeem, redeemMaxPct: rules.max_pct === null ? null : new PhpFloat(rules.max_pct), redeemMaxAmount: rules.max_amount === null ? null : new PhpFloat(rules.max_amount),
        earnRate: new PhpFloat(rules.earn_rate), redeemMin: rules.min_points, redeemMode: rules.mode, redeemPoints: rules.points, redeemValue: new PhpFloat(rules.value),
        redeemPercent: new PhpFloat(rules.percent), redeemMinInvoice: new PhpFloat(rules.min_invoice),
      },
    } })
  }
  const redeemBase = subtotal
  const redeem = { points: 0, discount: 0 }
  if (customer && input.redeem_points > 0) {
    // بلا مبلغٍ متّفق عليه = بيعة طابورٍ أُرسلت بعد انقطاع (تقدير ثمّ مراجعة) — غير منقولة
    if (input.redeem_discount === null) throw new NotPorted('redemption without an agreed discount (offline replay path)')
    const qt = quote(rules, Number(customer.points), subtotal, couponDiscount, input.redeem_points)
    if (qt.points !== input.redeem_points || Math.abs(qt.discount - round3(input.redeem_discount)) > 0.0005) throw await redemptionChanged()
    redeem.points = input.redeem_points; redeem.discount = qt.discount
  }
  const discount = round3(Math.min(couponDiscount + redeem.discount, subtotal))
  // Laravel يقرّب رسم التوصيل إلى ثلاث خانات منذ #445 (v6.737): round((float) $data['delivery_fee'], 3)
  const delivery = round3(f(input.delivery_fee))
  const gross = subtotal

  // ── الضريبة: Vat::enabled/rate/inclusive ثمّ SaleLines::taxFor ──
  const business = (await c.query('select * from businesses where id = $1', [bid])).rows[0]
  const vatOn = settings.vat_enabled !== undefined && settings.vat_enabled !== null
    ? String(settings.vat_enabled) === '1'
    : (await c.query('select (created_at is not null and created_at < $2::timestamp) as old from businesses where id = $1', [bid, S.VAT_DEFAULT_OFF_FROM])).rows[0].old
  const inclusive = (settings.tax_mode ?? (await globalSetting(c, 'tax_mode'))) === 'inclusive'
  const defaultRate = vatOn ? Math.max(0, f(settings.vat_rate ?? (await globalSetting(c, 'vat_rate')) ?? 5)) : 0
  let tax = 0
  if (vatOn) {
    const rows = lines.map((l) => ({ net: baisa(l.price) * Math.trunc(l.qty) + baisa(0), rate: l.rate ?? defaultRate }))
    tax = documentTax(rows, baisa(Math.min(discount, subtotal)), inclusive) / 1000
  }
  if (inclusive) subtotal = round3(subtotal - tax)
  const total = round3(subtotal - discount + tax + delivery)

  // ── assertScreenTotal ──
  const screen = input.expected_total !== null
  let shown: number
  if (screen) shown = round3(f(input.expected_total))
  else {
    // SaleLines::legacyTotal — ما كانت تحسبه شاشةٌ لا ترسل مجموعها
    let t = 0
    if (vatOn && gross > 0) {
      for (const l of lines) {
        const net = l.price * l.qty + 0
        const taxable = net - discount * (net / gross)
        const rate = l.rate ?? defaultRate
        t += inclusive ? (taxable * rate) / (100 + rate) : (taxable * rate) / 100
      }
      t = round3(t)
    }
    const sub = inclusive ? round3(gross - t) : gross
    shown = round3(sub - discount + t + delivery)
  }
  if (!(Math.abs(shown - total) < 0.0005)) {
    const words = { total: amount3(total) + ' ' + M.symbol, shown: amount3(shown) + ' ' + M.symbol }
    throw new Invalid({ expected_total: [fill(screen ? M.total_changed : M.screen_old, words)] }, { totals: { total: new PhpFloat(total), shown: new PhpFloat(shown), stale_screen: !screen } })
  }

  // ── البيع الآجل: PaymentMethods::creditAllowedFor + CreditSales::assertAllowed ──
  const isCredit = input.credit
  const paidNow = isCredit ? round3(Math.min(input.paid_now, total)) : total
  const creditAmount = isCredit ? round3(total - paidNow) : 0
  if (isCredit) {
    if ((settings[B.CREDIT_KEY] ?? '1') === '0') throw one('credit', MB.credit_off)
    if (!customer) throw one('customer_id', MB.credit_customer)
    if (!customer.allow_credit_sales) throw one('credit', MB.credit_not_allowed)
    // الإشعارات المدينة (CustomerDebitNote) على فواتير العميل لم تُنقل: عميلٌ له إشعار مدين يُردّ صراحةً
    if ((await c.query('select 1 from customer_debit_notes d join customer_invoices i on i.id = d.customer_invoice_id where i.business_id = $1 and i.customer_id = $2 limit 1', [bid, customer.id])).rowCount) throw new NotPorted('customer has debit notes')
    if (!customer.monthly_billing && total <= 0) throw new NotPorted('credit sale with no total (CustomerInvoices::issue refuses it)')
    if (creditAmount > 0 && customer.credit_limit !== null) {
      // Receivables::customerOutstanding: فواتير العميل الصادرة غير المسدَّدة (outstanding() > 0) + طلباته الآجلة غير المفوتَرة + أرصدة طلباته المدفوعة جزئيًّا
      const open = (await c.query(
        `select i.total, coalesce((select sum(n.amount) from customer_credit_notes n where n.customer_invoice_id = i.id), 0) credited,
                coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
                          where a.customer_invoice_id = i.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> 'مرتجع')), 0) paid
           from customer_invoices i where i.business_id = $1 and i.customer_id = $2 and i.status = 'صادرة' order by i.due_at, i.id`, [bid, customer.id])).rows
      let invoices = 0
      for (const r of open) { const o = round3(Math.max(0, round3(round3(f(r.total) - f(r.credited)) - round3(f(r.paid))))); if (o > 0) invoices += o }
      const unbilled = (await c.query(`select total from orders o where business_id = $1 and payment_status = 'غير مدفوع' and customer_id = $2 and status <> $3
        and not exists (select 1 from customer_invoice_orders x join customer_invoices i on i.id = x.customer_invoice_id where x.order_id = o.id and i.status <> 'ملغاة') order by ordered_at, id`, [bid, customer.id, B.CANCELLED])).rows.reduce((t: number, r: any) => t + f(r.total), 0)
      const balances = round3(f((await c.query(`select sum(balance_due) s from orders where business_id = $1 and payment_status <> 'غير مدفوع' and status <> $3 and balance_due > 0 and customer_id = $2`, [bid, customer.id, B.CANCELLED])).rows[0].s))
      const outstanding = round3(invoices + round3(unbilled + balances))
      const headroom = round3(f(customer.credit_limit) - outstanding)
      if (!(creditAmount <= headroom)) {
        const over = round3(creditAmount - headroom)
        const mayOver = may(user, B.CREDIT_OVERRIDE)
        const reason = String(input.credit_override_reason ?? '')
        if (mayOver && reason.trim() !== '') await logIn('customer', Number(customer.id), 'تجاوز حدَّ ائتمان «' + customer.name + '» بمقدار ' + float14(over) + ' — ' + reason)
        else throw one('credit', fill(mayOver ? MB.credit_over_reason : MB.credit_over, { n: float14(over) }))
      }
    }
  }

  if (coupon) await c.query(`update coupons set used_count = used_count + 1, updated_at = ${STAMP} where id = $1`, [coupon.id])

  // ── وسيلة الدفع ──
  const allowed = Object.entries(S.PAYMENT_KEYS as Record<string, string>).filter(([, key]) => (settings[key] ?? '1') !== '0').map(([label]) => label)
  if (!(allowed.length ? allowed : [S.CASH]).includes(input.payment_method)) throw one('payment_method', M.pay)
  const method = input.payment_method
  const bank = (S.BANK_METHODS as string[]).includes(method)
  if (bank && (await c.query('select 1 from bank_accounts where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('bank accounts present')

  // ── لقطة المستند (Snapshot::capture) — نصُّ JSON كما تكتبه PHP ──
  if ((await c.query('select 1 from currencies where business_id = $1 and is_base limit 1', [bid])).rowCount || ['currency', 'decimals', 'symbol_pos'].some((k) => (settings[k] ?? '') !== '')) throw new NotPorted('non-default currency')
  const get = (k: string) => String(business[k] ?? '').trim()
  const snapshot = phpJson({
    v: S.SNAPSHOT_VERSION,
    seller: { name: get('name'), name_en: get('name_en'), type: get('type'), city: get('city'), address: get('address'), phone: get('phone'), email: get('email') },
    vat: String(settings.vat_number ?? '').trim(), cr: String(settings.cr_number ?? '').trim(),
    currency: { code: S.DEFAULT_CURRENCY.code, symbol: S.DEFAULT_CURRENCY.symbol, rate: new PhpFloat(S.DEFAULT_CURRENCY.rate), is_base: true, decimals: S.DEFAULT_CURRENCY.decimals, before: S.DEFAULT_CURRENCY.before },
    template: S.TEMPLATE,
  })

  // ── رقم الفاتورة (OrderNumbers) ──
  const rawPrefix = String(settings.inv_prefix ?? 'INV-').trim().replaceAll('%', '').replaceAll('_', '').replaceAll('\\', '')
  const prefix = rawPrefix === '' ? 'INV-' : [...rawPrefix].slice(0, 12).join('')
  // Laravel يحسب موضع القطع بـstrlen (بايتات) ويقطع في SQL بالحروف — يختلفان لبادئةٍ غير لاتينيّة؛ لا تُنقل
  if (!/^[\x20-\x7e]+$/.test(prefix)) throw new NotPorted('non-ASCII invoice prefix')
  const start = Math.max(1, Math.trunc(f(settings.inv_start ?? 1)))
  const last = (await c.query(`select number from orders where business_id = $1 and number like $2 order by nullif(regexp_replace(substring(number from ${prefix.length + 1}), '\\D', '', 'g'), '')::bigint desc limit 1`, [bid, prefix + '%'])).rows[0]?.number
  const lastN = last ? Number.parseInt(String(last).slice(prefix.length), 10) || 0 : Math.max(0, start - 1)
  const number = prefix + String(lastN + 1).padStart(6, '0')

  const customerName: string = customer?.name ?? input.customer ?? 'عميل نقدي'
  const order = (await c.query(
    `insert into orders (number, document_snapshot, business_id, client_uuid, customer_name, customer_name_en, customer_id, employee_name, user_id, sent_by_user_id, till_ticket_id, attribution,
       branch_id, branch, pos_device_id, channel, bank_account_id, payment_method, payment_status, subtotal, discount, coupon_code, coupon_discount, tax, delivery_fee, total, ordered_at, status, left_shop_at, vat_rounding, updated_at, created_at)
     values ($1,$2::json,$3,$4,$21,$22,$23,$5,$6,$6,null,$7,$8,$9,null,$10,null,$11,$24,$12::numeric,$13::numeric,$14,$15::numeric,$16::numeric,$17::numeric,$18::numeric,${STAMP},$19,${STAMP},$20,${STAMP},${STAMP})
     returning id, ordered_at::text as ordered_at`,
    [number, snapshot, bid, input.client_uuid, user.name, user.id, S.TILL_LIVE, branchId, branchName, S.CHANNEL_POS, method,
      sql(subtotal), sql(discount), coupon ? coupon.code : null, sql(couponDiscount), sql(tax), sql(delivery), sql(total), S.COMPLETED, S.VAT_RULE,
      customerName, customer?.name_en ?? null, customerId, isCredit ? 'غير مدفوع' : 'مدفوع']
  )).rows[0]
  const orderId = Number(order.id)

  // ── CouponLimits::record ──
  if (coupon && (couponKey !== null || customerId !== null)) {
    await c.query(
      `insert into coupon_redemptions (business_id, coupon_id, order_id, store_payment_intent_id, customer_id, customer_key, reserved_until, redeemed_at, created_at, updated_at)
       values ($1,$2,$3,null,$4,$5,null,${STAMP},${STAMP},${STAMP}) on conflict do nothing`,
      [coupon.business_id, coupon.id, orderId, customerId, couponKey ?? 'customer:' + customerId])
  }

  for (const l of lines) {
    await c.query(
      `insert into order_items (order_id, product_id, name, price, cost, quantity, note, total, addons_total, updated_at, created_at)
       values ($1,$2,$3,$4::numeric,$5::numeric,$6,$7,$8::numeric,0,${STAMP},${STAMP})`,
      [orderId, l.product.id, l.name, sql(l.price), sql(l.cost), l.qty, l.note, sql(round3(l.price * l.qty))]
    )
  }

  // ── StockLedger::move — بترتيب معرّف الصنف ──
  for (const pid of [...needed.keys()].sort((a, b) => a - b)) {
    const delta = -(needed.get(pid) as number)
    const p = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, pid])).rows[0]
    if (!p || !(p.tracks_stock ?? true)) continue
    // BranchStock::ensureAllocated: أوّل حركةٍ لصنفٍ لم يُوزَّع تضع رصيده كلّه في أوّل فروع المتجر
    if (!(await c.query('select 1 from branch_stocks where product_id = $1 limit 1', [pid])).rowCount) {
      const main = (await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
      if (main) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, main, pid, p.quantity])
    }
    await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [pid, delta])
    if (branchId) {
      const moved = await c.query(`update branch_stocks set quantity = quantity + $3, updated_at = ${STAMP} where branch_id = $1 and product_id = $2`, [branchId, pid, delta])
      if (!moved.rowCount) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, branchId, pid, delta])
    }
    await c.query(
      `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, updated_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,null,${STAMP},${STAMP})`,
      [bid, branchId, pid, p.name, p.sku, S.STOCK_SALE, String(delta), user.name]
    )
  }

  // ── الحركة الماليّة: المبلغ كما يقرؤه Laravel من الطلب (decimal:3) ──
  await c.query(
    `insert into transactions (business_id, order_id, reference, description, kind, method, bank_account_id, type, amount, tax_amount, employee_name, occurred_at, updated_at, created_at)
     values ($1,$2,$3,$9,'sale',$4,null,'دخل',$5::numeric,$6::numeric,$7,$8::timestamp,${STAMP},${STAMP})`,
    [bid, orderId, number, method, sql(dec3(total)), sql(dec3(tax)), user.name, order.ordered_at, 'مبيعات نقطة البيع — ' + customerName]
  )

  // ── recordLoyalty: خصم ما استُبدل ثمّ اكتساب نقاط البيعة ──
  const loyalty: { earned: number; redeemed: number; balance: number | null } = { earned: 0, redeemed: 0, balance: null }
  if (customer && rules.on) {
    let local = Number(customer.points)
    if (redeem.points > 0) {
      const taken = await c.query(`update customers set points = points - $3, updated_at = ${STAMP} where id = $1 and business_id = $2 and points >= $3 returning points`, [customer.id, bid, redeem.points])
      if (!taken.rowCount) throw await redemptionChanged()
      local = Number(taken.rows[0].points)
      await c.query(`insert into point_transactions (business_id, customer_id, type, points, balance_after, note, order_id, updated_at, created_at) values ($1,$2,'redeem',$3,$4,$5,$6,${STAMP},${STAMP})`,
        [bid, customer.id, -Math.abs(redeem.points), local, [...('استبدال عند البيع — فاتورة ' + number)].slice(0, 250).join(''), orderId])
      loyalty.redeemed = redeem.points
    }
    if (rules.earn_rate > 0) {
      const earned = Math.floor(dec3(total) * rules.earn_rate)
      if (earned > 0) {
        await c.query(`update customers set points = points + $2, updated_at = ${STAMP} where id = $1`, [customer.id, earned])
        local += earned
        await c.query(`insert into point_transactions (business_id, customer_id, order_id, type, points, balance_after, note, updated_at, created_at) values ($1,$2,$3,'earn',$4,$5,$6,${STAMP},${STAMP})`,
          [bid, customer.id, orderId, Math.abs(earned), local, 'اكتساب من الشراء — فاتورة ' + number])
        loyalty.earned = earned
      }
    }
    // TillRedemption::atSale — أساس الاستبدال يُثبَّت على الفاتورة يوم البيع
    const loyaltyDiscount = loyalty.redeemed > 0 ? round3(Math.max(0, dec3(discount) - dec3(couponDiscount))) : 0
    const basis = loyalty.redeemed > 0 ? `{"points":${loyalty.redeemed},"discount_baisa":${baisa(loyaltyDiscount)},"gross_baisa":${baisa(redeemBase)}}` : null
    await c.query(`update orders set points_earned = $2, redeemed_points = $3, loyalty_basis = $4::json, updated_at = ${STAMP} where id = $1`, [orderId, loyalty.earned, loyalty.redeemed, basis])
    loyalty.balance = Number((await c.query('select points from customers where id = $1', [customer.id])).rows[0].points)
  }

  // ── Books::recordSale — في نقطة حفظ: رفضُ الدفتر لا يُسقط البيعة ──
  let refusedEntry: string | null = null
  const net = round3(dec3(subtotal) - dec3(discount) + dec3(delivery))
  const taxB = round3(dec3(tax)); const totalB = round3(dec3(total))
  const cost = round3(lines.reduce((s, l) => s + l.cost * Math.trunc(l.qty), 0))
  if (!(totalB <= 0 && cost <= 0)) {
    const debit = isCredit ? 'receivable' : (S.CASH_WORDS as string[]).includes(method) ? 'cash' : 'bank'
    const paid = isCredit ? totalB : round3(Math.max(0, totalB - 0 - 0))
    await c.query('savepoint books')
    try {
      if (totalB > 0 || paid > 0) {
        const entry: { account: string; debit?: number; credit?: number }[] = []
        if (paid > 0) entry.push({ account: debit, debit: paid })
        if (net > 0) entry.push({ account: 'sales', credit: net })
        if (taxB > 0) entry.push({ account: 'tax_payable', credit: taxB })
        await post(c, bid, S.MESSAGES[locale].sale_entry + number, entry, order.ordered_at, S.SALE, branchId, Number(user.id), orderId)
      }
      const charged = round3(round3(Math.max(0, cost)))
      if (charged > 0) await post(c, bid, S.MESSAGES[locale].cost_entry + number, [{ account: 'cogs', debit: charged }, { account: 'inventory', credit: charged }], order.ordered_at, S.SALE_COST, branchId, Number(user.id), orderId)
      await c.query('release savepoint books')
    } catch (e) {
      if (!(e instanceof Refused)) throw e
      await c.query('rollback to savepoint books')
      refusedEntry = e.message
      // Laravel يكتب سطر «تعذّر ترحيل» ساعةَ الرفض — قبل فاتورة العميل وسند الدفع
      await logIn('order', orderId, 'تعذّر ترحيل قيد البيع ' + number + ': ' + e.message)
    }
  }
  // ── بيعٌ آجل لعميلٍ بلا فوترةٍ شهريّة: فاتورة عميلٍ تحمل الطلب (CustomerInvoices::fromOrder + issue) ──
  let invoiceId: number | null = null
  if (isCredit && !customer.monthly_billing) {
    invoiceId = await issueInvoiceForOrder(c, { bid, user, customer, orderId, lines, vatOn, inclusive, defaultRate, snapshot, dueAt: input.due_at, logIn })
  }
  // ── الجزء المدفوع الآن: CustomerPayments::record — بلا تخصيص لعميل الفوترة الشهريّة، وعلى فاتورته لغيره ──
  if (isCredit && paidNow > 0) {
    const R = B.RECEIPT
    const amount = round3(paidNow)
    const asked = method === R.TRANSFER ? 'تحويل' : method
    const payMethod = [...(R.METHODS as string[]), R.PAYMOB].includes(asked) ? asked : 'نقدي'
    if (payMethod === R.CHEQUE || payMethod === R.PAYMOB) throw new NotPorted('collection by cheque or Paymob')
    const side = payMethod === 'نقدي' ? 'cash' : 'bank'
    if (side === 'bank' && (await c.query('select 1 from bank_accounts where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('bank accounts present')
    const lastR = (await c.query(`select number from customer_payments where business_id = $1 and number like 'RCPT-%' order by id desc limit 1`, [bid])).rows[0]?.number
    const receipt = 'RCPT-' + String(lastR ? (Number.parseInt(String(lastR).slice(5), 10) || 0) + 1 : 1).padStart(6, '0')
    const pay = (await c.query(
      `insert into customer_payments (business_id, customer_id, request_key, request_fingerprint, request_signature, number, amount, method, bank_account_id, occurred_at, external_reference, notes, created_by, cheque_status, cheque_due_at, updated_at, created_at)
       values ($1,$2,null,null,null,$3,$4::numeric,$5,null,(now() at time zone '${K.APP_TZ}')::date,null,null,$6,null,null,${STAMP},${STAMP}) returning id, occurred_at::text as occurred_at`,
      [bid, customer.id, receipt, sql(amount), payMethod, user.id])).rows[0]
    // CustomerPayments::allocate: المبلغ المطلوب = min(المدفوع، المتبقّي على الفاتورة، ما بقي من السند) — والفاتورة جديدة فمتبقّيها مجموعها
    if (invoiceId !== null) await c.query(`insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount, created_at, updated_at) values ($1,$2,$3::numeric,${STAMP},${STAMP})`, [pay.id, invoiceId, sql(amount)])
    await post(c, bid, MB.receipt_entry + receipt, [{ account: side, debit: amount }, { account: 'receivable', credit: amount }], pay.occurred_at, R.SOURCE, null, Number(user.id), Number(pay.id), R.SOURCEABLE)
    await logIn('customer_payment', Number(pay.id), 'سجّل تحصيلًا ' + receipt + ' من ' + customer.name + ' بمبلغ ' + float14(amount), 'created', 'plus-circle', 'success')
  }
  return { duplicate: false, orderId, invoice: number, total: dec3(total), refusedEntry, loyalty }
}

/** json_encode بخيارات PHP الافتراضيّة: غير اللاتينيّ \uXXXX، والشرطة المائلة \/، والـfloat الصحيح بـ«.0» */
export function phpJson(v: any): string {
  if (v instanceof PhpFloat) return String(v.v)
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u0080-\uffff]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'))
  if (typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(phpJson).join(',') + ']'
  return '{' + Object.entries(v).map(([k, x]) => phpJson(k) + ':' + phpJson(x)).join(',') + '}'
}
