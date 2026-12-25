/**
 * T5B — كتابة المخزون الفوريّة، منقولةً من Laravel:
 *   POST /admin/inventory/adjustments  ← StockAdjustmentController::store  (تعديلٌ بسبب: تلف، فقد، جرد، إهداء، تصحيح)
 *   POST /admin/inventory/stocktake    ← InventoryController::applyStocktake (جردٌ فعليّ أو كمّيّة معدومة لفرعٍ واحد)
 *   POST /admin/inventory/movements    ← InventoryController::store (حركةٌ يدويّة: تعديل يدويّ، إضافة كمّيّة، مرتجع، خصم)
 * ترتيب الأقفال كما أصلحه Laravel: رفوف الأصناف بترتيب الرقم ثمّ صفّ المتجر (#452). والرصيد المشروط جملةٌ واحدة (BranchStock::draw).
 * المدخلُ بمحرّك C1 وإعلاناته المولَّدة (قرار المالك 12-24)؛ وقطعةُ البوتيك بـStockLosses::consigned (products/support/stock.ts) والقيدُ بدفتر C3.
 * ملاحظاتٌ على Laravel موثَّقة في LARAVEL-DIFFERENCES: (ف١) التكلفة والكمّيّة في التعديلات تُقرآن قبل قفل الرفّ لا بعده.
 */
import { now as clock } from '../console/clock.js'
import * as Stock from '../core/validation/generated/admin_inventory_controller.js'
import { store as adjustmentRules } from '../core/validation/generated/admin_inventory_stock_adjustment_controller.js'
import { isArr, toInt as phpInt, type PhpValue } from '../core/validation/php.js'
import { pool, transaction, type Row } from '../products/support/db.js'
import { consigned } from '../products/support/stock.js'
import { columnDate, parseDate } from '../purchases/ctx.js'
import { logActivity } from '../settings/activity.js'
import { back, modelNotFound, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { round3, float14 } from '../t3/money.js'
import { STAMP } from '../t3/sale.js'
import * as T5 from '../t5/stock.js'
import { bookOf, C, fill, nowStamp, recordLoss, Refused, refusals } from './kit.js'

const f = (v: any): number => { const n = Number.parseFloat(String(v ?? 0)); return Number.isNaN(n) ? 0 : n }
/** ‎(int)‎ لما صدّقته القاعدة، ولمفتاح عدٍّ غير رقميّ (0 لا يجد صنفًا) */
const toInt = (v: unknown) => Number(phpInt(v as PhpValue))
/** المعرّفُ نصًّا: عددُ JavaScript يفقد ما فوق 2^53 فيخرج عن مدى bigint */
const idOf = (v: unknown) => String(phpInt(v as PhpValue))

/** ‎back()->withInput()->withErrors([$field => $msg])‎ */
const refuse = (field: string, msg: string): Reply => ({ back: true, errors: { [field]: msg } })
const texts = (c: Ctx): Record<string, string> => C.MESSAGES[c.locale === 'en' ? 'en' : 'ar']

/** Waste::normalizeDelta — «تلف» و«فقد» ينقصان دائمًا */
const WASTE = ['تلف', 'فقد']
const normalizeDelta = (reason: string, delta: number) => (WASTE.includes(reason) ? -Math.abs(delta) : delta)

const productOf = async (c: Ctx, id: string): Promise<Row> => {
  const row = (await pool(c).query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, id])).rows[0]
  if (!row) throw modelNotFound('Product', id)
  return row
}
const branchOf = async (c: Ctx, id: string): Promise<Row | null> =>
  (await pool(c).query('select id, name from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, id])).rows[0] ?? null

// ═══ POST /admin/inventory/adjustments ═══
export const adjustmentStore: Handler = async (e, request) => {
  const { bid, user } = e, M = texts(e)
  // ── التحقّق ──
  const data = await request.validateSet(adjustmentRules({ bid }))
  const branch = await branchOf(e, idOf(data.branch_id))
  if (!branch) return refuse('branch_id', M.branch_invalid)
  let product: any = await productOf(e, idOf(data.product_id))

  // ── قبل المعاملة: الإشارة فقط؛ التكلفة والكمّيّة تُقرآن من جديد بعد الأقفال (ف١ مُصلَح في Laravel #473) ──
  const delta = normalizeDelta(data.reason, toInt(data.quantity_delta))
  const at = columnDate(data.adjusted_at)!, when = parseDate(String(data.adjusted_at))
  const description = M.adj_desc + data.reason + ' — '

  const refused = await transaction(e, async (c) => {
    await T5.lockShelves(c, bid, [Number(product.id)])
    await c.query('select id from businesses where id = $1 for update', [bid])
    // الرفّ ثمّ المتجر ثمّ البطاقة: استلامٌ وقع بين القراءة الأولى والقفل يعيد تسعير الصنف وزيادة كمّيّته (READ COMMITTED يراه هنا)
    const fresh = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, product.id])).rows[0]
    if (!fresh) throw modelNotFound('Product', product.id)
    product = fresh
    const cost = round3(f(product.cost))
    const value = round3(Math.abs(delta) * cost)
    const last = (await c.query('select number from stock_adjustments where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number
    const n = last ? (Number.parseInt(String(last).slice(3), 10) || 0) + 1 : 1
    const adj = (await c.query(
      `insert into stock_adjustments (business_id, branch_id, product_id, number, quantity_delta, cost_at_time, reason, notes, created_by, adjusted_at, updated_at, created_at)
       values ($1,$2,$3,$4,$5::numeric,$6::numeric,$7,$8,$9,$10::timestamp,${STAMP},${STAMP}) returning id`,
      [bid, branch.id, product.id, 'SA-' + String(n).padStart(6, '0'), String(delta), float14(cost), data.reason, data.notes ?? null, user.id, at])).rows[0]
    // التوزيع قبل التغيير لا بعده — بالكمّيّة التي قُرئت قبل القفل (ف١)
    await T5.ensureAllocated(c, bid, product.id, Number(product.quantity))
    if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) {
      // RuntimeException داخل DB::transaction: التراجع يشمل رقم SA والتوزيع المُنشأ (Laravel لا يُبقي شيئًا)
      throw new Refused(fill(M.only_n, { branch: branch.name, n: await bookOf(c, bid, Number(product.id), Number(branch.id)) }))
    }
    if (delta > 0) await T5.adjust(c, bid, branch.id, product.id, delta)
    await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])
    await T5.note(c, { bid, branchId: branch.id, product, type: delta > 0 ? 'إضافة كمية' : 'خصم كمية', delta, employee: user.name })
    const from = { type: C.SA_MODEL as string, id: Number(adj.id) }
    const bears = data.shop_bears_loss === null || data.shop_bears_loss === undefined ? null : toInt(data.shop_bears_loss) !== 0
    if (await refusals(() => consigned(e, { tx: c, description: description + product.name, at: when, branchId: Number(branch.id), from, bears }, product, delta))) return null
    await recordLoss(c, {
      bid, value, loss: delta < 0, description: description + product.name, at: when, branchId: Number(branch.id), userId: Number(user.id), employee: user.name,
      expenseType: data.reason, sourceable: from,
    })
    return null
  }).catch((err: any) => { if (err instanceof Refused) return err.message; if (typeof err?.severity === 'string') { console.error(err); return e.t('تعذّر إتمام العمليّة الآن — أعد المحاولة، وإن تكرّر ذلك فتواصل مع الدعم.') } throw err }) // Refusal::message
  if (refused !== null) return refuse('quantity_delta', refused)

  await logActivity(pool(e), e, 'created', 'عدّل مخزون ' + product.name + ' بمقدار ' + delta + ' — ' + data.reason, { subjectId: Number(product.id) })
  return back({ msg: M.adj_saved, type: 'success' })
}

