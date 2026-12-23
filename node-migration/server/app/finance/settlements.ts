/** C7 — تسوياتُ Paymob وفواتيرُ العميل المفتوحة: Admin\Finance\PaymentLinkController بلا روابط الدفع نفسها (PaymentLinks عند C6) */
import * as rules from '../core/validation/generated/admin_finance_payment_link_controller.js'
import { ValidationException } from '../core/validation/index.js'
import { num, type Row } from '../console/ctx.js'
import type { Reply } from '../settings/http.js'
import { findOrFail, id, query, runtimeMessage, toast, type F } from './core.js'
import * as S from './support/paymob_settlements.js'
import { openInvoices } from './support/receivables.js'

/** ما رُفض يُردّ على حقل المدفوعات */
async function onItems<A>(f: F, step: () => Promise<A>): Promise<A> {
  try {
    return await step()
  } catch (e) {
    throw ValidationException.withMessages({ items: runtimeMessage(e) }, f.c.locale)
  }
}
/** وما رُفض في زرٍّ يُقال بتنبيه */
async function orToast(step: () => Promise<Reply>): Promise<Reply> {
  try {
    return await step()
  } catch (e) {
    return toast(runtimeMessage(e), 'danger')
  }
}
const own = (f: F) => findOrFail(f, 'PaymobSettlement', id(f))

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
  const data = await f.r.validateSet(rules.settle())
  const s = await onItems(f, () => S.record(f, data))
  return s.status === S.HELD ? toast(f.t('حُفظت التسوية ولم تُرحَّل — في مدفوعاتها ما يحتاج مراجعة'), 'warning') : toast(f.t('سُجّلت تسوية Paymob'))
}
export async function retry(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(async () => ((await S.retry(f, key)).status === S.POSTED ? toast(f.t('رُحّلت التسوية')) : toast(f.t('ما زالت التسوية معلّقة — انظر السبب'), 'warning')))
}
export async function cancel(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(async () => {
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
  const data = await f.r.validateSet(rules.openSettlementDraft())
  return { json: await draftJson(f, await onItems(f, () => S.openDraft(f, data))), status: 201 }
}
export async function addToDraft(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  const data = await f.r.validateSet(rules.draftItems())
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
  const data = await f.r.validateSet(rules.draftItems())
  return { json: await draftJson(f, await onItems(f, () => S.removeFromDraft(f, key, data.items))) }
}
export async function dropUnsure(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(async () => {
    await S.dropUnsureFromDraft(f, key)
    return toast(f.t('أُخرجت المدفوعات غير المؤكّدة من التحويل — تعود لتنتظر'))
  })
}
export async function postDraft(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  return orToast(async () => ((await S.postDraft(f, key)).status === S.POSTED ? toast(f.t('سُجّلت تسوية Paymob')) : toast(f.t('لم يُرحَّل التحويل — بقي مسوّدة، انظر السبب'), 'warning')))
}
export async function attribute(f: F): Promise<Reply> {
  const { id: key } = await own(f)
  const data = await f.r.validateSet(rules.attributeSettlement())
  await onItems(f, () => S.attribute(f, key, data.items, data.note))
  return toast(f.t('حُدّد ما حمله التحويل القديم'))
}
export async function unattribute(f: F): Promise<Reply> {
  const { id: key } = await findOrFail(f, 'PaymobSettlementItem', id(f))
  return orToast(async () => {
    await S.unattribute(f, key)
    return toast(f.t('تُرك التحديد — عادت المدفوعة إلى المراجعة'))
  })
}
