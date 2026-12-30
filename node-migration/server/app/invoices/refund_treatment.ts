/**
 * ماذا كان استرجاعُ Paymob؟ قرارُ التاجر، ولكلّ قرارٍ مستندُه وأثرُه:
 *   debt          البيعُ قائمٌ والمالُ عاد: يعود المبلغُ دينًا على الفاتورة أو الطلب. لا مبيعاتَ ولا ضريبة
 *   credit        أُلغي بيعُ فاتورةٍ أو خُفّض: إشعارٌ دائنٌ من بابه المعروف، على الفاتورة الأصليّة التي لا تُمسّ
 *   reduction     خُفّض سعرُ طلبِ موقعٍ بلا فاتورة: مستندٌ دائنٌ يشير إلى رقمه (مدين 4900 و2300 / دائن 1300)، ولا يحرّك مخزونًا
 *   compensation  تعويضٌ مستقلٌّ عن السعر: مصروف (مدين 5900 / دائن 1300)، ولا يمسّ ضريبةً ولا مبيعاتٍ ولا مخزونًا
 * والبضاعةُ التي عادت تُعالَج من الطلب نفسه (إرجاعُ قطعةٍ أو إلغاء)، فهناك وحدَه يتحرّك المخزون.
 *
 * الضريبةُ لا تُخفَّض من تلقاء نفسها: يكتبها التاجرُ المسجَّل ويؤكّد شرطَها، وتُردّ فوق سقفها. والشرطان كما في المادّتين 48 و49 من اللائحة
 * (بحسب مراجعة المالك؛ نصُّهما يُراجعه المحاسبُ الضريبيّ قبل الفتح): الإرجاعُ أو الإلغاءُ خلال ثلاثة أشهر، والخصمُ بسياسةٍ معلنة.
 */
import { day, now, parse } from '../console/clock.js'
import { award } from '../console/support/loyalty.js'
import { openOr } from '../console/support/ledger.js'
import { offsets, ordersOwe, rebalance, RECOGNISED, undecided } from '../finance/support/paymob_entries.js'
import { payments, type Paid } from '../finance/support/paymob_position.js'
import { COUNTED, enabled, ENTRY } from '../finance/support/paymob_refunds.js'
import { Abort } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { amount3 } from '../t3/money.js'
import { issueCreditNote } from './credit_note.js'
import { NeedsApproval } from './corrections.js'
import { action, filled, guarded, key, Missing, num, Refused, round3, sha, type Api, type Row } from './kit.js'
import { post, reverse } from './ledger.js'
import { lowerLink } from './payments.js'
import * as vat from './vat.js'

const SETTLE = 'paymob.settle', MONTHS = 3
export const KINDS = ['debt', 'credit', 'reduction', 'compensation']
const rules = () => ({
  rules: {
    kind: ['required', 'string', 'in:' + KINDS.join(',')], amount: ['required', 'numeric', 'min:0.001'], tax: ['nullable', 'numeric', 'min:0'], basis: ['nullable', 'string', 'in:return,discount'],
    confirmed: ['nullable', 'boolean'], token: ['required', 'string', 'min:8', 'max:64'], reason: ['required', 'string', 'min:3', 'max:255'],
  },
})
const open = (a: Api, ...actions: string[]) => {
  if (!enabled(ENTRY, a.bid)) throw new Abort(404)
  for (const m of actions) if (!may(a.c.user, m)) throw new Abort(403)
}
/** أيُّ مستندٍ أصل، ومتى كان التوريد، وكم بقي من ضريبته */
type Original = { number: string; on: string; tax: number; most: (amount: number) => number }

