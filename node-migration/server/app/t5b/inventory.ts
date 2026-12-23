/**
 * T5B — كتابة المخزون الفوريّة، منقولةً من Laravel:
 *   POST /admin/inventory/adjustments  ← StockAdjustmentController::store  (تعديلٌ بسبب: تلف، فقد، جرد، إهداء، تصحيح)
 *   POST /admin/inventory/stocktake    ← InventoryController::applyStocktake (جردٌ فعليّ أو كمّيّة معدومة لفرعٍ واحد)
 *   POST /admin/inventory/movements    ← InventoryController::store (حركةٌ يدويّة: تعديل يدويّ، إضافة كمّيّة، مرتجع، خصم)
 * ترتيب الأقفال كما أصلحه Laravel: رفوف الأصناف بترتيب الرقم ثمّ صفّ المتجر (#452). والرصيد المشروط جملةٌ واحدة (BranchStock::draw).
 * 501 بلا كتابة: قطعةُ بوتيك (StockLosses::consigned)، وحساب نظامٍ ناقص (يُنشئه Laravel كسولًا)، وصيغة تاريخٍ غير YYYY-MM-DD.
 * ملاحظاتٌ على Laravel موثَّقة في LARAVEL-DIFFERENCES: (ف١) التكلفة والكمّيّة في التعديلات تُقرآن قبل قفل الرفّ لا بعده.
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db } from '../t4/env.js'
import { stampLive } from '../settings/activity.js'
import * as T5 from '../t5/stock.js'
import { STAMP } from '../t3/sale.js'
import { round3, float14 } from '../t3/money.js'
import { Bad, bookOf, ClosedPeriod, C, enter, fill, NotPorted, nowStamp, one, notPorted, recordLoss, Refused, rules, tx } from './kit.js'

const f = (v: any): number => { const n = Number.parseFloat(String(v ?? 0)); return Number.isNaN(n) ? 0 : n }
const toInt = (v: any) => Math.trunc(Number(String(v).trim()))
/** (int) "abc" في PHP: البادئة الرقميّة أو 0 — مفتاح عدّ غير رقميّ لا يجد صنفًا (Laravel يردّ 302 لا 500) */
const phpKey = (k: string) => { const m = /^\s*[+-]?\d+/.exec(k); return m ? Number(m[0]) : 0 }

/** Waste::normalizeDelta — «تلف» و«فقد» ينقصان دائمًا */
const WASTE = ['تلف', 'فقد']
const normalizeDelta = (reason: string, delta: number) => (WASTE.includes(reason) ? -Math.abs(delta) : delta)

const productsOf = async (bid: number, id: number, withTrashed = false) =>
  (await db.query(`select * from products where business_id = $1 and id = $2${withTrashed ? '' : ' and deleted_at is null'}`, [bid, id])).rows[0] ?? null
const branchOf = async (bid: number, id: number) => (await db.query('select id, name from branches where business_id = $1 and id = $2 and deleted_at is null', [bid, id])).rows[0] ?? null

