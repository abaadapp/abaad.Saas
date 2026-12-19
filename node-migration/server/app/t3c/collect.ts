/**
 * T3C — تحصيلٌ لاحقٌ على فاتورة عميل من شاشة الذمم، منقولًا من Laravel:
 *   POST /admin/customer-payments ← CustomerInvoiceController::pay، CustomerPayments::record/write/allocate/post،
 *   CollectionRows::record (لا تكتب شيئًا لفاتورةٍ تحمل طلبًا)، والتحقّق من التكرار (المفتاح والبصمة والتوقيع).
 *
 * المنقول: نقد وبطاقة وتحويل بلا حسابٍ بنكيّ، تخصيصٌ على فاتورةٍ بعينها (مع «اترك الزائد رصيدًا») أو توزيعٌ تلقائيّ على أقدم الفواتير استحقاقًا،
 *   رفض التحصيل أكثر من المتبقّي، مفتاح الطلب (request_key) وبصمته والردّ المتكرّر، توقيع «تحصيلٌ مطابق قبل قليل» (409 → خطأ duplicate)،
 *   قيد التحصيل، سجلّ النشاط، وفرع المستخدم المقيَّد.
 * غير المنقول (501 بلا كتابة): الشيك وPaymob، الحسابات البنكيّة، فاتورةٌ لا تحمل طلبًا (تكتب حركةً في transactions)، إشعارٌ مدين على الفاتورة،
 *   فاتورةٌ فيها بوتيك أو تجهيزٌ بعد السداد، فترةٌ مقفلة، وتاريخ occurred_at بغير صيغة YYYY-MM-DD.
 */
import { createHash } from 'node:crypto'
import { K } from '../t4/env.js'
import { float14, round3, baisa } from '../t3/money.js'
import { B, NotPorted, post, Refused, STAMP, type Q } from '../t3/sale.js'
import { S } from '../t3/sale.js'

/** CollectionRefused وRuntimeException: كلاهما يصير خطأً على حقل amount */
export class Rejected extends Error {}
/** CollectionLooksRepeated → 409 → خطأ على duplicate */
export class LooksRepeated extends Error {}
/** ValidationException على حقلٍ بعينه */
export class FieldError extends Error { constructor(public key: string, msg: string) { super(msg) } }

const f = (v: any): number => { if (v === null || v === undefined) return 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
const fill = (t: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, String(v)), t)

/** json_encode(…, JSON_UNESCAPED_UNICODE) كما تكتبه PHP لما يحتاجه fingerprint وsignature */
function phpJson(v: any): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16))
  if (typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(phpJson).join(',') + ']'
  const e = Object.entries(v)
  return e.length === 0 ? '[]' : '{' + e.map(([k, x]) => phpJson(k) + ':' + phpJson(x)).join(',') + '}'
}

export type CollectInput = {
  customer_id: number; amount: number; method: string; bank_account_id: number | null; occurred_at: string | null; cheque_due_at: string | null
  external_reference: string | null; notes: string | null; customer_invoice_id: number | null; request_key: string; leave_excess: boolean; confirm_new: boolean
}

/** بصمة الطلب كما يكتبها record() — لفحص السابقة قبل المعاملة */
export function fingerprintOf(bid: number, customer: any, input: CollectInput, userId: number) {
  const explicit: Record<number, number> = input.customer_invoice_id ? { [input.customer_invoice_id]: input.amount } : {}
  return fingerprint(bid, Number(customer.id), round3(input.amount), input.method, input, explicit, input.customer_invoice_id !== null && input.leave_excess, Number(userId), input.confirm_new)
}

export type Collected = { replayed: boolean; number: string; paymentId: number; spread: string; left: number }

const trimText = (v: string | null) => (v ?? '').trim()

function fingerprint(bid: number, customerId: number, amount: number, method: string, input: CollectInput, allocations: Record<number, number>, leaveExcess: boolean, userId: number, confirmedNew: boolean) {
  const spread: Record<number, number> = {}
  for (const k of Object.keys(allocations).map(Number).sort((a, b) => a - b)) spread[k] = baisa(allocations[k])
  return createHash('sha256').update(phpJson({
    business: bid, customer: customerId, amount: baisa(amount), method, bank_account: input.bank_account_id !== null ? Number(input.bank_account_id) : null,
    occurred_at: trimText(input.occurred_at), cheque_due_at: trimText(input.cheque_due_at), external_reference: trimText(input.external_reference), notes: trimText(input.notes),
    invoices: spread, auto: true, leave_excess: leaveExcess, user: userId, confirmed_new: confirmedNew,
  })).digest('hex')
}
function signature(bid: number, customerId: number, amount: number, method: string, allocations: Record<number, number>) {
  return createHash('sha256').update(phpJson({ business: bid, customer: customerId, invoices: Object.keys(allocations).map(Number).sort((a, b) => a - b), amount: baisa(amount), method })).digest('hex')
}

