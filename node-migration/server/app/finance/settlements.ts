/** C7 — شاشةُ روابط الدفع وتسوياتُ Paymob وفواتيرُ العميل المفتوحة: Admin\Finance\PaymentLinkController بلا إنشاء الرابط وإلغائه (عميلُ Paymob عند C6) */
import { enabled as vatOn } from '../invoices/vat.js'
import * as rules from '../core/validation/generated/admin_finance_payment_link_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { trim } from '../core/validation/php.js'
import { num, type Row } from '../console/ctx.js'
import { Abort, type Reply } from '../settings/http.js'
import { amount3, round3 } from '../t3/money.js'
import { stamp } from '../console/clock.js'
import { carbon, today } from './support/dates.js'
import { PAYMOB_SETTLE } from './constants.js'
import { findOrFail, given, id, query, runtimeMessage, toast, type F } from './core.js'
import { displayName } from './support/bank.js'
import * as Links from './support/payment_links.js'
import { column, thirdShape, enabled, FEE_TAX, LOG, register, SETTLE } from './support/paymob_refunds.js'
import { check, payments, position } from './support/paymob_position.js'
import * as S from './support/paymob_settlements.js'
import { openInvoices } from './support/receivables.js'

/** ما رُفض يُردّ على حقل المدفوعات */
async function onItems<A>(f: F, step: () => Promise<A>): Promise<A> {
  try {
    return await step()
  } catch (e) {
    throw ValidationException.withMessages({ items: runtimeMessage(e, f.t) }, f.c.locale)
  }
}
/** وما رُفض في زرٍّ يُقال بتنبيه */
async function orToast(f: F, step: () => Promise<Reply>): Promise<Reply> {
  try {
    return await step()
  } catch (e) {
    return toast(runtimeMessage(e, f.t), 'danger')
  }
}
/** قواعدُ التسوية وفيها استرجاع: سطرٌ اسمه refund، وصافٍ يكون صفرًا أو سالبًا، وضريبةُ رسومٍ بفاتورتها */
function wider(f: F, set: ReturnType<typeof rules.settle>): ReturnType<typeof rules.settle> {
  if (!enabled(SETTLE, f.bid)) return set
  const has = (k: string) => k in (set.rules as Record<string, unknown>)
  const items = has('items.*') ? { 'items.*': ['required', 'string', 'regex:/^(intent|link|refund):[0-9]+$/'] } : {}
  const money = has('net') ? { fee: ['required', 'numeric'], net: ['required', 'numeric'], fee_tax: ['nullable', 'numeric', 'min:0'], fee_invoice: ['nullable', 'string', 'max:80'], fee_returned: ['nullable', 'numeric', 'min:0'], fee_invoice_date: ['nullable', 'date', 'before_or_equal:today'], fee_tax_deductible: ['nullable', 'boolean'] } : {}
  return { ...set, rules: { ...(set.rules as Record<string, unknown>), ...items, ...money } as typeof set.rules }
}
const own = (f: F) => findOrFail(f, 'PaymobSettlement', id(f))

