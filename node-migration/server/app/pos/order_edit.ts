/** C5 — ‎Pos\OrderEditController‎: تصحيحُ فاتورةٍ صدرت من الصندوق. الترتيبُ كما في Laravel: الميزة، فالمدخلات، فالفاتورة، فالصلاحية */
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/pos_order_edit_controller.js'
import type { RuleSet } from '../core/validation/rule_set.js'
import { LedgerRefused } from '../console/support/ledger.js'
import * as P from '../settings/permissions.js'
import { phpInt, phpTrim } from '../t5/php.js'
import { Abort, back, backErrors, notFound, type Ctx, type Reply } from './http.js'
import { answers } from './support/boutique_item.js'
import * as Fix from './support/correction.js'
import { Refused } from './support/movements.js'
import { working, type Row, type Work } from './support/work.js'

/** معاملٌ معلنٌ ‎`int`‎ في الدالّة: غيرُ العدد TypeError ‏(500) */
function intParam(v: unknown): number {
  const s = String(v), n = Math.trunc(Number(s))
  // نصٌّ عشريّ يُقبل ويُقطع كسرُه (‎1.0‎ و‎1e0‎ و‎1.5‎)
  if (!/^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[ \t\n\r\v\f]*$/.test(s) || Math.abs(n) >= 2 ** 63) throw new TypeError('Argument must be of type int, string given')
  return n
}
async function find(x: Work, c: Ctx): Promise<Row> {
  const o = await x.one('select * from orders where business_id = $1 and is_held = false and ($2::bigint is null or branch_id = $2) and number = $3 limit 1', [c.bid, c.branchId, String(c.http.params.number)])
  if (!o) throw notFound('Order')
  return o
}
async function itemOf(x: Work, order: Row, id: number): Promise<Row> {
  const i = await x.one('select * from order_items where order_id = $1 and id = $2', [order.id, id])
  if (!i) throw notFound('OrderItem')
  return i
}
type Door = {
  set: () => RuleSet; line?: boolean; feature?: boolean; field: string
  run: (f: Fix.Fix, data: any, item: Row, c: Ctx) => Promise<string>
}
async function correct(c: Ctx, request: LaravelRequest, d: Door): Promise<Reply> {
  const itemId = d.line ? intParam(c.http.params.item) : 0
  const addonId = c.http.params.addon === undefined ? null : intParam(c.http.params.addon)
  return working(c, async (x): Promise<Reply> => {
    if (d.feature && !(await x.one('select order_notes_and_edits_enabled as v from businesses where id = $1', [c.bid]))?.v) throw new Abort(404)
    const data = await request.validateSet(d.set())
    const order = await find(x, c)
    const item = d.line ? await itemOf(x, order, itemId) : {}
    if (addonId !== null) {
      item.addon = await x.one('select * from order_item_addons where order_item_id = $1 and id = $2', [item.id, addonId])
      if (!item.addon) throw notFound('OrderItemAddon')
    }
    if (!P.may(c.user, 'order.edit')) return backErrors({ permission: c.t('تصحيحُ فاتورةٍ صدرت يحتاج صلاحية — اطلبها من صاحب المتجر، أو اطلب منه التصحيح.') })
    try {
      const msg = await d.run({ x, c, order, reason: phpTrim(String(data.reason)), settle: data.settle ?? null, method: data.payment_method ?? null, pieces: answers(data.pieces) }, data, item, c)
      return back({ msg, type: 'success' })
    } catch (e) {
      if (e instanceof Refused || e instanceof LedgerRefused) return backErrors({ [d.field]: e.message })
      if (e instanceof ValidationException) return backErrors({ [d.field === 'quantity' ? 'pieces' : d.field]: Object.values(e.errors)[0][0] as unknown as string })
      throw e
    }
  })
}
const fixed = (c: Ctx, data: any, gone: string) => (phpInt(data.quantity) === 0 ? c.t(gone) : c.t('صُحّحت الفاتورة'))
type H = (c: Ctx, r: LaravelRequest) => Promise<Reply>
export const update: H = (c, r) =>
  correct(c, r, { set: rules.update, line: true, field: 'quantity', run: async (f, data, item) => { await Fix.setQuantity(f, item, phpInt(data.quantity)); return fixed(c, data, 'حُذف البند وصُحّحت الفاتورة') } })
export const addon: H = (c, r) =>
  correct(c, r, { set: rules.addon, line: true, field: 'quantity', run: async (f, data, { addon: row, ...item }) => { await Fix.setAddonQuantity(f, item, row, phpInt(data.quantity)); return fixed(c, data, 'حُذفت الإضافة وصُحّحت الفاتورة') } })
export const payment: H = (c, r) =>
  correct(c, r, { set: rules.payment, field: 'payment_method', run: async (f, data) => { await Fix.setPaymentMethod(f, data.payment_method); return c.t('صُحّحت وسيلة الدفع') } })
export const store: H = (c, r) =>
  correct(c, r, { set: rules.store, feature: true, field: 'line', run: async (f, data) => { await Fix.addLine(f, data); return c.t('أُضيف الصنف وصُحّحت الفاتورة') } })
export const replace: H = (c, r) =>
  correct(c, r, { set: rules.replace, line: true, feature: true, field: 'line', run: async (f, data, item) => { await Fix.replaceLine(f, item, data); return c.t('استُبدل الصنف وصُحّحت الفاتورة') } })
export const note: H = (c, r) =>
  correct(c, r, { set: rules.note, line: true, feature: true, field: 'line', run: async (f, data, item) => { await Fix.setNote(f, item, data.note ?? null); return c.t('عُدّلت ملاحظة المنتج') } })
export const collect: H = (c, r) =>
  correct(c, r, { set: rules.collect, feature: true, field: 'line', run: async (f, data) => { await Fix.collectBalance(f, data.payment_method); return c.t('حُصِّل المتبقّي') } })