async function originalOrder(a: Api, orderId: number): Promise<Original & { order: Row }> {
  const { x, bid, t } = a
  const o = (await x.one('select * from orders where business_id = $1 and id = $2 for update', [bid, orderId]))!
  if (o.status === 'ملغي') throw new Refused(t('الطلب ملغى — لا يُخفَّض بيعٌ أُلغي.'))
  if (await x.one("select 1 from customer_invoice_orders c join customer_invoices i on i.id = c.customer_invoice_id where c.order_id = $1 and i.status = 'صادرة'", [orderId])) throw new Refused(t('على الطلب فاتورة صادرة — عالجه من الفاتورة.'))
  const used = round3(num((await x.one("select sum(t.tax) as v from paymob_refund_treatments t join paymob_refunds r on r.id = t.paymob_refund_id join store_payment_intents i on i.id = r.store_payment_intent_id where i.order_id = $1 and t.kind = 'reduction' and t.undone_at is null", [orderId]))!.v))
  const left = round3(Math.max(0, num(o.tax) - used)), taxed = round3(num(o.subtotal) - num(o.discount) + num(o.tax))
  return { order: o, number: o.number, on: String(o.ordered_at ?? o.created_at).slice(0, 10), tax: left, most: (amount) => (taxed > 0 ? round3(Math.min(left, (amount * num(o.tax)) / taxed)) : 0) }
}
async function originalInvoice(a: Api, id: number): Promise<Original> {
  const { x } = a
  const i = (await x.one('select * from customer_invoices where id = $1', [id]))!, n = (await x.one('select coalesce(sum(tax_amount), 0) as v from customer_credit_notes where customer_invoice_id = $1', [id]))!
  const left = round3(Math.max(0, num(i.tax_total) - num(n.v))), total = num(i.total)
  return { number: i.number, on: String(i.issued_at).slice(0, 10), tax: left, most: (amount) => (total > 0 ? round3(Math.min(left, (amount * num(i.tax_total)) / total)) : 0) }
}
/** أتُخفَّض الضريبة؟ المبلغُ من التاجر لا منّا، بعد أن يصحّ شرطُه؛ وغيرُ المسجَّل لا ضريبةَ له */
async function taxOf(a: Api, data: Row, amount: number, o: Original): Promise<{ tax: number; confirmed: string | null }> {
  const { x, bid, t } = a
  const tax = round3(num(data.tax ?? 0))
  if (tax <= 0) return { tax: 0, confirmed: null }
  if (!(await vat.enabled(x, bid))) throw new Refused(t('المتجر غير مسجّل في ضريبة القيمة المضافة — لا ضريبةَ تُخفَّض.'))
  if (!data.confirmed) throw new Refused(data.basis === 'return' ? t('أكّد أن البضاعة عادت أو أُلغي التوريد، لتُخفَّض الضريبة.') : t('أكّد أن للمتجر سياسة خصم معلنة وثابتة، لتُخفَّض الضريبة.'))
  if (data.basis === 'return' && day(now()) > day(parse(o.on).plus({ months: MONTHS }))) throw new Refused(t('مضى على التوريد (:d) أكثر من ثلاثة أشهر — لا تُخفَّض ضريبته من هنا. راجع محاسبك الضريبي.', { d: o.on }))
  const most = o.most(amount)
  if (tax > most + 0.001) throw new Refused(t('الضريبة أكبر مما يحمله المبلغ — أقصاها :n.', { n: amount3(most) }))
  return { tax, confirmed: data.basis === 'return' ? 'عادت البضاعة أو أُلغي التوريد، وأُعيد المقابل، خلال ثلاثة أشهر' : 'سياسة خصم معلنة وثابتة' }
}
/** استرجاعٌ مُثبتٌ لهذا المتجر، ودفعتُه، وما بقي منه بلا قرار */
async function found(a: Api, id: number): Promise<{ r: Row; p: Paid; left: number }> {
  const { x, bid, t } = a
  const r = await x.one(`select r.*, ${RECOGNISED} as shown from paymob_refunds r where r.business_id = $1 and r.id = $2 and ${COUNTED}`, [bid, id])
  if (!r) throw new Missing('PaymobRefund')
  const at = r.store_payment_intent_id === null ? `link:${r.customer_payment_link_id}` : `intent:${r.store_payment_intent_id}`, p = (await payments({ x, bid, t } as any)).find((q) => q.key === at)
  if (!p) throw new Refused(t('الدفعة الأصلية لم تعد مقبوضة.'))
  return { r, p, left: undecided(p, (await offsets(x, bid)).get(at) ?? 0) }
}