export async function links(f: F): Promise<Reply> {
  const { x, bid } = f
  const asked = query(f, 'status') ?? ''
  const status = Links.STATUSES.includes(asked) ? asked : null
  const panel = await Links.links(f, status)
  const counts = await x.q(`select status, count(*) as n from customer_payment_links where business_id = $1 and status != 'failed' group by status`, [bid])
  const page = await S.candidatesPage(f)
  const clearing = await S.clearing(f)
  return {
    page: 'Admin/Finance/PaymentLinks',
    props: {
      ...panel,
      status,
      counts: counts.length ? Object.fromEntries(counts.map((r) => [r.status, Number(r.n)])) : [],
      customers: (await x.q('select id, name, phone from customers where business_id = $1 and deleted_at is null order by name asc limit 1000', [bid])).map((c) => ({ value: String(c.id), label: trim(c.name + (given(c.phone) ? ' — ' + c.phone : '')) })),
      clearing,
      // سجلُّ الاسترجاعات وسببُ الرصيد: لمن فُتح له وحدَه، وإلّا فالصفحةُ كما كانت
      ...(enabled(LOG, bid) ? { position: await position(f, clearing), may_fee_tax: enabled(FEE_TAX, bid) && (await vatOn(x, bid)) } : {}),
      payouts: page.rows,
      payouts_next: page.next,
      payouts_waiting: await S.waiting(f),
      payouts_chunk: S.CHUNK,
      payouts_paused: S.paused(),
      may_settle: f.may(PAYMOB_SETTLE),
      settlements: await S.panel(f),
      bankAccounts: (await x.q('select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id asc', [bid])).map((a) => ({ value: String(a.id), label: displayName(x, a) })),
    },
  }
}
export async function candidates(f: F): Promise<Reply> {
  const page = await S.candidatesPage(f, query(f, 'after') || null)
  return { json: { payouts: page.rows, next: page.next } }
}
export async function invoices(f: F): Promise<Reply> {
  if (!f.r.filled('customer_id')) return { json: [] }
  const customer = await findOrFail(f, 'Customer', String(Math.trunc(num(query(f, 'customer_id')))))
  return { json: (await openInvoices(f.x, f.bid, customer.id)).map((i) => ({ value: String(i.id), label: i.number, outstanding: i.outstanding })) }
}
export async function store(f: F): Promise<Reply> {
  const data = await f.r.validateSet(wider(f, rules.settle()))
  const s = await onItems(f, () => S.record(f, data))
  return s.status === S.HELD ? toast(f.t('حُفظت التسوية ولم تُرحَّل — في مدفوعاتها ما يحتاج مراجعة'), 'warning') : toast(f.t('سُجّلت تسوية Paymob'))
}
export async function retry(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(f, async () => ((await S.retry(f, key)).status === S.POSTED ? toast(f.t('رُحّلت التسوية')) : toast(f.t('ما زالت التسوية معلّقة — انظر السبب'), 'warning')))
}
export async function cancel(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(f, async () => {
    await S.cancel(f, key)
    return toast(f.t('أُلغيت التسوية المعلّقة'))
  })
}
const draftJson = async (f: F, s: Row) => ({
  id: s.id,
  status: s.status,
  count: await f.x.count('select count(*) as n from paymob_settlement_items where paymob_settlement_id = $1', [s.id]),
  gross: num(s.gross),
})
export async function openDraft(f: F): Promise<Reply> {
  const data = await f.r.validateSet(wider(f, rules.openSettlementDraft()))
  return { json: await draftJson(f, await onItems(f, () => S.openDraft(f, data))), status: 201 }
}
export async function addToDraft(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  const data = await f.r.validateSet(wider(f, rules.draftItems()))
  return { json: await draftJson(f, await onItems(f, () => S.addToDraft(f, key, data.items))) }
}
export async function addWaiting(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  const data = await f.r.validateSet(rules.addWaitingToSettlementDraft())
  const step = await onItems(f, () => S.addWaitingToDraft(f, key, data.through))
  return { json: { ...(await draftJson(f, step.draft)), added: step.added, remaining: step.remaining } }
}
export async function removeFromDraft(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  const data = await f.r.validateSet(wider(f, rules.draftItems()))
  return { json: await draftJson(f, await onItems(f, () => S.removeFromDraft(f, key, data.items))) }
}
export async function dropUnsure(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(f, async () => {
    await S.dropUnsureFromDraft(f, key)
    return toast(f.t('أُخرجت المدفوعات غير المؤكّدة من التحويل — تعود لتنتظر'))
  })
}
export async function postDraft(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(f, async () => ((await S.postDraft(f, key)).status === S.POSTED ? toast(f.t('سُجّلت تسوية Paymob')) : toast(f.t('لم يُرحَّل التحويل — بقي مسوّدة، انظر السبب'), 'warning')))
}
export async function attribute(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  const data = await f.r.validateSet(wider(f, rules.attributeSettlement()))
  await onItems(f, () => S.attribute(f, key, data.items, data.note))
  return toast(f.t('حُدّد ما حمله التحويل القديم'))
}
export async function unattribute(f: F): Promise<Reply> {
  const { id: key } = await findOrFail(f, 'PaymobSettlementItem', id(f))
  return orToast(f, async () => {
    await S.unattribute(f, key)
    return toast(f.t('تُرك التحديد — عادت المدفوعة إلى المراجعة'))
  })
}

const only = (f: F) => {
  if (!enabled(SETTLE, f.bid)) throw new Abort(404)
}
/**
 * استرجاعٌ في كشف Paymob لم يصل إشعارُه، أو وصل بلا مبلغ: يُكتب برقم عمليّته، فإن وصل الإشعارُ بعدها عُرف به ولم يتكرّر.
 * وما وصل ولا يُعرف أصلُه (رابطٌ دُفع مرّتين) يُقال هنا لأيّ الدفعتين هو.
 */
