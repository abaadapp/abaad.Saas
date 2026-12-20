/**
 * T3D — المرتجع الجزئيّ لبنود بيعةٍ من الصندوق، منقولًا من Laravel:
 *   PUT /admin/orders/:number/items/:item ← OrderEditController::update ← OrderCorrection::setQuantity (إنقاصُ كمّيّة بندٍ، والصفرُ يحذفه):
 *   ردّ المخزون إلى رفّ الفرع، إعادة حساب الفاتورة (الخصم والكوبون ونصيب نقاط الاستبدال والضريبة بالبيسة)، ردّ نقاط الاستبدال الزائدة، تحديث حركة البيع،
 *   عكس قيدَي البيعة وإعادة ترحيلهما بالمبالغ الجديدة، تصحيح النقاط المكتسبة بالفرق، سطر order_edits، وسجلّ إزالة البند عند الحذف، والنشاط.
 * ما لم يُنقل (501 بلا كتابة): زيادة الكمّيّة، ميزة «تعديل أصناف الفاتورة» حين تُفتح للنشاط (تسوية الفرق بتحصيلٍ أو ردّ)، قواعد نقاط الإرجاع، بوتيك/مقاسات/إضافات/وصفات،
 *   بيعةٌ بحسابٍ بنكيّ أو رصيدٍ مستحقّ أو مسدَّد بعد البيع، قاعدة ضريبةٍ قديمة (vat_rounding غير line)، بابُ الصندوق /pos/orders/.. (device branch).
 */
import type { HttpContext } from '@adonisjs/core/http'
import { db, K, laravelBase } from '../t4/env.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from '../controllers/t4_controller.js'
import { may } from '../t4/permissions.js'
import { normalizeNumbers } from '../t2/expense.js'
import { baisa, documentTax, float14, round3 } from '../t3/money.js'
import { NotPorted, phpJson, Refused, S, STAMP } from '../t3/sale.js'
import { T } from '../t3c/consts.js'
import { D } from './consts.js'
import { Danger, setLocale } from './period.js'
import { cut, f, recordSale, reverseLive } from './ledger.js'

const isInt = (v: any) => (typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^-?\d+$/.test(v))
const norm = (v: any): any => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : Array.isArray(v) ? v.map(norm) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v)
const len = (v: string) => [...v].length
const money = (b: number) => b / 1000

// ═══ TillRedemption — نصيب نقاط الاستبدال مما بقي من البنود (أعدادٌ صحيحة كبيرة كما في Brick\Math) ═══
type Basis = { points: number; discount_baisa: number; gross_baisa: number }
const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b
export function kept(basis: Basis, grossB: number, couponB: number, nowPoints: number): { discount: number; points: number } {
  const p = BigInt(basis.points); const l = BigInt(basis.discount_baisa); const g0 = BigInt(basis.gross_baisa)
  const g = g0 > 0n ? BigInt(Math.min(grossB, Number(g0))) : BigInt(grossB)
  const room = BigInt(Math.max(0, grossB - couponB))
  const share = g0 > 0n ? (l * g) / g0 : l
  let discount = share < room ? share : room
  let points = l > 0n ? ceilDiv(p * discount, l) : g0 > 0n ? ceilDiv(p * g, g0) : p
  if (points > BigInt(nowPoints)) {
    points = BigInt(Math.max(0, nowPoints))
    discount = p > 0n ? (() => { const x = (l * points) / p; return discount < x ? discount : x })() : 0n
  }
  return { discount: Number(discount), points: Number(points < p ? points : p) }
}
const grossOf = (items: any[]) => items.reduce((s: number, i: any) => s + baisa(f(i.price)) * Math.trunc(Number(i.quantity)) + baisa(f(i.addons_total)), 0)