class Gone extends Error {}
// ═══ POST /admin/inventory/adjustments ═══
export async function adjustmentStore(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.inventory.adjustments.store', 'stock.adjust')
  if ('stop' in e) return e.stop
  const { bid, M, body, user } = e
  try {
    // ── التحقّق ──
    const pid = body.product_id
    const productExists = pid !== null && pid !== undefined && /^\d+$/.test(String(pid).trim()) && !!(await productsOf(bid, Number(pid), true))
    const errors = rules(body, {
      branch_id: ['required', 'integer'],
      product_id: ['required', 'ext'],
      quantity_delta: ['required', 'integer', 'not_in:0'],
      reason: ['required', `in:${C.REASONS.join(',')}`],
      notes: ['nullable', 'string', 'max:500'],
      adjusted_at: ['required', 'date'],
      shop_bears_loss: ['sometimes', 'nullable', 'boolean'],
    }, e.locale, { 'quantity_delta.not_in': M.zero_delta, 'quantity_delta.integer': M.delta_integer, 'branch_id.required': M.branch_required },
    { product_id: productExists ? [] : ['exists'] })
    if (Object.keys(errors).length) return await e.fail(new Bad(errors))

    const branch = await branchOf(bid, toInt(body.branch_id))
    if (!branch) return await e.fail(one('branch_id', M.branch_invalid))
    let product = await productsOf(bid, toInt(pid))
    if (!product) return ctx.response.status(404).send('Not Found')
    if (product.boutique_id !== null) throw new NotPorted('boutique product (StockLosses::consigned)')

    // ── قبل المعاملة: الإشارة فقط؛ التكلفة والكمّيّة تُقرآن من جديد بعد الأقفال (ف١ مُصلَح في Laravel #473) ──
    const delta = normalizeDelta(body.reason, toInt(body.quantity_delta))
    const at = `${body.adjusted_at} 00:00:00`

    const refused = await tx(e.locale, async (c) => {
      await T5.lockShelves(c, bid, [Number(product.id)])
      await c.query('select id from businesses where id = $1 for update', [bid])
      // الرفّ ثمّ المتجر ثمّ البطاقة: استلامٌ وقع بين القراءة الأولى والقفل يعيد تسعير الصنف وزيادة كمّيّته (READ COMMITTED يراه هنا)
      const fresh = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, product.id])).rows[0]
      if (!fresh) throw new Gone()
      product = fresh
      const cost = round3(f(product.cost))
      const value = round3(Math.abs(delta) * cost)
      const last = (await c.query('select number from stock_adjustments where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number
      const n = last ? (Number.parseInt(String(last).slice(3), 10) || 0) + 1 : 1
      const adj = (await c.query(
        `insert into stock_adjustments (business_id, branch_id, product_id, number, quantity_delta, cost_at_time, reason, notes, created_by, adjusted_at, updated_at, created_at)
         values ($1,$2,$3,$4,$5::numeric,$6::numeric,$7,$8,$9,$10::timestamp,${STAMP},${STAMP}) returning id`,
        [bid, branch.id, product.id, 'SA-' + String(n).padStart(6, '0'), String(delta), float14(cost), body.reason, body.notes ?? null, user.id, at])).rows[0]
      // التوزيع قبل التغيير لا بعده — بالكمّيّة التي قُرئت قبل القفل (ف١)
      await T5.ensureAllocated(c, bid, product.id, Number(product.quantity))
      if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) {
        // RuntimeException داخل DB::transaction: التراجع يشمل رقم SA والتوزيع المُنشأ (Laravel لا يُبقي شيئًا)
        throw new Refused(fill(M.only_n, { branch: branch.name, n: await bookOf(c, bid, Number(product.id), Number(branch.id)) }))
      }
      if (delta > 0) await T5.adjust(c, bid, branch.id, product.id, delta)
      await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])
      await T5.note(c, { bid, branchId: branch.id, product, type: delta > 0 ? 'إضافة كمية' : 'خصم كمية', delta, employee: user.name })
      await recordLoss(c, {
        bid, value, loss: delta < 0, description: M.adj_desc + body.reason + ' — ' + product.name, at, branchId: Number(branch.id), userId: Number(user.id), employee: user.name,
        expenseType: body.reason, sourceable: { type: C.SA_MODEL, id: Number(adj.id) },
      })
      return null
    }).catch((err: any) => { if (err instanceof Refused) return err.message; if (err instanceof Gone) return Gone; throw err })
    if (refused === Gone) return ctx.response.status(404).send('Not Found') // findOrFail
    if (typeof refused === 'string' && refused) return await e.fail(one('quantity_delta', refused))

    await e.log('created', 'عدّل مخزون ' + product.name + ' بمقدار ' + delta + ' — ' + body.reason, Number(product.id))
    await stampLive(db, bid) // LiveStamp::flush: كتابة المخزون وسجلّ النشاط تحرّكان ختم المتجر
    await e.toast(M.adj_saved, 'success')
    return e.back()
  } catch (err) {
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}

