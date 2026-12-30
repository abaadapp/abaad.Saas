/**
 * C6 — إشعارُ الدائن اليدويّ على فاتورةٍ صادرة: ‎CustomerInvoices::creditNote‎، و‎CreditNoteOrders‎ (تسميةُ طلبه)، وبابُه.
 * الإرجاعُ بالبنود (`lines`) خلف سياسة `loyalty_return_rules` غيرِ المتاحة: يُردّ برسالتها كما في Laravel. وقطعُ البوتيك خلف سياساتها (boutique.ts).
 */
import { createHash } from 'node:crypto'
import { creditNoteOrder as linkRules, creditNote as rules } from '../core/validation/generated/admin_customer_invoice_controller.js'
import { day, now } from '../console/clock.js'
import { amount3 } from '../t3/money.js'
import { phpJson } from '../t5/php.js'
import { Abort, type Reply } from '../settings/http.js'
import { may } from '../settings/permissions.js'
import { assertNoBoutique } from './boutique.js'
import { sendForApproval, sent } from './cancel.js'
import { CREDIT_NOTE, guard, NeedsApproval, noteToken, open } from './corrections.js'
import { ISSUED, lockInvoice } from './figures.js'
import { assertCreditNote } from './guards.js'
import { find } from './issue.js'
import { action, done, guarded, Invalid, key, Missing, nextNumber, num, Refused, refusal, round3, type Api, type Books, type Row } from './kit.js'
import { post } from './ledger.js'
import { mark, orderCase, settle } from '../finance/support/vat_returns.js'
import { returnPointsByAmount } from './points.js'
import { policyOn } from './render/policies.js'

const MODEL = 'App\\Models\\CustomerCreditNote', LABELS: Row = { error: 'تصحيح خطأ في المبلغ', return: 'إرجاع أو إلغاء توريد', discount: 'خصم بعد البيع' }
const CANCELLED_ORDER = 'ملغي'
/** ‎BoutiqueAmountCap::POLICY‎ */
const SCOPED_NOTES = 'boutique_order_scoped_notes'
/** ‎CreditNoteOrderRefused‎ — رفضٌ تحت `order_id` */
class OrderRefused extends Refused {}

const isNumeric = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(v))
/** ما بعد ‎ksort($v, SORT_STRING)‎ في كلّ مستوى ثمّ ‎json_encode‎: المفاتيحُ نصوصٌ («10» قبل «2»)، والقائمةُ ما بقيت مفاتيحُها 0..n بترتيبها، والعددُ مقرَّبٌ إلى البيسة */
function canon(v: any): string {
  if (v === null || typeof v !== 'object') return phpJson(isNumeric(v) ? round3(num(v)) : v)
  const keys = Object.keys(v).sort((x, y) => Buffer.compare(Buffer.from(x), Buffer.from(y)))
  return keys.every((k, n) => k === String(n)) ? `[${keys.map((k) => canon(v[k])).join(',')}]` : `{${keys.map((k) => `${phpJson(k)}:${canon(v[k])}`).join(',')}}`
}
/** ‎creditNoteFingerprint‎ — الطلبُ نفسُه بمفتاحه يعيد إشعارَه، وغيرُه يُردّ */
export function noteFingerprint(bid: number, invoiceId: number, data: Row): string {
  const baisa = (v: unknown) => (v === null || v === undefined || v === '' ? null : Math.round(num(v) * 1000))
  const head = [bid, invoiceId, String(data.basis ?? ''), baisa(data.amount), baisa(data.tax_amount), (data.order_id ?? null) === null ? null : key(data.order_id)].map(phpJson)
  return createHash('sha256').update(`[${[...head, canon(Object.values(data.lines ?? [])), canon(data.pieces ?? [])].join(',')}]`).digest('hex')
}
/** ‎BoutiqueInvoiceDues::noteItems‎ حيث لا قطعةَ بوتيك على الفاتورة: كم عاد من كلّ بندٍ سُمّي وقيمتُه */
async function noteItems(x: Books, i: Row, pieces: Row): Promise<Row[]> {
  const named = Object.entries(pieces).filter(([k]) => !/^p\d+$/.test(k)).map(([k, p]): [number, Row] => [key(k.replace(/^i/, '')), p ?? {}])
  const items = new Map((await x.q('select * from customer_invoice_items where customer_invoice_id = $1 and id = any($2)', [i.id, named.map(([id]) => id)])).map((r) => [r.id, r]))
  const out: Row[] = []
  for (const [id, p] of named) {
    const back = round3(num(p.quantity))
    if (back <= 0) continue
    const item = items.get(id)
    if (!item) throw new Refused(x.__('بندٌ ليس من هذه الفاتورة.'))
    const sold = round3(num(item.quantity)), share = sold > 0 ? back / num(item.quantity) : 0
    const total = round3(num(item.line_total) * share), tax = round3(num(item.tax_amount) * share)
    out.push({
      key: 'i' + item.id, change: sold - back <= 0 ? 'removed' : 'changed', description: item.description, quantity_before: sold, quantity_after: round3(sold - back), line_quantity: sold, returned_before: 0,
      unit_price_before: round3(num(item.unit_price)), unit_price_after: round3(num(item.unit_price)), discount_before: round3(num(item.discount)), discount_after: round3(num(item.discount)),
      tax_rate: round3(num(item.tax_rate)), taxable: round3(total - tax), tax, total, sellable: round3(num(p.sellable)), damaged: round3(num(p.damaged)),
    })
  }
  return out
}

