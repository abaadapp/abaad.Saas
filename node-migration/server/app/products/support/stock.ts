/**
 * C14 — ما يفعله حفظُ المنتج بالمخزون والدفتر: StockLedger::note وStockLosses وBranchStock::refuseOverdraw، على رفوف T5 ودفتر C3
 * (نسخةُ الدفتر الكاملة: تُكمل شجرةَ الحسابات متى نقصت، وتقرأ حسابات البوتيك). كلُّها داخل معاملة المستدعي.
 */
import { DateTime, now, stamp } from '../../console/clock.js'
import { Ctx as LedgerCtx } from '../../console/ctx.js'
import { post, type Line } from '../../console/support/ledger.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { currentBranchId } from '../../t5/shared.js'
import { roundN } from '../../t5/round.js'
import { create, first, phpInt, refuse, value, type Q, type Row } from './db.js'
import { baisaRound, rateH, split } from './boutique_money.js'

export const OPENING = 'رصيد افتتاحي', MANUAL = 'تعديل يدوي'
const LOSS_SOURCE = 'تعديل مخزون', LOSS_METHOD = 'قيد داخلي', CONSIGNED_LOSS = 'فقد قطعة أمانة'
const MOVEMENT = 'App\\Models\\InventoryMovement'

/** Demo::activeBranchId — الفرعُ المختار في الجلسة، أو أوّلُ فروع المتجر */
export async function activeBranch(c: Ctx, q: Queryable): Promise<number | null> {
  const chosen = await currentBranchId(c.bid, c.session, q)
  if (chosen !== null) return chosen
  const main = await value(q, 'select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [c.bid])
  return main === null ? null : Number(main)
}
/** سياقُ دفتر C3 على معاملةٍ مفتوحة: ما يفتحه نقطةُ حفظ */
export function ledgerOn(c: Pick<Ctx, 'locale'>, tx: Q): LedgerCtx {
  const x = new LedgerCtx(tx, c.locale, () => {})
  ;(x as unknown as { depth: number }).depth = 1
  return x
}
/** BranchStock::refuseOverdraw */
export async function refuseOverdraw(c: Ctx, tx: Q, branchId: number | null, product: Row, delta: number, field = 'quantity'): Promise<void> {
  if (!branchId || delta >= 0) return
  const have = phpInt(await value(tx, 'select quantity from branch_stocks where branch_id = $1 and product_id = $2', [branchId, product.id]))
  if (have + delta >= 0) return
  const branch = await value(tx, 'select name from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, branchId])
  throw refuse(c, {
    [field]: c.t(
      'لا يكفي رصيد الفرع «:branch» للمنتج «:product»: فيه :have وهذا التعديل ينقص :need. غيّر الفرع الحالي إلى فرعٍ يحوي الكمية أو انقل المخزون بين الفروع أوّلًا.',
      { branch: branch ?? '', product: product.name, have, need: -delta }
    ),
  })
}

type Who = Pick<Ctx, 'bid' | 'user' | 'locale'>
/** ‎`from`‎ مرجعُ القيد: الحركةُ، أو صفُّ التعديل، أو null (الجرد)؛ و‎`bears`‎ ما اختاره الموظّف في النموذج، وغيابُه شرطُ البوتيك */
export type Entry = { tx: Q; description: string; at: DateTime; branchId: number | null; from: { type: string; id: number } | null; bears?: boolean | null }
const write = (c: Who, e: Entry, source: string, lines: Line[]) =>
  post(ledgerOn(c, e.tx), {
    bid: c.bid, description: e.description, lines, date: e.at, source, branchId: e.branchId, userId: Number(c.user.id),
    from: e.from && { ...e.from, business_id: c.bid },
  })
const expense = (c: Who, e: Entry, amount: number, type: string) =>
  create(e.tx, 'expenses', {
    business_id: c.bid, branch_id: e.branchId, type, description: e.description, amount, method: LOSS_METHOD, employee_name: c.user.name,
    reference: `SHR-${stamp(e.at).replace(/[-: ]/g, '')}-${100 + Math.floor(Math.random() * 900)}`,
    spent_at: e.at.toFormat('yyyy-MM-dd'),
  })
/** StockLosses::consigned — قطعةُ البوتيك ليست أصلًا للمتجر: نقصُها دَينٌ لصاحبها إن كان شرطُه على المتجر، وإلّا فلا قيد */
export async function consigned(c: Who, e: Entry, product: Row, delta: number): Promise<boolean> {
  if (!product.boutique_id) return false
  if (delta >= 0) return true
  const boutique = await first(e.tx, 'select * from boutiques where business_id = $1 and id = $2', [c.bid, product.boutique_id])
  if (!boutique || !(e.bears ?? boutique.shop_bears_loss)) return true
  const { net } = split(baisaRound(product.price), rateH(boutique.commission_rate))
  const owed = (net * Math.abs(delta)) / 1000
  if (owed <= 0) return true
  await write(c, e, LOSS_SOURCE, [{ account: 'stock_loss', debit: owed }, { account: 'boutique_payable', credit: owed }])
  await expense(c, e, owed, CONSIGNED_LOSS)
  return true
}
type NoteOptions = { note?: string | null; post?: boolean }
/** StockLedger::note — الحركةُ ثمّ قيدُها: افتتاحيٌّ على رأس المال، أو تعديلٌ يدويٌّ فاقدًا أو زيادة. يعيد معرّفَ الحركة */
export async function note(c: Ctx, tx: Q, branchId: number | null, product: Row, delta: number, type: typeof OPENING | typeof MANUAL, o: NoteOptions = {}): Promise<number | null> {
  if (delta === 0 || !(product.tracks_stock ?? true)) return null
  const movement = await create(tx, 'inventory_movements', {
    business_id: c.bid, branch_id: branchId, product_id: product.id, product_name: product.name, sku: product.sku, type,
    quantity: (delta > 0 ? '+' : '') + delta, employee_name: c.user.name, note: o.note ?? null,
  })
  const id = Number(movement.id)
  if (o.post === false) return id
  const label = type === OPENING ? 'رصيد افتتاحي: ' : 'تعديل يدوي: '
  const e: Entry = { tx, description: c.t(label) + product.name + (o.note?.trim() ? ` — ${o.note}` : ''), at: now(), branchId, from: { type: MOVEMENT, id } }
  if (type === MANUAL && (await consigned(c, e, product, delta))) return id
  const worth = roundN(Math.abs(delta) * Number(product.cost), 3)
  if (worth <= 0) return id
  if (type === OPENING) {
    await write(c, e, OPENING, [{ account: 'inventory', debit: worth }, { account: 'capital', credit: worth }])
    return id
  }
  if (delta > 0) {
    await write(c, e, LOSS_SOURCE, [{ account: 'inventory', debit: worth }, { account: 'cogs', credit: worth }])
    return id
  }
  await write(c, e, LOSS_SOURCE, [{ account: 'other_expenses', debit: worth }, { account: 'inventory', credit: worth }])
  await expense(c, e, worth, MANUAL)
  return id
}