async function basisOf(c: any, order: any, items: any[]): Promise<Basis | null> {
  const st = order.loyalty_basis
  if (st && typeof st === 'object' && st.points != null && st.discount_baisa != null && st.gross_baisa != null) return { points: Number(st.points), discount_baisa: Number(st.discount_baisa), gross_baisa: Number(st.gross_baisa) }
  if (Number(order.redeemed_points) <= 0) return null
  const edited = (await c.query('select 1 from order_edits where order_id = $1 and kind = any($2)', [order.id, D.LINE_EDITS])).rowCount > 0
  if (edited) return null
  const loyaltyDiscount = round3(Math.max(0, f(order.discount) - f(order.coupon_discount)))
  const points = Number(order.redeemed_points)
  return { points, discount_baisa: baisa(loyaltyDiscount), gross_baisa: baisa(money(grossOf(items))) }
}

// ═══ totals — مبالغُ الفاتورة من بنودها بالمعادلة التي بيعت بها ═══
async function vatConfig(c: any, bid: number) {
  const rows = (await c.query('select key, value from settings where business_id = $1 and key = any($2)', [bid, ['vat_enabled', 'tax_mode', 'vat_rate']])).rows
  const get = (k: string) => rows.find((r: any) => r.key === k)?.value
  const glob = async (k: string) => (await c.query('select value from settings where business_id is null and key = $1 limit 1', [k])).rows[0]?.value ?? null
  const on = get('vat_enabled') !== undefined && get('vat_enabled') !== null
    ? String(get('vat_enabled')) === '1'
    : (await c.query('select (created_at is not null and created_at < $2::timestamp) as old from businesses where id = $1', [bid, S.VAT_DEFAULT_OFF_FROM])).rows[0].old
  const inclusive = (get('tax_mode') ?? (await glob('tax_mode'))) === 'inclusive'
  const rate = on ? Math.max(0, f(get('vat_rate') ?? (await glob('vat_rate')) ?? 5)) : 0
  return { on, inclusive, rate }
}

async function totals(c: any, order: any, items: any[]) {
  const bid = Number(order.business_id)
  const gross = round3(items.reduce((s: number, i: any) => s + (f(i.price) * Math.trunc(Number(i.quantity)) + f(i.addons_total)), 0))
  let discount = round3(Math.min(f(order.discount), gross))
  let couponDiscount = round3(Math.min(f(order.coupon_discount), discount))
  let points = Number(order.redeemed_points)
  const basis = points > 0 ? await basisOf(c, order, items) : null
  if (basis !== null) {
    const grossB = grossOf(items); const couponB = baisa(f(order.coupon_discount))
    const k = kept(basis, grossB, couponB, points)
    const discountB = Math.min(couponB + k.discount, grossB)
    discount = money(discountB); couponDiscount = money(Math.min(couponB, discountB)); points = k.points
  }
  const cfg = await vatConfig(c, bid)
  let tax = 0
  if (cfg.on && gross > 0) {
    if (order.vat_rounding !== D.VAT_RULE) throw new NotPorted('legacy VAT rounding rule')
    const ids = [...new Set(items.map((i: any) => i.product_id).filter((x: any) => x !== null).map(Number))]
    const products = new Map<number, any>((await c.query('select id, tax from products where business_id = $1 and id = any($2)', [bid, ids])).rows.map((p: any) => [Number(p.id), p]))
    const rows = items.map((i: any) => {
      const p = i.product_id === null ? null : products.get(Number(i.product_id)) ?? null
      return { net: baisa(f(i.price)) * Math.trunc(Number(i.quantity)) + baisa(f(i.addons_total)), rate: p === null || p.tax === null ? cfg.rate : Math.max(0, Math.min(100, f(p.tax))) }
    })
    tax = money(documentTax(rows, baisa(discount), cfg.inclusive))
  }
  tax = round3(tax)
  const subtotal = cfg.inclusive ? round3(gross - tax) : gross
  return { subtotal, discount, coupon_discount: couponDiscount, tax, total: round3(subtotal - discount + tax + f(order.delivery_fee)), redeemed_points: points }
}

const q1 = (c: any, sql: string, p: any[]) => c.query(sql, p).then((r: any) => r.rows[0])