// ═══ POST /admin/inventory/stocktake ═══
export const stocktakeApply: Handler = async (e, request) => {
  const { bid, user } = e, M = texts(e)
  const data = await request.validateSet(Stock.applyStocktake())
  const loss = (data.mode ?? 'count') === 'loss'
  const branch = await branchOf(e, idOf(data.branch_id))
  if (!branch) return refuse('branch_id', M.branch_invalid)

  // بترتيب ما أُرسل لا بترتيب المفاتيح: أرقامُ SA- تتبعه
  const counts = request.input('counts')
  const entries = (isArr(counts) ? [...counts.entries()] : []).filter(([, v]) => v !== null && v !== '')

  const done = await transaction(e, async (c) => {
    await T5.lockShelves(c, bid, entries.map(([k]) => idOf(k)))
    await c.query('select id from businesses where id = $1 for update', [bid])
    const last = (await c.query('select number from stock_adjustments where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number
    let serial = last ? (Number.parseInt(String(last).slice(3), 10) || 0) + 1 : 1
    const books = await T5.books(c, bid)
    const now = await nowStamp(c)
    let adjusted = 0; let shortage = 0; let surplus = 0
    const rows: any[] = []
    for (const [k, raw] of entries) {
      const product = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, idOf(k)])).rows[0]
      if (!product) continue
      const counted = toInt(raw)
      const book = Number(books[Number(product.id)]?.[Number(branch.id)] ?? 0)
      const delta = loss ? -counted : counted - book
      if (delta === 0) continue
      await T5.ensureAllocated(c, bid, product.id, Number(product.quantity))
      await T5.adjust(c, bid, branch.id, product.id, delta)
      await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])
      await T5.note(c, { bid, branchId: branch.id, product, type: 'تسوية جرد', delta, employee: user.name })
      const cost = round3(f(product.cost))
      rows.push({
        product: product.id, number: 'SA-' + String(serial++).padStart(6, '0'), delta, cost,
        reason: loss ? 'تلف' : delta < 0 ? C.STOCKTAKE_LOSS : C.STOCKTAKE_GAIN,
        notes: loss ? fill(M.loss_note, { branch: branch.name, counted, book }) : fill(M.count_note, { branch: branch.name, book, counted }),
      })
      adjusted++
      // قطعةُ الأمانة كمّيّةٌ لا مخزونُ المحلّ: لا تدخل فاقدَ الجرد ولا زيادتَه
      if (await refusals(() => consigned(e, { tx: c, description: fill(M.count_item_desc, { branch: branch.name, n: 1 }) + ' — ' + product.name, at: clock(), branchId: Number(branch.id), from: null }, product, delta))) continue
      if (delta < 0) shortage += Math.abs(delta) * cost; else surplus += delta * cost
    }
    for (const r of rows) {
      await c.query(
        `insert into stock_adjustments (business_id, branch_id, product_id, number, quantity_delta, cost_at_time, reason, notes, created_by, adjusted_at, created_at, updated_at)
         values ($1,$2,$3,$4,$5::numeric,$6::numeric,$7,$8,$9,$10::timestamp,$10::timestamp,$10::timestamp)`,
        [bid, branch.id, r.product, r.number, String(r.delta), float14(r.cost), r.reason, r.notes, user.id, now])
    }
    const base = { bid, at: now, branchId: Number(branch.id), userId: Number(user.id), employee: user.name as string, sourceable: null }
    await recordLoss(c, { ...base, value: shortage, loss: true, description: fill(M.count_item_desc, { branch: branch.name, n: adjusted }), expenseType: 'فاقد جرد' })
    await recordLoss(c, { ...base, value: surplus, loss: false, description: fill(M.count_gain_desc, { branch: branch.name, n: adjusted }), expenseType: 'فاقد جرد' })
    return adjusted
  })
  await logActivity(pool(e), e, 'updated', (loss ? 'كمية معدومة: خصم ' : 'جرد فعلي: سوّى ') + done + ' صنفًا — فرع: ' + branch.name)
  return { to: routeUrl('admin.inventory.stocktake'), toast: { msg: fill(loss ? M.loss_toast : M.count_toast, { n: done }), type: 'success' } }
}