export const treat = action(async (a) => {
  const { x, bid, c, t } = a
  open(a, SETTLE)
  const data = await a.request.validateSet(rules() as any), kind = data.kind as string, amount = round3(num(data.amount)), id = key(c.http.params.id)
  if (kind === 'debt' || kind === 'credit') open(a, 'customerPayment.cancel', 'customerPayment.create')
  if (kind === 'credit' || kind === 'reduction') {
    open(a, 'customerCreditNote.create')
    if (!filled(data.basis)) throw new Abort(422, t('اختر سبب التخفيض: إرجاع أو إلغاء، أم خصم بعد البيع.'))
  }
  if (!(await x.one('select 1 from paymob_refunds where business_id = $1 and id = $2', [bid, id]))) throw new Missing('PaymobRefund')
  return guarded('amount', async () => {
    let award_: number | null = null, before = false
    try {
      await x.tx(async () => {
        // الترتيبُ كما في الإشعار والإلغاء: الدفعةُ وما عليها، ثمّ المتجرُ عند القيد
        const first = await found(a, id)
        if (first.p.type === 'link') await x.q('select id from customer_payment_links where id = $1 for update', [first.p.id])
        else await x.q('select i.id from store_payment_intents i join orders o on o.id = i.order_id where i.id = $1 for update', [first.p.id])
        // والتحصيلُ قبل المتجر، كما يقفلهما إلغاؤه
        if (first.p.type === 'link') await x.q('select p.id from customer_payments p join customer_payment_links l on l.customer_payment_id = p.id where l.id = $1 for update of p', [first.p.id])
        await x.q('select id from businesses where id = $1 for update', [bid])
        // الطلبُ نفسُه وصل مرّتين: كُتب مرّة
        const twin = await x.one('select kind, amount, paymob_refund_id from paymob_refund_treatments where business_id = $1 and request_key = $2', [bid, data.token])
        if (twin) {
          if (twin.kind !== kind || Math.abs(num(twin.amount) - amount) > 0.0005 || Number(twin.paymob_refund_id) !== id) throw new Refused(t('هذه النافذة سجّلت قرارًا آخر — أغلقها وافتحها من جديد.'))
          before = true
          return
        }
        await rebalance({ x, bid, t }, c.user.id)
        const { r, p, left: whole } = await found(a, id)
        // لا يتجاوز القرارُ استرجاعَه هو، ولو بقي على الدفعة من غيره
        const own = num((await x.one('select coalesce(sum(amount), 0) as v from paymob_refund_treatments where paymob_refund_id = $1 and undone_at is null', [id]))!.v), left = round3(Math.min(whole, Math.max(0, num(r.amount) - own)))
        if (left < 0.0005) throw new Refused(t('هذا الاسترجاع عولج كله.'))
        if (amount > left + 0.0005) throw new Refused(t('بقي من هذا الاسترجاع بلا معالجة :n فقط.', { n: amount3(left) }))
        const row: Row = { business_id: bid, paymob_refund_id: r.id, kind, amount, tax: 0, basis: null, reason: data.reason, treated_on: day(now()), created_by: c.user.id, request_key: data.token }
        const entry = async (lines: any[], description: string) => (await post(x, { bid, description, lines, date: await openOr(x, bid, now()), source: kind === 'reduction' ? 'إشعار دائن' : 'تعويض عميل', branchId: null, userId: c.user.id, from: { type: 'App\\Models\\' + (p.type === 'intent' ? 'StorePaymentIntent' : 'CustomerPaymentLink'), id: p.id, business_id: bid } })).id
        if (kind === 'compensation') {
          row.journal_entry_id = await entry([{ account: 'other_expenses', debit: amount }, { account: 'receivable', credit: amount }], `${t('تعويض عميل')} — ${p.number ?? ''} — ${data.reason}`.slice(0, 255))
        } else if (kind === 'debt' && p.type === 'intent') {
          if (!(await ordersOwe(x, bid))) throw new Refused(t('تحصيل الباقي على الطلبات غير مفتوح في متجرك — اختر معالجة أخرى، أو أصدر للطلب فاتورة.'))
          const { order } = await originalOrder(a, (await x.one('select order_id as id from store_payment_intents where id = $1', [p.id]))!.id)
          await x.update('orders', order, { balance_due: round3(num(order.balance_due) + amount) }, { balance_due: 'dec3' })
          // قيدُه على الطلب نفسه: فإن صُحّح الطلبُ أو أُلغي بعدها عُكس مع قيوده وأُعيد بما على العميل، ولم يُحسب مرّتين
          row.journal_entry_id = (await post(x, { bid, description: `${t('عاد على العميل من طلب')} ${order.number}`, date: await openOr(x, bid, now()), source: 'دين على العميل', branchId: order.branch_id, userId: c.user.id, from: { type: 'App\\Models\\Order', id: order.id, business_id: bid }, lines: [{ account: 'receivable', debit: amount }, { account: 'paymob_clearing', credit: amount }] })).id
        } else if (kind === 'reduction') {
          if (p.type !== 'intent') throw new Refused(t('لهذه الدفعة فاتورة — أصدر عليها إشعارًا دائنًا.'))
          const o = await originalOrder(a, (await x.one('select order_id as id from store_payment_intents where id = $1', [p.id]))!.id), v = await taxOf(a, data, amount, o)
          const n = num((await x.one("select coalesce(max(substring(number from '^RCN-(\\d+)')::bigint), 0) as n from paymob_refund_treatments where business_id = $1 and number like 'RCN-%'", [bid]))!.n)
          Object.assign(row, { basis: data.basis, tax: v.tax, confirmed: v.confirmed, number: 'RCN-' + String(n + 1).padStart(6, '0') })
          const net = round3(amount - v.tax)
          row.journal_entry_id = await entry([...(net > 0 ? [{ account: 'sales_returns', debit: net }] : []), ...(v.tax > 0 ? [{ account: 'tax_payable', debit: v.tax }] : []), { account: 'receivable', credit: amount }], `${t('إشعار دائن ')}${row.number} — ${o.number}`)
        } else {
          if (p.type !== 'link') throw new Refused(t('ليس للطلب فاتورة عميل — استعمل «تخفيض سعر الطلب» أو أرجع القطعة من الطلب.'))
          if (kind === 'credit' && p.invoice_id === null) throw new Refused(t('هذا التحصيل بلا فاتورة — يعود رصيدًا أو تعويضًا.'))
          await lowerLink(a, p.id, amount, `${t('ردّت Paymob :a من الدفعة', { a: amount3(amount) })} — ${data.reason}`.slice(0, 255))
          award_ = p.id
          if (kind === 'credit') {
            const o = await originalInvoice(a, p.invoice_id!), v = await taxOf(a, data, amount, o), token = `paymob-refund:${data.token}`
            const note = await issueCreditNote(a, p.invoice_id!, { amount, tax: v.tax, basis: data.basis, reason: data.reason, orderId: null, pieces: null }, { userId: c.user.id, requestKey: token.slice(0, 64), fingerprint: sha({ token }) })
            Object.assign(row, { basis: data.basis, tax: v.tax, confirmed: v.confirmed, number: null, customer_credit_note_id: note.id })
          }
        }
        const made = await x.insert('paymob_refund_treatments', row)
        await rebalance({ x, bid, t }, c.user.id)
        await a.log('updated', `عالج استرجاع Paymob ${r.provider_refund_id} (${amount3(amount)}): ${WORDS[kind]} — ${p.number ?? ''} — ${data.reason}`, made.id, 'paymob_refund')
      })
    } catch (e) {
      if (e instanceof NeedsApproval) throw new Refused(t('إشعار الدائن على هذه الفاتورة يحتاج اعتماد موظف آخر — أعد المبلغ دينًا على الفاتورة أولًا، ثم أصدر الإشعار من صفحتها.'))
      throw e
    }
    if (award_ !== null) await award(x, award_).catch((e) => x.report(e))
    return { back: true, toast: before ? { msg: t('سُجّل هذا القرار من قبل'), type: 'info' } : { msg: t('عولج الاسترجاع'), type: 'success' } }
  })
})
const WORDS: Row = { debt: 'عاد دينًا على العميل', credit: 'إشعار دائن', reduction: 'تخفيض سعر الطلب', compensation: 'تعويض مستقل' }