/** ‎CreditNoteOrders::assertFits‎ — ما بقي من الطلب بعد إشعاراتٍ سُمّيت عنه */
export async function orderFor(x: Books, i: Row, orderId: number, amount: number, tax: number): Promise<Row> {
  const o = await x.one('select o.* from orders o join customer_invoice_orders c on c.order_id = o.id where o.business_id = $1 and o.id = $2 and c.customer_invoice_id = $3', [i.business_id, orderId, i.id])
  if (!o) throw new OrderRefused(x.__('الطلب المختار ليس في الفاتورة :invoice.', { invoice: i.number }))
  if (i.status !== ISSUED) throw new OrderRefused(x.__('الفاتورة :invoice ليست صادرة — لا يُسمّى عليها طلب.', { invoice: i.number }))
  if (o.status === CANCELLED_ORDER) throw new OrderRefused(x.__('الطلب :order ملغى — أُرجع بإلغائه، ولا يُسمّى عنه إشعار.', { order: o.number }))
  const named = (await x.one('select sum(amount) as amount, sum(tax_amount) as tax from customer_credit_note_orders where business_id = $1 and order_id = $2', [i.business_id, orderId]))!
  const room = Math.max(0, round3(num(o.total) - num(named.amount))), roomTax = Math.max(0, round3(num(o.tax) - num(named.tax)))
  if (amount > room + 0.0005) throw new OrderRefused(x.__('بقي من الطلب :order :left فقط بعد إشعاراتٍ سُمّيت عنه — لا يُسمّى عنه إشعارٌ أكبر.', { order: o.number, left: amount3(room) }))
  if (tax > roomTax + 0.0005) throw new OrderRefused(x.__('بقي من ضريبة الطلب :order :left فقط — لا يُسمّى عنه إشعارٌ بضريبةٍ أكبر.', { order: o.number, left: amount3(roomTax) }))
  return o
}
/** ‎CreditNoteOrders::record‎ — من أُسند إلى فروعٍ لا يسمّي طلبَ فرعٍ سواها */
export async function nameOrder(x: Books, noteRow: Row, o: Row, mode: string, reason: string, userId: number): Promise<void> {
  const mine = await x.q('select u.branch_id as id, b.deleted_at from branch_user u join branches b on b.id = u.branch_id where u.user_id = $1', [userId])
  if (o.branch_id !== null && mine.length && !mine.some((b) => b.id === o.branch_id && b.deleted_at === null)) throw new OrderRefused(x.__('الطلب :order على فرعٍ لست مُسنَدًا إليه — لا يُسمّى منك.', { order: o.number }))
  const by = (await x.one('select name from users where id = $1 and deleted_at is null', [userId]))?.name ?? ''
  await x.insert('customer_credit_note_orders', {
    business_id: noteRow.business_id, customer_credit_note_id: noteRow.id, customer_invoice_id: noteRow.customer_invoice_id, order_id: o.id, mode, amount: round3(num(noteRow.amount)), tax_amount: round3(num(noteRow.tax_amount)),
    reason, linked_by: userId, linked_by_name: [...by].slice(0, 120).join(''),
  })
}

