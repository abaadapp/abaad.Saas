/** C7 — إنشاءُ رابط الدفع وإلغاؤه من شاشة «روابط الدفع»: Admin\Finance\PaymentLinkController@store/cancel فوق خدمات C6 ‏(invoices/links.ts). ما هنا فحصُ الشاشة وحدَه */
import { store as rules } from '../core/validation/generated/admin_finance_payment_link_controller.js'
import { cancel, create, forInvoice, guard, MADE, shown } from '../invoices/links.js'
import { action, Invalid, key, Missing, num, refusal } from '../invoices/kit.js'
import { Abort, type Reply } from '../settings/http.js'
import { may } from '../settings/permissions.js'

export const createLink = action(async (a): Promise<Reply> => {
  guard(a)
  const { x, bid, t } = a
  const data = await a.request.validateSet(rules())
  const has = (k: string) => (data[k] ?? null) !== null
  const mine = async (model: string, table: string, id: unknown, soft = '') => {
    const row = await x.one(`select * from ${table} where business_id = $1 and id = $2${soft}`, [bid, key(id)])
    if (!row) throw new Missing(model, id)
    return row
  }
  const customer = await mine('Customer', 'customers', data.customer_id, ' and deleted_at is null')
  const invoice = has('customer_invoice_id') ? await mine('CustomerInvoice', 'customer_invoices', data.customer_invoice_id) : null
  const amount = has('amount') ? num(data.amount) : null
  if (!invoice && amount === null) throw new Invalid('amount', t('اكتب مبلغ الرابط.'))
  if (invoice && Number(invoice.customer_id) !== Number(customer.id)) throw new Invalid('amount', t('الفاتورة :n ليست على هذا العميل.', { n: invoice.number }))
  const description = data.description ?? null, days = has('days') ? num(data.days) : null
  try {
    const { link, reused } = invoice ? await forInvoice(a, invoice.id, amount, description, false, days) : { link: await create(a, { customer, invoice: null, amount, description, days }), reused: false }
    const toast = reused ? { msg: t('على الفاتورة رابطٌ قائم بالمبلغ نفسه — لم يُنشأ رابطٌ ثانٍ'), type: 'info' } : { msg: t(MADE), type: 'success' }
    return { back: true, flash: { paymentLink: await shown(a, link) }, toast }
  } catch (e) {
    const why = refusal(e, t)
    if (why === null) throw e
    throw new Invalid('amount', why)
  }
})

export const cancelLink = action(async (a): Promise<Reply> => {
  if (!may(a.c.user, 'customerPayment.create')) throw new Abort(403)
  const id = a.c.http.params.id
  const link = await a.x.one('select * from customer_payment_links where business_id = $1 and id = $2', [a.bid, key(id)])
  if (!link) throw new Missing('CustomerPaymentLink', id)
  try {
    await cancel(a, link)
  } catch (e) {
    const why = refusal(e, a.t)
    if (why === null) throw e
    return { back: true, toast: { msg: why, type: 'danger' } }
  }
  return { back: true, toast: { msg: a.t('أُلغي رابط الدفع'), type: 'success' } }
})