/** قرارٌ كُتب خطأً: يُعكس بقيدٍ عاكس ويبقى مكتوبًا أنّه أُلغي. وما صدر به مستندٌ على فاتورةٍ يُصحَّح من الفاتورة */
export const undo = action(async (a) => {
  const { x, bid, c, t } = a
  open(a, SETTLE)
  const id = key(c.http.params.id)
  if (!(await x.one('select 1 from paymob_refund_treatments where business_id = $1 and id = $2', [bid, id]))) throw new Missing('PaymobRefundTreatment')
  return guarded('amount', async () => {
    await x.tx(async () => {
      const m = (await x.one('select t.*, i.order_id, e.business_id as entry_of, e.reversed_at from paymob_refund_treatments t left join paymob_refunds r on r.id = t.paymob_refund_id left join store_payment_intents i on i.id = r.store_payment_intent_id left join journal_entries e on e.id = t.journal_entry_id where t.id = $1 for update of t', [id]))!
      if (m.undone_at !== null) return
      if (m.kind === 'credit' || (m.kind === 'debt' && m.order_id === null)) throw new Refused(t('صدر بهذا القرار مستندٌ على الفاتورة — صحّحه من الفاتورة.'))
      // القيدُ يُسأل لمن هو قبل أن يُعكس
      if (Number(m.entry_of) !== bid) throw new Refused(t('قيد هذا القرار غير موجود — راجع المحاسب.'))
      if (m.kind === 'debt') {
        const o = (await x.one('select * from orders where id = $1 and business_id = $2 for update', [m.order_id, bid]))!
        if (m.reversed_at !== null) throw new Refused(t('عُدّل الطلب بعد هذا القرار — صحّح الباقي من الطلب نفسه.'))
        if (num(o.balance_due) + 0.0005 < num(m.amount)) throw new Refused(t('سدّد العميل ما عاد عليه — لا يُتراجع عنه.'))
        await x.update('orders', o, { balance_due: round3(num(o.balance_due) - num(m.amount)) }, { balance_due: 'dec3' })
      }
      await reverse(x, m.journal_entry_id, { userId: c.user.id, reason: t('تراجع عن معالجة استرجاع Paymob') })
      await x.q('update paymob_refund_treatments set undone_at = now() at time zone $2, undone_by = $3 where id = $1', [id, 'Asia/Muscat', c.user.id])
      await rebalance({ x, bid, t }, c.user.id)
      await a.log('updated', `تراجع عن معالجة استرجاع Paymob: ${WORDS[m.kind]} بمبلغ ${amount3(num(m.amount))}`, id, 'paymob_refund')
    })
    return { back: true, toast: { msg: t('تُراجع عن المعالجة — ينتظر الاسترجاع قرارًا'), type: 'success' } }
  })
})
/** استرجاعٌ وُجد قبل فتح الإثبات: يُثبت بطلب صاحبه، بتاريخه إن كانت فترتُه مفتوحة. لا يتغيّر قيدٌ قديم */
export const recognise = action(async (a) => {
  const { x, bid, c, t } = a
  open(a, SETTLE)
  const id = key(c.http.params.id)
  if (!(await x.one('select 1 from paymob_refunds where business_id = $1 and id = $2', [bid, id]))) throw new Missing('PaymobRefund')
  return guarded('amount', async () => {
    await x.tx(async () => {
      await x.q('update paymob_refunds set recognise = true where business_id = $1 and id = $2', [bid, id])
      await rebalance({ x, bid, t }, c.user.id)
      await a.log('updated', `أثبت في الدفتر استرجاع Paymob سابقًا`, id, 'paymob_refund')
    })
    return { back: true, toast: { msg: t('أُثبت الاسترجاع في الدفتر'), type: 'success' } }
  })
})