export type Ask = { amount: number; tax: number; basis: string; reason: string; orderId: number | null; pieces: Row | null; policy?: boolean }
type By = { userId: number; approved?: boolean; requestKey: string; fingerprint: string }
export const issueCreditNote = (a: Api, invoiceId: number, ask: Ask, by: By): Promise<Row> => {
  const { x, bid } = a
  const amount = round3(ask.amount), tax = round3(ask.tax)
  return x.tx(async () => {
    if (ask.orderId !== null) await x.q('select id from orders where business_id = $1 and id = $2 for update', [bid, ask.orderId])
    const i = await lockInvoice(x, bid, invoiceId)
    const held = await x.one('select * from customer_credit_notes where business_id = $1 and request_key = $2', [bid, by.requestKey])
    // توأمٌ سبقه وهو ينتظر القفل: يأخذ جوابَه ولو اختلف المبلغ — كما يجيب مخزنُ Laravel المؤقّت (ج٦-٦)
    if (held) return held
    if (i.status !== ISSUED) throw new Refused(x.__('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.'))
    await assertNoBoutique(x, [i.id])
    if (!by.approved) await guard(x, i, CREDIT_NOTE)
    if (amount <= 0) throw new Refused(x.__('مبلغ إشعار الدائن يجب أن يكون أكبر من صفر.'))
    const items = ask.pieces === null ? [] : await noteItems(x, i, ask.pieces)
    await assertCreditNote(x, i, amount, tax, ask.basis)
    const order = ask.orderId === null ? null : await orderFor(x, i, ask.orderId, amount, tax)
    const made = await x.insert('customer_credit_notes', {
      business_id: bid, customer_invoice_id: i.id, number: await nextNumber(x, bid, 'customer_credit_notes', 'CN-'), amount, tax_amount: tax, issued_at: day(now()), reason: ask.reason, source: 'يدوي', items: items.length ? phpJson(items) : null, basis: ask.basis,
      created_by: by.userId, request_key: by.requestKey, request_fingerprint: by.fingerprint,
    })
    if (order) await nameOrder(x, made, order, 'issue', ask.reason, by.userId)
    await returnPointsByAmount(x, i, made)
    const net = round3(amount - tax), before = tax > 0 ? await mark(x, bid) : null
    await post(x, {
      bid, description: `${x.__('إشعار دائن ')}${made.number} — ${i.number}`,
      lines: [...(net > 0 ? [{ account: 'sales_returns', debit: net }] : []), ...(tax > 0 ? [{ account: 'tax_payable', debit: tax }] : []), { account: 'receivable', credit: amount }],
      date: now(), source: 'إشعار دائن', branchId: i.branch_id, userId: by.userId, from: { type: MODEL, id: made.id, business_id: bid },
    })
    // الإشعارُ وقع على العميل كاملًا. وضريبتُه تُخفَّض إن استوفت شروطَها، وإلّا بقيت مستحقّةً حتى تُراجع
    await settle(x, bid, before, { kind: 'note', invoice_id: i.id, note_id: made.id, reference: `${made.number} — ${i.number}`, basis: ask.basis as any, policy: ask.policy, supplied: (order && orderCase(order).supplied) || i.issued_at, delivered: true, branchId: i.branch_id, userId: by.userId })
    await a.log('created', `أصدر إشعار دائن ${made.number} بمبلغ ${amount} على ${i.number} — ${LABELS[ask.basis]}${order ? ` — عن الطلب ${order.number}` : ''} — ${ask.reason}`, made.id, 'customer_credit_note')
    return made
  })
}

