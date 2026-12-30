/** C6 — إلغاءُ الفاتورة: ‎CustomerInvoices::cancel‎ وبابُه، وطلبُ الاعتماد حين يكون الاعتمادُ الثنائيّ مفعّلًا */
import { cancel as rules } from '../core/validation/generated/admin_customer_invoice_controller.js'
import { stamp } from '../console/clock.js'
import { Abort, routeUrl, type Reply } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { assertNoBoutique } from './boutique.js'
import { guard, INVOICE_CANCEL, NeedsApproval, open, PENDING } from './corrections.js'
import { CANCELLED, ISSUED, lockInvoice, paidTotal } from './figures.js'
import { cancelRefusal, coversOrders } from './guards.js'
import { find, MODEL } from './issue.js'
import { action, done, Invalid, num, Refused, refusal, round3, type Api, type Row } from './kit.js'
import { reverse } from './ledger.js'
import { mark, settle } from '../finance/support/vat_returns.js'
import { returnPoints } from './points.js'

const paidRefusal = (a: Api, i: Row) => new Refused(a.x.__('سُدِّد من هذه الفاتورة :n — ألغِ التحصيل أو أصدر إشعار دائن قبل الإلغاء.', { n: paidTotal(i) }))

export const cancelInvoice = (a: Api, id: number, reason: string, by: { userId: number; approved?: boolean }): Promise<void> =>
  a.x.tx(async () => {
    const { x, bid } = a
    const i = await lockInvoice(x, bid, id)
    if (i.status === CANCELLED) return
    if (i.status === ISSUED && !by.approved) await guard(x, i, INVOICE_CANCEL)
    if (paidTotal(i) > 0) throw paidRefusal(a, i)
    const notes = await x.q("select number from delivery_notes where business_id = $1 and customer_invoice_id = $2 and status <> 'ملغى'", [bid, id])
    if (notes.length) throw new Refused(x.__('سُلِّم من هذه الفاتورة بمذكّرة :n — ألغِ مذكّرات التسليم قبل إلغائها.', { n: notes.map((n) => n.number).join('، ') }))
    const why = await cancelRefusal(x, i)
    if (why) throw new Refused(why)
    await assertNoBoutique(x, [id])
    const own = i.status === ISSUED && !(await coversOrders(x, id)), before = own ? await mark(x, bid) : null
    if (own) {
      const entry = await x.one("select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = 'فاتورة عميل' and reverses_id is null and reversed_at is null order by id desc limit 1", [bid, MODEL, id])
      if (entry) await reverse(x, entry.id, { userId: by.userId, reason: x.__('إلغاء فاتورة عميل ') + i.number })
    }
    await x.update('customer_invoices', i, { status: CANCELLED, cancelled_at: stamp(), cancelled_by: by.userId, cancellation_reason: reason }, { cancelled_at: 'datetime' })
    await returnPoints(x, i)
    await settle(x, bid, before, { kind: 'invoice', invoice_id: id, reference: i.number, basis: 'cancel', supplied: i.issued_at, delivered: true, branchId: i.branch_id, userId: by.userId })
    await a.log('deleted', `ألغى فاتورة عميل ${i.number ?? ''} — ${reason}`, id, 'customer_invoice')
  })
/** ‎requestCancel‎ */
const request = (a: Api, i: Row, reason: string): Promise<void> =>
  open(a, i.id, {
    kind: INVOICE_CANCEL, reason,
    token: async () => `cancel:${i.id}:${(await a.x.one('select count(*) as n from financial_corrections where business_id = $1 and customer_invoice_id = $2 and status <> $3', [a.bid, i.id, PENDING]))!.n}`,
    check: async (locked) => {
      if (locked.status !== ISSUED) throw new Refused(a.t('الإلغاء بالاعتماد لفاتورةٍ صادرة.'))
      if (paidTotal(locked) > 0) throw paidRefusal(a, locked)
      const why = await cancelRefusal(a.x, locked)
      if (why) throw new Refused(why)
      return {
        payload: { reason }, summary: { kind: INVOICE_CANCEL, number: locked.number, customer_before: locked.customer_name, total: round3(num(locked.total)) }, log: `طلب إلغاء فاتورة عميل ${locked.number} بانتظار الاعتماد`,
      }
    },
  })
/** ‎requestCorrection‎ — ما أُرسل للاعتماد يعود إلى صفحة الفاتورة، وما رُدّ فخطأُ تحقّق */
export async function sendForApproval(i: Row, field: string, msg: string, work: () => Promise<void>): Promise<Reply> {
  try {
    await work()
  } catch (e) {
    const why = refusal(e)
    if (why === null) throw e
    throw new Invalid(field, why)
  }
  return sent(i, msg)
}
export const sent = (i: Row, msg: string): Reply => ({ to: routeUrl('admin.customerInvoices.show', { id: i.id }), toast: { msg, type: 'info' } })

export const cancel = action(async (a) => {
  const { x, bid, c, t } = a
  if (!may(c.user, 'customerInvoice.cancel')) throw new Abort(403)
  const { reason } = await a.request.validateSet(rules())
  const i = await find(a)
  const waits = t('أُرسل إلغاء الفاتورة :n للاعتماد — لا تُلغى حتى يعتمده موظف آخر.', { n: i.number })
  if (await x.one('select 1 from financial_corrections where business_id = $1 and customer_invoice_id = $2 and kind = $3 and status = $4 and requested_by = $5 limit 1', [bid, i.id, INVOICE_CANCEL, PENDING, c.user.id])) return sent(i, waits)
  try {
    if (i.status !== CANCELLED) await cancelInvoice(a, i.id, reason, { userId: c.user.id })
  } catch (e) {
    if (e instanceof NeedsApproval) return sendForApproval(i, 'invoice', waits, () => request(a, i, reason))
    const msg = refusal(e)
    if (msg === null) throw e
    return { back: true, errors: { invoice: msg }, input: false, toast: { msg, type: 'danger' } }
  }
  return done(t('أُلغيت الفاتورة'))
})