export async function addRefund(f: F): Promise<Reply> {
  only(f)
  const data = await f.r.validateSet({ rules: { payment: ['required', 'string', 'max:64'], number: ['required', 'string', 'regex:/^[0-9]{1,64}$/'], amount: ['required', 'numeric', 'min:0.001'], refunded_at: ['nullable', 'date'], note: ['nullable', 'string', 'max:255'], second: ['sometimes', 'boolean'] } })
  const amount = round3(num(data.amount)), refuse = (field: string, message: string) => ValidationException.withMessages({ [field]: message }, f.c.locale)
  await f.x.tx(async () => {
    await f.x.q('select id from businesses where id = $1 for update', [f.bid])
    const asked = String(data.payment).trim(), found = (await payments(f)).filter((q) => [q.key, q.number, q.invoice, q.transaction].includes(asked))
    if (!found.length) throw refuse('payment', f.t('مدفوعةٌ ليست من مدفوعات Paymob المقبوضة في متجرك.'))
    if (found.length > 1) throw refuse('payment', f.t('لهذا الرقم أكثر من دفعة — اكتب رقم عملية الدفع الأصلية في Paymob.'))
    const p = found[0]
    await register(f.x, p.type, p.id, 'backfill')
    const had = await f.x.one('select * from paymob_refunds where business_id = $1 and provider_refund_id = $2', [f.bid, data.number])
    if (had && had.kind === 'unsure' && Number(had[column(p.type)]) === p.id) {
      const extra = (await f.x.value(`select meta::jsonb->'extra_transactions'->>0 from customer_payment_links where id = $1`, [p.id])) as string | null
      await f.x.update('paymob_refunds', had, data.second ? { kind: 'other', provider_transaction_id: extra } : { kind: 'refund', provider_transaction_id: p.transaction })
      await f.x.log('updated', `حدّد أصل استرجاع Paymob ${data.number}: ${data.second ? 'الدفعة الثانية' : p.label}`, { subjectId: Number(had.id), subjectType: 'paymob_refund' })
      return
    }
    if (had || String(data.number) === p.transaction) throw refuse('number', f.t('هذا الرقم مسجّلٌ من قبل — لا يُكتب استرجاعٌ مرّتين.'))
    if (round3((p.returned ?? 0) + amount) > p.amount + 0.0005) throw refuse('amount', f.t('مجموع ما رُدّ يزيد على الدفعة (:a).', { a: amount3(p.amount) }))
    const r = await f.x.insert('paymob_refunds', { business_id: f.bid, [column(p.type)]: p.id, provider_refund_id: data.number, provider_transaction_id: p.transaction, kind: 'refund', amount, currency: 'OMR',
      refunded_at: data.refunded_at ? stamp(carbon(data.refunded_at)) : null, source: 'manual', created_by: f.uid, note: data.note || null })
    await f.x.log('created', `أضاف استرجاع Paymob بيده: ${data.number} بمبلغ ${amount3(amount)} من ${p.label}`, { subjectId: Number(r.id), subjectType: 'paymob_refund' })
  })
  return toast(f.t('سُجّل الاسترجاع — عالج طلبه أو فاتورته ثم اختره في التسوية'))
}
/** ما كُتب بيده خطأً ولم تحمله تسوية. وما قالته Paymob لا يُحذف */
export async function removeRefund(f: F): Promise<Reply> {
  only(f)
  await f.x.tx(async () => {
    await f.x.q('select id from businesses where id = $1 for update', [f.bid])
    const r = await f.x.one('select * from paymob_refunds where business_id = $1 and id = $2', [f.bid, id(f)])
    if (!r) throw new Abort(404)
    if (r.source !== 'manual' || (await f.x.has('select 1 from paymob_settlement_items where paymob_refund_id = $1', [r.id]))) throw ValidationException.withMessages({ number: f.t('لا يُحذف إلّا استرجاعٌ كُتب بيده ولم تحمله تسوية.') }, f.c.locale)
    if ((await thirdShape(f.x)) && (await f.x.has('select 1 from paymob_refund_treatments where paymob_refund_id = $1 and undone_at is null', [r.id]))) throw ValidationException.withMessages({ number: f.t('عولج هذا الاسترجاع — تراجع عن معالجته أولًا.') }, f.c.locale)
    await f.x.q('delete from paymob_refunds where id = $1', [r.id])
    await f.x.log('deleted', `حذف استرجاع Paymob كُتب بيده: ${r.provider_refund_id} بمبلغ ${amount3(num(r.amount))}`, { subjectId: Number(r.id), subjectType: 'paymob_refund' })
  })
  return toast(f.t('حُذف الاسترجاع'))
}
/** رصيدُ المتجر كما يقوله كشفُ Paymob: يُقارن ويُحفظ، ولا يُكتب به قيد */
export async function checkStatement(f: F): Promise<Reply> {
  only(f)
  const data = await f.r.validateSet({ rules: { stated_on: ['required', 'date', 'before_or_equal:today'], stated: ['required', 'numeric'], reference: ['nullable', 'string', 'max:80'] } })
  const stated = round3(num(data.stated))
  const balance = await check(f, data, today())
  await f.x.log('created', `قارن كشف Paymob: في الكشف ${amount3(stated)} وفي الدفتر ${amount3(balance)}`, { subjectType: 'paymob_settlement' })
  return Math.abs(stated - balance) < 0.0005 ? toast(f.t('الرصيد مطابق لكشف Paymob')) : toast(f.t('الفرق بين الدفتر وكشف Paymob: :a', { a: amount3(balance - stated) }), 'warning')
}