export async function setQuantity(ctx: HttpContext, routeName: string) {
  const g = await guard(ctx, routeName, true)
  if ('stop' in g) return g.stop
  const { user, session, sid } = g
  const notPorted = (why: string) => ctx.response.status(501).send('T3D: not ported — ' + why)
  if (Object.hasOwn(session, 'impersonator_id')) return notPorted('support session')
  if (session[S.CASHIER_KEY]) return notPorted('chosen cashier')
  if ((ctx.request.header('cookie') ?? '').includes(S.DEVICE_COOKIE + '=')) return notPorted('registered till device')
  const bid = Number(user.business_id)
  const locale = await localeFor(user, session)
  const loc = locale === 'en' ? 'en' : 'ar'
  const DM = D.MESSAGES[loc]; const M = { ...S.MESSAGES[loc], ...T.MESSAGES[loc], ...DM }
  const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
  const raw = ctx.request.all() as Record<string, any>
  const redirect = () => ctx.response.redirect().status(303).toPath(back)
  const fail = async (messages: Record<string, string[]>, generic = false) => {
    if (sid) await flash(sid, { errors: { default: { format: ':message', messages } }, _old_input: raw })
    if (generic) ctx.response.header('X-T3-Generic', '1')
    return redirect()
  }

  // ── validate (قبل البحث عن الطلب) ──
  const b = normalizeNumbers(norm(raw)) as Record<string, any>
  const bad: Record<string, string[]> = {}
  const need = (k: string) => b[k] === null || b[k] === undefined
  let custom = false
  if (need('quantity')) bad.quantity = ['required']; else if (!isInt(b.quantity)) bad.quantity = ['integer']; else if (Number(b.quantity) < 0) bad.quantity = ['min']; else if (Number(b.quantity) > 9999) bad.quantity = ['max']
  if (need('reason')) { bad.reason = [DM.reason_required]; custom = true } else if (typeof b.reason !== 'string') bad.reason = ['string']; else if (len(b.reason) < 3) { bad.reason = [DM.reason_min]; custom = true } else if (len(b.reason) > 255) bad.reason = ['max']
  const pieces = b.pieces
  if (!need('pieces')) {
    if (pieces === null || typeof pieces !== 'object' || Array.isArray(pieces) || Object.keys(pieces).some((k) => !['sellable', 'damaged', 'lost'].includes(k))) bad.pieces = ['array']
    else for (const k of ['sellable', 'damaged', 'lost']) { const v = pieces[k]; if (v === null || v === undefined) continue; if (!isInt(v)) bad['pieces.' + k] = ['integer']; else if (Number(v) < 0) bad['pieces.' + k] = ['min']; else if (Number(v) > 9999) bad['pieces.' + k] = ['max'] }
  }
  if (!need('settle') && !['collected', 'due', 'refunded'].includes(String(b.settle))) bad.settle = ['in']
  if (!need('payment_method')) { if (typeof b.payment_method !== 'string') bad.payment_method = ['string']; else if (len(b.payment_method) > 50) bad.payment_method = ['max'] }
  if (need('payment_method') && ['collected', 'refunded'].includes(String(b.settle))) bad.payment_method = ['required_if']
  if (Object.keys(bad).length) return await fail(bad, !(custom && Object.keys(bad).length === 1))

  // ── الطلب والبند (404) ثمّ mayEdit ──
  const number = ctx.params.number as string
  const status404 = () => ctx.response.status(404).send('Not Found')
  const chosen = Number(session.current_branch ?? 0)
  const tillBranch = chosen > 0 && (await db.query('select 1 from branches where id = $1 and business_id = $2', [chosen, bid])).rowCount ? chosen : null
  const order0 = (await db.query(`select *, coalesce(ordered_at, created_at)::text as sold_t, (coalesce(ordered_at, created_at)::date = (now() at time zone '${K.APP_TZ}')::date) as same_day from orders where business_id = $1 and is_held = false and number = $2 ${tillBranch ? 'and branch_id = $3' : ''} limit 1`, tillBranch ? [bid, number, tillBranch] : [bid, number])).rows[0]
  if (!order0) return status404()
  const itemId = Number(ctx.params.item)
  if (!Number.isInteger(itemId)) return notPorted('non-numeric item id')
  const item0 = (await db.query('select * from order_items where order_id = $1 and id = $2', [order0.id, itemId])).rows[0]
  if (!item0) return status404()
  if (!may(user, 'order.edit')) {
    if (sid) await flash(sid, { errors: { default: { format: ':message', messages: { permission: [DM.no_permission] } } } })
    return redirect()
  }
  const newQty = Number(b.quantity); const reason = String(b.reason).trim()
  const refuse = async (msg: string) => fail({ quantity: [msg] })

  const client = await db.connect()
  setLocale(client, loc)
  try {
    // ── ما يسبق المعاملة: يوم البيع، ضريبة الإعداد، فاتورة العميل ──
    const soldOn = order0.sold_t
    if (!soldOn) return await refuse(DM.no_date)
    if (!order0.same_day) return await refuse(DM.not_same_day)
    const items0 = (await client.query('select * from order_items where order_id = $1 order by id', [order0.id])).rows
    try {
      const now = await totals(client, order0, items0)
      if (!(Math.abs(now.tax - round3(f(order0.tax))) < 0.0005)) return await refuse(DM.tax_changed)
    } catch (e) { if (e instanceof NotPorted) return notPorted(e.message); throw e }
    const billed = async (c: any) => (await c.query(`select 1 from customer_invoices i join customer_invoice_orders x on x.customer_invoice_id = i.id where x.order_id = $1 and i.status <> 'ملغاة'`, [order0.id])).rowCount > 0
    if (await billed(client)) return await refuse(DM.billed)
    const oldQty = Number(item0.quantity)
    if (newQty > oldQty) return notPorted('quantity increase')
    if (newQty === oldQty) return await refuse(DM.unchanged)
    if (newQty === 0 && items0.length <= 1) return await refuse(DM.last_line)

    // ── نطاق النقل (501 بلا كتابة) ──
    const any = async (sql: string, p: any[]) => ((await client.query(sql, p)).rowCount ?? 0) > 0
    if ((await q1(client, 'select order_notes_and_edits_enabled as on from businesses where id = $1', [bid])).on) return notPorted('invoice edits feature is on (settlement of the difference)')
    if (order0.channel !== S.CHANNEL_POS || order0.status !== S.COMPLETED) return notPorted('not a completed till sale')
    if (items0.some((i: any) => i.variant_id !== null || i.standalone_addon_id !== null || i.custom_details !== null || i.season_id !== null || i.boutique_id !== null || i.boutique_policy !== null || i.boutique_accrued !== null || i.boutique_settlement_id !== null || i.boutique_accrual_entry_id !== null || i.product_id === null || f(i.addons_total) !== 0)) return notPorted('order item beyond a plain product')
    if (await any('select 1 from order_item_addons a join order_items i on i.id = a.order_item_id where i.order_id = $1', [order0.id])) return notPorted('order has add-ons')
    if (await any('select 1 from order_item_components c join order_items i on i.id = c.order_item_id where i.order_id = $1', [order0.id])) return notPorted('order has components')
    if (await any('select 1 from recipe_items where product_id = any($1)', [items0.map((i: any) => Number(i.product_id))])) return notPorted('recipes present')
    if (await any('select 1 from boutique_component_dues where order_id = $1', [order0.id])) return notPorted('order has boutique dues')
    if (await any(`select 1 from transactions where order_id = $1 and (kind is distinct from 'sale')`, [order0.id])) return notPorted('order has settlement transactions')
    if (await any(`select 1 from point_transactions where order_id = $1 and source_key is not null and source_key not like 'till-return:%'`, [order0.id])) return notPorted('order points were corrected by a credit note')
    if (await any(`select 1 from settings where business_id = $1 and key = 'accounting_policy.loyalty_return_rules' and value is not null and value <> ''`, [bid])) return notPorted('loyalty return rules on')
    if (await any('select 1 from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null and source not in ($3, $4)', [S.SOURCEABLE, order0.id, S.SALE, S.SALE_COST])) return notPorted('order has other live journal entries')
    if (f(order0.balance_due) !== 0 || f(order0.paid_after_sale) !== 0) return notPorted('order settled after sale')

    await client.query('begin')
    try {
      await correct(client, user, order0, itemId, oldQty, newQty, reason, M, DM, ctx.request.ip(), billed)
      await client.query('commit')
    } catch (e: any) {
      await client.query('rollback')
      if (e instanceof NotPorted) return notPorted(e.message)
      // RuntimeException (والدفتر LedgerRefused/ClosedPeriod منها): back()->withErrors(['quantity' => message])
      if (e instanceof Danger || e instanceof Refused) return await refuse(e.message)
      throw e
    }
  } finally { client.release() }
  if (sid) await flash(sid, { toast: { msg: newQty === 0 ? DM.toast_line_deleted : DM.toast_fixed, type: 'success' } })
  return redirect()
}