/** CustomerPayments::written — سابقة بالمفتاح نفسه */
export async function written(c: Q, bid: number, key: string, fp: string, userId: number, M: Record<string, string>) {
  const p = (await c.query('select id, number, created_by, request_fingerprint from customer_payments where business_id = $1 and request_key = $2 limit 1', [bid, key])).rows[0]
  if (!p) return null
  if (p.created_by !== null && Number(p.created_by) !== Number(userId)) throw new Rejected(M.key_user)
  if (p.request_fingerprint !== null && String(p.request_fingerprint).trim() !== fp) throw new Rejected(M.key_details)
  return p
}

async function spreadOf(c: Q, paymentId: number) {
  const rows = (await c.query('select i.number, a.amount::text amount from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id where a.customer_payment_id = $1 order by a.id', [paymentId])).rows
  return rows.map((r: any) => r.number + ': ' + r.amount).join('، ')
}
async function unallocated(c: Q, paymentId: number) {
  const r = (await c.query('select p.amount, coalesce((select sum(a.amount) from customer_payment_allocations a where a.customer_payment_id = p.id), 0) alloc from customer_payments p where p.id = $1', [paymentId])).rows[0]
  return round3(f(r.amount) - round3(f(r.alloc)))
}
export async function resultOf(c: Q, paymentId: number, number: string, replayed: boolean): Promise<Collected> {
  return { replayed, number, paymentId, spread: await spreadOf(c, paymentId), left: await unallocated(c, paymentId) }
}

/** CustomerInvoice::outstanding() لفاتورةٍ مقفولة */
async function outstandingOf(c: Q, invoiceId: number) {
  const r = (await c.query(
    `select i.total,
       coalesce((select sum(n.amount) from customer_credit_notes n where n.customer_invoice_id = i.id), 0) credited,
       coalesce((select sum(d.amount) from customer_debit_notes d where d.customer_invoice_id = i.id), 0) debited,
       (select count(*)::int from customer_debit_notes d where d.customer_invoice_id = i.id) debit_rows,
       coalesce((select sum(a.amount) from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
                 where a.customer_invoice_id = i.id and p.cancelled_at is null and (p.cheque_status is null or p.cheque_status <> 'مرتجع')), 0) paid
     from customer_invoices i where i.id = $1`, [invoiceId])).rows[0]
  if (r.debit_rows > 0) throw new NotPorted('invoice has debit notes')
  const effective = round3(f(r.total) + round3(f(r.debited)) - round3(f(r.credited)))
  return round3(Math.max(0, effective - round3(f(r.paid))))
}