// ═══ POST /admin/inventory/stocktake ═══
export async function stocktakeApply(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.inventory.stocktake.apply', 'stock.count')
  if ('stop' in e) return e.stop
  const { bid, M, body, user } = e
  try {
    const counts = body.counts
    const errors = rules(body, {
      branch_id: ['required', 'integer'],
      mode: ['nullable', 'in:count,loss'],
      counts: ['required', 'array'],
    }, e.locale, { 'branch_id.required': M.count_branch_required })
    // counts.*: ['nullable','integer','min:0']
    if (!errors.counts && counts !== null && typeof counts === 'object') {
      for (const [k, v] of Object.entries(counts as Record<string, any>)) {
        const sub = rules({ [`counts.${k}`]: v }, { [`counts.${k}`]: ['nullable', 'integer', 'min:0'] }, e.locale)
        Object.assign(errors, sub)
      }
    }
    if (Object.keys(errors).length) return await e.fail(new Bad(errors))
    const loss = (body.mode ?? 'count') === 'loss'
    const branch = await branchOf(bid, toInt(body.branch_id))
    if (!branch) return await e.fail(one('branch_id', M.branch_invalid))

    // قبل أيّ كتابة: قطع البوتيك لا تُنقل (consigned)
    const entries = Object.entries(counts as Record<string, any>).filter(([, v]) => v !== null && v !== '')
    const ids = entries.map(([k]) => phpKey(k))
    if (ids.length && (await db.query('select 1 from products where business_id = $1 and id = any($2) and deleted_at is null and boutique_id is not null limit 1', [bid, ids])).rowCount) throw new NotPorted('boutique product (StockLosses::consigned)')

    const done = await tx(e.locale, async (c) => {
      await T5.lockShelves(c, bid, entries.map(([k]) => phpKey(k)))
      await c.query('select id from businesses where id = $1 for update', [bid])
      const last = (await c.query('select number from stock_adjustments where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number
      let serial = last ? (Number.parseInt(String(last).slice(3), 10) || 0) + 1 : 1
      const books = await T5.books(c, bid)
      const now = await nowStamp(c)
      let adjusted = 0; let shortage = 0; let surplus = 0
      const rows: any[] = []
      for (const [k, raw] of entries) {
        const product = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, phpKey(k)])).rows[0]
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
    }).catch((err: any) => { if (err instanceof Refused) return err; throw err })
    if (done instanceof Refused) throw done

    await e.log('updated', (loss ? 'كمية معدومة: خصم ' : 'جرد فعلي: سوّى ') + done + ' صنفًا — فرع: ' + branch.name)
    await stampLive(db, bid) // LiveStamp::flush: كتابة المخزون وسجلّ النشاط تحرّكان ختم المتجر
    await e.toast(fill(loss ? M.loss_toast : M.count_toast, { n: done as number }), 'success')
    return e.to('/admin/inventory/stocktake')
  } catch (err) {
    if (err instanceof ClosedPeriod) return await e.closed(err.message)
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}

// ═══ POST /admin/inventory/movements ═══
export async function movementStore(ctx: HttpContext) {
  const e = await enter(ctx, 'admin.inventory.store', 'stock.adjust')
  if ('stop' in e) return e.stop
  const { bid, M, body, user } = e
  try {
    const errors = rules(body, {
      product_id: ['required', 'integer'],
      branch_id: ['required', 'integer'],
      type: ['required', 'string', 'max:50'],
      quantity: ['required', 'integer'],
      note: ['nullable', 'string', 'max:255'],
    }, e.locale, { 'branch_id.required': M.branch_required })
    if (Object.keys(errors).length) return await e.fail(new Bad(errors))
    const product0 = await productsOf(bid, toInt(body.product_id))
    if (!product0) return ctx.response.status(404).send('Not Found')
    const branch = await branchOf(bid, toInt(body.branch_id))
    if (!branch) return await e.fail(one('branch_id', M.branch_invalid))

    const outcome = await tx(e.locale, async (c) => {
      const product = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [bid, product0.id])).rows[0]
      if (!product) return { notFound: true } as const
      await T5.ensureAllocated(c, bid, product.id, Number(product.quantity))
      const book = await bookOf(c, bid, Number(product.id), Number(branch.id))
      const qty = toInt(body.quantity)
      const delta = body.type === 'تعديل يدوي' ? Math.abs(qty) - book : (body.type === 'إضافة كمية' || body.type === 'مرتجع') ? Math.abs(qty) : -Math.abs(qty)
      if (delta === 0) return { noDiff: true } as const
      if (!(await T5.draw(c, branch.id, product.id, Math.max(0, -delta)))) return { over: fill(M.only_n, { branch: branch.name, n: await bookOf(c, bid, Number(product.id), Number(branch.id)) }) } as const
      if (delta > 0) await T5.adjust(c, bid, branch.id, product.id, delta)
      await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [product.id, delta])
      await T5.note(c, { bid, branchId: branch.id, product, type: body.type, delta, employee: user.name })
      return { product } as const
    })
    if ('notFound' in outcome) return ctx.response.status(404).send('Not Found')
    if ('noDiff' in outcome) { await e.toast(M.no_diff, 'info'); return e.back() }
    if ('over' in outcome) return await e.fail(one('quantity', outcome.over as string))
    // Activity::log بعد المعاملة؛ الكمّيّة الجديدة في الوصف لا تظهر
    await e.log('updated', 'حركة مخزون (' + body.type + ') على: ' + outcome.product.name + ' — فرع: ' + branch.name, Number(outcome.product.id))
    await stampLive(db, bid) // LiveStamp::flush: كتابة المخزون وسجلّ النشاط تحرّكان ختم المتجر
    await e.toast(M.move_saved, 'success')
    return e.to('/admin/inventory')
  } catch (err) {
    if (err instanceof NotPorted) return notPorted(ctx, err.message)
    throw err
  }
}