export const creditNote = action(async (a) => {
  const { x, bid, c, t } = a
  if (!may(c.user, 'customerCreditNote.create')) throw new Abort(403)
  const data = await a.request.validateSet(rules({ context: (await policyOn(a, SCOPED_NOTES)) ? 'scoped-notes-on' : 'scoped-notes-off' }))
  const lines = Object.values((data.lines ?? []) as Row[]).filter((l) => num(l.quantity) > 0)
  data.lines = lines.length ? lines : null
  const i = await find(a)
  const requestKey = String(data.token).trim(), fingerprint = noteFingerprint(bid, i.id, data)
  const said = (n: string): Reply => ({ back: true, toast: { msg: t('أُصدر إشعار الدائن :n', { n }), type: 'success' } })
  const held = await x.one('select number, request_fingerprint from customer_credit_notes where business_id = $1 and request_key = $2 limit 1', [bid, requestKey])
  if (held) return held.request_fingerprint === fingerprint ? said(held.number) : { back: true, errors: { amount: t('هذا النموذج أصدر إشعارًا بطلبٍ آخر — حدّث الصفحة ثم أعد إصدار الإشعار.') }, input: false }
  const pieces: Row | null = data.basis === 'return' && Object.keys(data.pieces ?? {}).length ? data.pieces : null
  if (pieces && (data.amount ?? null) !== null) {
    // قطعٌ سُمّيت: يُسأل عنها قبل كلّ شيء، ويعود المدخلُ معها
    const why = await noteItems(x, i, pieces).then(() => null, refusal)
    if (why !== null) return { back: true, errors: { pieces: why } }
  }
  const waits = t('أُرسل إشعار الدائن على الفاتورة :n للاعتماد — لا يصدر حتى يعتمده موظف آخر.', { n: i.number })
  const approvalToken = noteToken(String(data.token))
  if (await x.one('select 1 from financial_corrections where business_id = $1 and customer_invoice_id = $2 and edit_token = $3 limit 1', [bid, i.id, approvalToken])) return sent(i, waits)
  const ask: Ask = { amount: round3(num(data.amount)), tax: round3(num(data.tax_amount)), basis: data.basis, reason: data.reason, orderId: (data.order_id ?? null) === null ? null : key(data.order_id), pieces, policy: [true, 1, '1', 'true'].includes(a.request.input('vat_policy') as any) }
  try {
    if (data.lines) await refuseLines(a, i)
    if (ask.amount <= 0 && !(pieces && (await noteItems(x, i, pieces)).length)) throw new Refused(t('مبلغ إشعار الدائن يجب أن يكون أكبر من صفر.'))
    const made = await issueCreditNote(a, i.id, ask, { userId: c.user.id, requestKey, fingerprint })
    return said(made.number)
  } catch (e) {
    if (e instanceof NeedsApproval)
      return sendForApproval(i, 'amount', waits, () =>
        open(a, i.id, {
          kind: CREDIT_NOTE, reason: ask.reason, token: async () => approvalToken,
          check: async (locked) => {
            if (locked.status !== ISSUED) throw new Refused(t('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.'))
            await assertCreditNote(x, locked, ask.amount, ask.tax, ask.basis)
            if (ask.orderId !== null) await orderFor(x, locked, ask.orderId, ask.amount, ask.tax)
            await assertNoBoutique(x, [locked.id])
            return {
              payload: { amount: ask.amount, tax_amount: ask.tax, reason: ask.reason, basis: ask.basis, order_id: ask.orderId, lines: null, pieces, ...(ask.policy ? { vat_policy: true } : {}) },
              summary: { kind: CREDIT_NOTE, number: locked.number, basis: ask.basis, documents: { credit: { amount: ask.amount, tax: ask.tax }, debit: null }, total: round3(num(locked.total)) },
              log: `طلب إشعار دائن بمبلغ ${ask.amount} على فاتورة عميل ${locked.number} بانتظار الاعتماد`,
            }
          },
        }))
    if (e instanceof Invalid) throw e
    const why = refusal(e)
    if (why === null) throw e
    return { back: true, errors: { [e instanceof OrderRefused ? 'order_id' : 'amount']: why }, input: false }
  }
})
/** إرجاعٌ يسمّي بنودَه والسياسةُ مطفأة: الحارسُ أوّلًا ثمّ رسالةُ السياسة */
async function refuseLines(a: Api, i: Row): Promise<never> {
  if (i.status !== ISSUED) throw new Refused(a.t('لا يتجاوز إشعارُ الدائن قيمةَ الفاتورة.'))
  await guard(a.x, i, CREDIT_NOTE)
  throw new Invalid('lines', a.t('الإرجاع بالبنود وأثره في النقاط مطفأ لهذا المتجر — سياسة محاسبية تنتظر اعتماد المحاسب. أصدر الإشعار بمبلغه كما كان.'))
}

/** ‎CreditNoteOrders::link‎ — تسميةُ طلبِ إشعارٍ صدر من قبل، مرّةً واحدة وبسبب. لا يمسّ مالًا */
export const linkOrder = action(async (a) => {
  const { x, bid, c, t } = a
  if (!may(c.user, 'customerCreditNote.link')) throw new Abort(403)
  const data = await a.request.validateSet(linkRules())
  const id = key(c.http.params.note), orderId = key(data.order_id)
  if (!(await x.one('select 1 from customer_credit_notes where business_id = $1 and id = $2', [bid, id]))) throw new Missing('CustomerCreditNote')
  return guarded('order_id', async () => {
    const { number, order } = await x.tx(async () => {
      await x.q('select id from orders where business_id = $1 and id = $2 for update', [bid, orderId])
      await x.q('select id from businesses where id = $1 for update', [bid])
      const n = (await x.one('select * from customer_credit_notes where business_id = $1 and id = $2', [bid, id]))!
      const i = (await x.one('select * from customer_invoices where business_id = $1 and id = $2', [bid, n.customer_invoice_id]))!
      if (n.source !== 'يدوي') throw new OrderRefused(x.__('الإشعار :note صدر بإلغاء طلبه — طلبه معروف.', { note: n.number }))
      const named = await x.one('select o.number from customer_credit_note_orders l left join orders o on o.id = l.order_id where l.customer_credit_note_id = $1', [id])
      if (named) throw new OrderRefused(x.__('الإشعار :note سُمّي عن الطلب :order من قبل — لا يُسمّى مرّتين.', { note: n.number, order: named.number }))
      const o = await orderFor(x, i, orderId, round3(num(n.amount)), round3(num(n.tax_amount)))
      await nameOrder(x, n, o, 'later', data.reason, c.user.id)
      await a.log('updated', `سمّى طلب الإشعار الدائن ${n.number}: ${o.number} على ${i.number} — ${data.reason}`, id, 'customer_credit_note')
      return { number: n.number, order: o.number }
    })
    return done(t('سُمّي الإشعار :note عن الطلب :order', { note: number, order }))
  })
})