/** CustomerPayments::record + write + allocate + post — تُنادى داخل معاملةٍ يملكها المستدعي */
export async function writePayment(c: Q, user: any, customer: any, input: CollectInput, M: Record<string, string>, locale: string,
  logIn: (...a: any[]) => Promise<any>): Promise<Collected> {
  const bid = Number(user.business_id); const userId = Number(user.id)
  const amount = round3(input.amount)
  const method = input.method
  const explicit: Record<number, number> = input.customer_invoice_id ? { [input.customer_invoice_id]: input.amount } : {}
  const hasExplicit = input.customer_invoice_id !== null
  const exact = hasExplicit
  const leaveExcess = hasExplicit && input.leave_excess
  const confirmedNew = input.confirm_new
  const fp = fingerprint(bid, Number(customer.id), amount, method, input, Object.fromEntries(Object.entries(explicit).map(([k, v]) => [k, v])), leaveExcess, userId, confirmedNew)
  const sig = signature(bid, Number(customer.id), amount, method, explicit)
  const askIfRepeated = !confirmedNew

  // Business ثمّ العميل بقفلٍ — كما في write() حين يُسأل عن التكرار
  if (askIfRepeated) {
    await c.query('select id from businesses where id = $1 for update', [bid])
    await c.query('select id from customers where id = $1 and business_id = $2 for update', [customer.id, bid])
  }
  const payMethod = method
  const side = payMethod === 'نقدي' ? 'cash' : 'bank'
  if (side === 'bank' && (await c.query('select 1 from bank_accounts where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('bank accounts present')
  if ((await c.query(`select 1 from settings where business_id = $1 and key = any($2) and value is not null and value <> '' limit 1`, [bid, [S.CLOSED_SETTING, 'vat_filed_through']])).rowCount) throw new NotPorted('closed period set')

  // رقم السند (nextNumber): قفل المتجر ثمّ آخر RCPT بالمعرّف
  await c.query('select id from businesses where id = $1 for update', [bid])
  const lastR = (await c.query(`select number from customer_payments where business_id = $1 and number like 'RCPT-%' order by id desc limit 1`, [bid])).rows[0]?.number
  const receipt = 'RCPT-' + String(lastR ? (Number.parseInt(String(lastR).slice(5), 10) || 0) + 1 : 1).padStart(6, '0')
  const pay = (await c.query(
    `insert into customer_payments (business_id, customer_id, request_key, request_fingerprint, request_signature, number, amount, method, bank_account_id, occurred_at, external_reference, notes, created_by, cheque_status, cheque_due_at, updated_at, created_at)
     values ($1,$2,$3,$4,$5,$6,$7::numeric,$8,null,coalesce($9::date, (now() at time zone '${K.APP_TZ}')::date),$10,$11,$12,null,null,${STAMP},${STAMP}) returning id, occurred_at::text as occurred_at`,
    [bid, customer.id, input.request_key.slice(0, 64), fp, sig, receipt, String(amount), payMethod, input.occurred_at, input.external_reference, input.notes, userId])).rows[0]
  const paymentId = Number(pay.id)

  // ── allocate ──
  let left = amount
  const ids: number[] = hasExplicit ? Object.keys(explicit).map(Number)
    : (await c.query(`select id from customer_invoices where business_id = $1 and customer_id = $2 and status = 'صادرة' order by due_at, id`, [bid, customer.id])).rows.map((r: any) => Number(r.id))
  const touched: number[] = []
  for (const invoiceId of ids) {
    if (left <= 0) break
    const inv = (await c.query('select id, number, status, customer_id from customer_invoices where business_id = $1 and id = $2 for update', [bid, invoiceId])).rows[0]
    if (!inv || inv.status !== 'صادرة') {
      if (exact) throw new Rejected(inv ? fill(M.not_issued, { n: inv.number || inv.id }) : M.not_yours)
      continue
    }
    if (Number(inv.customer_id) !== Number(customer.id)) throw new Rejected(fill(M.not_customer, { n: inv.number }))
    const outstanding = await outstandingOf(c, invoiceId)
    const wanted = hasExplicit ? round3(f(explicit[invoiceId])) : outstanding
    if (leaveExcess && outstanding <= 0.0005) throw new Rejected(fill(M.paid_leave, { n: inv.number }))
    if (exact && !leaveExcess && wanted > outstanding + 0.0005) {
      throw new Rejected(outstanding <= 0.0005 ? fill(M.paid_full, { n: inv.number }) : fill(M.left_only, { n: inv.number, left: outstanding.toFixed(3).replace(/\B(?=(\d{3})+(?!\d))/g, ',') }))
    }
    const share = round3(Math.min(wanted, outstanding, left))
    if (share <= 0) continue
    // فاتورةٌ لا تحمل طلبًا تكتب CollectionRows::record حركةً في transactions — لم تُنقل
    if (!(await c.query('select 1 from customer_invoice_orders where customer_invoice_id = $1 limit 1', [invoiceId])).rowCount) throw new NotPorted('invoice carries no order (a transactions row would be written)')
    if ((await c.query('select 1 from customer_invoice_preparations where customer_invoice_id = $1 limit 1', [invoiceId])).rowCount) throw new NotPorted('invoice has a preparation')
    if ((await c.query(`select 1 from boutique_invoice_lines where customer_invoice_id = $1 limit 1`, [invoiceId])).rowCount
      || (await c.query(`select 1 from order_items oi join customer_invoice_orders o on o.order_id = oi.order_id where o.customer_invoice_id = $1 and oi.boutique_policy is not null limit 1`, [invoiceId])).rowCount
      || (await c.query(`select 1 from boutique_component_dues d join customer_invoice_orders o on o.order_id = d.order_id where o.customer_invoice_id = $1 limit 1`, [invoiceId])).rowCount) throw new NotPorted('invoice has boutique lines')
    await c.query(`insert into customer_payment_allocations (customer_payment_id, customer_invoice_id, amount, created_at, updated_at) values ($1,$2,$3::numeric,${STAMP},${STAMP})`, [paymentId, invoiceId, String(share)])
    left = round3(left - share)
    touched.push(invoiceId)
  }

  // CustomerPayments::repeated — تحصيلٌ مطابق خلال عشر دقائق
  if (askIfRepeated) {
    const earlier = (await c.query(
      `select p.number, p.created_by, p.created_at::text created_at from customer_payments p where p.business_id = $1 and p.customer_id = $2 and p.request_signature = $3 and p.id <> $4 and p.cancelled_at is null
         and (p.cheque_status is null or p.cheque_status <> 'مرتجع') and p.created_at >= (now() at time zone '${K.APP_TZ}') - interval '600 seconds' order by p.id desc limit 1`, [bid, customer.id, sig, paymentId])).rows[0]
    if (earlier) {
      const who = earlier.created_by ? (await c.query('select name from users where id = $1', [earlier.created_by])).rows[0]?.name ?? M.user : M.user
      throw new LooksRepeated(fill(M.repeat, { n: earlier.number, time: String(earlier.created_at).slice(11, 16), who }))
    }
  }

  // post: مدين النقد أو البنك ودائن الذمم
  await post(c, bid, B.MESSAGES[locale === 'en' ? 'en' : 'ar'].receipt_entry + receipt, [{ account: side, debit: amount }, { account: 'receivable', credit: amount }], pay.occurred_at, B.RECEIPT.SOURCE, null, userId, paymentId, B.RECEIPT.SOURCEABLE)
  await logIn('customer_payment', paymentId, 'سجّل تحصيلًا ' + receipt + ' من ' + customer.name + ' بمبلغ ' + float14(amount), 'created', 'plus-circle', 'success')
  return resultOf(c, paymentId, receipt, false)
}

export { Refused }