// ═══ المعاملة: OrderCorrection::setQuantity بعد الفحوص ═══
async function correct(c: any, user: any, order0: any, itemId: number, oldQty: number, newQty: number, reason: string, M: Record<string, string>, DM: Record<string, string>, ip: string, billed: (c: any) => Promise<boolean>) {
  const bid = Number(order0.business_id)
  const STAMPQ = STAMP
  const logIn = (description: string) => c.query(
    `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
     values ($1,$2,$3,null,null,'updated','order',$4,$5,'pencil','info',$6,${STAMPQ},${STAMPQ})`, [bid, user.id, user.name, order0.id, cut(description, 255), ip])

  // lockOrder: مقفلةً، وغير ملغاة
  const order = (await c.query('select * from orders where id = $1 and business_id = $2 for update', [order0.id, bid])).rows[0]
  if (!order || order.status === K.ORDER_CANCELLED) throw new Danger(DM.order_cancelled)
  if (await billed(c)) throw new Danger(DM.billed)
  // TillRedemption::pin
  if (Number(order.redeemed_points) > 0 && !(order.loyalty_basis && typeof order.loyalty_basis === 'object')) {
    const basis = await basisOf(c, order, (await c.query('select * from order_items where order_id = $1 order by id', [order.id])).rows)
    if (basis === null) throw new Danger(DM.till_refusal)
    await c.query(`update orders set loyalty_basis = $2::json, updated_at = ${STAMPQ} where id = $1`, [order.id, `{"points":${basis.points},"discount_baisa":${basis.discount_baisa},"gross_baisa":${basis.gross_baisa}}`])
    order.loyalty_basis = basis
  }
  // البند يُقرأ ثانيةً مقفلًا
  const locked = (await c.query('select * from order_items where id = $1 for update', [itemId])).rows[0]
  if (!locked) throw new Danger(DM.line_gone)
  const wasQty = Number(locked.quantity)
  if (wasQty !== oldQty) throw new Danger(DM.line_changed)

  const totalBefore = f(order.total)
  const itemName = locked.name
  const delta = wasQty - newQty

  // moveStock: رفّ الصنف (مقفلًا) ثمّ رفّ الفرع وحركة المخزون
  const p = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null for update', [bid, locked.product_id])).rows[0]
  if (p && (p.tracks_stock ?? true)) {
    const branchId = order.branch_id
    if (branchId && !(await c.query('select 1 from branch_stocks where product_id = $1 limit 1', [p.id])).rowCount) {
      const main = (await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
      if (main) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMPQ},${STAMPQ})`, [bid, main, p.id, p.quantity])
    }
    await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMPQ} where id = $1`, [p.id, delta])
    if (branchId) {
      const moved = await c.query(`update branch_stocks set quantity = quantity + $3, updated_at = ${STAMPQ} where branch_id = $1 and product_id = $2`, [branchId, p.id, delta])
      if (!moved.rowCount) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMPQ},${STAMPQ})`, [bid, branchId, p.id, delta])
    }
    await c.query(`insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, updated_at, created_at) values ($1,$2,$3,$4,$5,'تعديل فاتورة',$6,$7,null,${STAMPQ},${STAMPQ})`,
      [bid, branchId, p.id, p.name, p.sku, '+' + delta, user.name])
  }

  // البند: حذفٌ (مع سجلّ الإزالة) أو كمّيّة جديدة
  let removed: any = null
  if (newQty === 0) {
    removed = await captureRemoval(c, itemId)
    await c.query('delete from order_items where id = $1', [itemId])
  } else {
    await c.query(`update order_items set quantity = $2, total = $3::numeric, updated_at = ${STAMPQ} where id = $1`, [itemId, newQty, float14(round3(f(locked.price) * newQty))])
  }

  // recompute + TillRedemption::giveBack
  const items = (await c.query('select * from order_items where order_id = $1 order by id', [order.id])).rows
  const pointsBefore = Number(order.redeemed_points)
  const t = await totals(c, order, items)
  await c.query(`update orders set subtotal = $2::numeric, discount = $3::numeric, coupon_discount = $4::numeric, tax = $5::numeric, total = $6::numeric, redeemed_points = $7, updated_at = ${STAMPQ} where id = $1`,
    [order.id, float14(t.subtotal), float14(t.discount), float14(t.coupon_discount), float14(t.tax), float14(t.total), t.redeemed_points])
  const back = pointsBefore - t.redeemed_points
  if (back > 0 && order.customer_id) {
    const cu = (await c.query('select * from customers where id = $1 and business_id = $2 and deleted_at is null for update', [order.customer_id, bid])).rows[0]
    if (cu) {
      const now = (await c.query(`update customers set points = points + $2, updated_at = ${STAMPQ} where id = $1 returning points`, [cu.id, back])).rows[0].points
      await c.query(`insert into point_transactions (business_id, customer_id, order_id, type, points, balance_after, note, source_key, updated_at, created_at) values ($1,$2,$3,'earn',$4,$5,$6,$7,${STAMPQ},${STAMPQ})`,
        [bid, cu.id, order.id, back, Number(now), 'ردّ نقاط بنودٍ أُرجعت من الفاتورة ' + order.number, `till-return:${order.id}:${pointsBefore}-${t.redeemed_points}`])
    }
  }
  const after = (await c.query('select * from orders where id = $1', [order.id])).rows[0]

  // settleChange بلا ميزة التسوية: absorb (لا متبقّي) + assertPaidAtSaleStands (لا يتجاوز)
  if (round3(f(after.total) - f(after.balance_due) - f(after.paid_after_sale)) < -0.0005) throw new Danger(DM.paid_at_sale)

  // syncTransaction
  await c.query(`update transactions set amount = $2::numeric, tax_amount = $3::numeric, updated_at = ${STAMPQ} where order_id = $1 and deleted_at is null and (kind is null or kind = 'sale')`, [order.id, float14(Math.max(0, round3(f(after.total) - f(after.balance_due) - f(after.paid_after_sale)))), float14(f(after.tax))])

  // syncBooks: عكس القيود الحيّة ثمّ ترحيلها من الفاتورة بعد تصحيحها
  await reverseLive(c, bid, Number(user.id), Number(order.id), M, DM.fix_prefix + reason)
  await recordSale(c, bid, Number(order.id), M)

  // syncLoyalty: المكتسَبة تتبع الإجماليّ الجديد بالفرق
  if (after.customer_id) {
    const cu = (await c.query('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [bid, after.customer_id])).rows[0]
    if (cu) {
      const sets = (await c.query('select key, value from settings where business_id = $1 and key = any($2)', [bid, ['loyalty_earn_rate', 'loyalty_enabled']])).rows
      const rate = f(sets.find((r: any) => r.key === 'loyalty_earn_rate')?.value ?? 5)
      const enabled = String(sets.find((r: any) => r.key === 'loyalty_enabled')?.value ?? '1') !== '0'
      const should = enabled && rate > 0 ? Math.floor(f(after.total) * rate) : 0
      let d = should - Number(after.points_earned)
      if (d !== 0) {
        d = Math.max(d, -Number(cu.points))
        if (d !== 0) {
          const now = (await c.query(`update customers set points = points + $2, updated_at = ${STAMPQ} where id = $1 returning points`, [cu.id, d])).rows[0].points
          await c.query(`insert into point_transactions (business_id, customer_id, order_id, type, points, balance_after, note, updated_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,${STAMPQ},${STAMPQ})`,
            [bid, cu.id, order.id, d > 0 ? 'earn' : 'redeem', d > 0 ? d : -Math.abs(d), Number(now), 'تصحيح فاتورة ' + order.number])
          await c.query(`update orders set points_earned = $2, updated_at = ${STAMPQ} where id = $1`, [order.id, Number(after.points_earned) + d])
        }
      }
    }
  }

  // سطر التصحيح، فسجلّ الإزالة، فالنشاط
  const edit = (await c.query(
    `insert into order_edits (business_id, order_id, order_item_id, kind, subject, qty_before, qty_after, order_total_before, order_total_after, reason, user_id, employee_name, updated_at, created_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8::numeric,$9::numeric,$10,$11,$12,${STAMPQ},${STAMPQ}) returning id`,
    [bid, order.id, newQty === 0 ? null : itemId, D.LINE_KIND, cut(itemName, 255), wasQty, newQty, float14(totalBefore), float14(f(after.total)), reason, user.id, user.name])).rows[0]
  if (removed) {
    const rid = (await c.query(`insert into order_line_removals (business_id, order_id, order_edit_id, kind, removed_table, removed_id, snapshot, reason, user_id, employee_name, updated_at, created_at) values ($1,$2,$3,$4,'order_items',$5,$6,$7,$8,$9,${STAMPQ},${STAMPQ}) returning id`,
      [bid, order.id, edit.id, D.REMOVAL_LINE, itemId, removed.snapshot, cut(reason, 255), user.id, user.name])).rows[0].id
    for (const [table, column, rowId] of removed.links) await c.query('insert into order_line_removal_links (order_line_removal_id, table_name, column_name, row_id) values ($1,$2,$3,$4)', [rid, table, column, rowId])
  }
  await logIn(newQty === 0 ? 'حذف بند «' + itemName + '» من الفاتورة ' + order.number + ' — ' + reason : 'عدّل كمية «' + itemName + '» في الفاتورة ' + order.number + ' من ' + wasQty + ' إلى ' + newQty + ' — ' + reason)
}

// ═══ OrderLineRemovals::capture لبندٍ بسيط (صفٌّ ومؤشّراتٌ إليه) ═══
const POINTERS: Record<string, string> = { boutique_component_dues: 'order_item_id', customer_invoice_items: 'order_item_id', reviews: 'order_item_id', boutique_returns: 'order_item_id', order_edits: 'order_item_id', boutique_return_nettings: 'order_item_id', boutique_piece_checks: 'order_item_id', boutique_sheet_holds: 'order_item_id' }
async function captureRemoval(c: any, id: number) {
  // الصفُّ كما يقرؤه PDO: الصحيحة أعدادٌ، والعشريّة وغيرها نصوص (أعمدة json نصًّا)، والمنطقيّ true/false
  const res = await c.query({ text: 'select * from order_items where id = $1', values: [id], types: { getTypeParser: () => (v: string) => v } })
  const row: Record<string, any> = {}
  res.fields.forEach((fl: any) => {
    const v = res.rows[0][fl.name]
    row[fl.name] = v === null ? null : [20, 21, 23].includes(fl.dataTypeID) ? Number(v) : fl.dataTypeID === 16 ? v === 't' : v
  })
  const links: [string, string, number][] = []
  for (const [table, column] of Object.entries(POINTERS)) for (const r of (await c.query(`select id from "${table}" where "${column}" = any($1) order by id`, [[id]])).rows) links.push([table, column, Number(r.id)])
  return { snapshot: phpJson({ row, children: [] }), links }
}