// ═══ POST /admin/inventory/movements ═══
export const movementStore: Handler = async (e, request) => {
  const { bid, user } = e, M = texts(e)
  const data = await request.validateSet(Stock.store())
  const product0 = await productOf(e, idOf(data.product_id))
  const branch = await branchOf(e, idOf(data.branch_id))
  if (!branch) return refuse('branch_id', M.branch_invalid)

  const outcome = await transaction(e, async (c) => {
    const product = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [bid, product0.id])).rows[0]
    if (!product) throw modelNotFound('Product', product0.id)
    await T5.ensureAllocated(c, bid, product.id, Number(product.quantity))
    const book = await bookOf(c, bid, Number(product.id), Number(branch.id))
    const qty = toInt(data.quantity)
    const delta = data.type === 'تعديل يدوي' ? Math.abs(qty) - book : (data.type === 'إضافة كمية' || data.type === 'مرتجع') ? Math.abs(qty) : -Math.abs(qty)
    if (delta === 0) return { noDiff: true } as const
    if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) return { over: fill(M.only_n, { branch: branch.name, n: await bookOf(c, bid, Number(product.id), Number(branch.id)) }) } as const
    if (delta > 0) await T5.adjust(c, bid, branch.id, product.id, delta)
    await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])
    await T5.note(c, { bid, branchId: branch.id, product, type: data.type, delta, employee: user.name })
    return { product } as const
  })
  if ('noDiff' in outcome) return back({ msg: M.no_diff, type: 'info' })
  if ('over' in outcome) return refuse('quantity', outcome.over as string)
  await logActivity(pool(e), e, 'updated', 'حركة مخزون (' + data.type + ') على: ' + outcome.product.name + ' — فرع: ' + branch.name, { subjectId: Number(outcome.product.id) })
  return { to: routeUrl('admin.inventory.index'), toast: { msg: M.move_saved, type: 'success' } }
}
