/**
 * C5 — بيعُ الصندوق وتعليقُه: PosController::checkout وcompleteSale وhold. المالُ يُحسب هنا من القاعدة، وما ترسله الشاشةُ يُقارَن به لا يُؤخذ منه.
 * ترتيبُ الأقفال ترتيبُ Laravel: السلّةُ المعلّقة، الرفوف، الكوبون، ثمّ صفُّ المتجر.
 */
import { ValidationException, type LaravelRequest } from '../core/validation/index.js'
import { toJs } from '../core/validation/php.js'
import type { RuleSet } from '../core/validation/rule_set.js'
import * as rules from '../core/validation/generated/pos_pos_controller.js'
import { DateTime, stamp } from '../console/clock.js'
import { env } from '../console/ctx.js'
import { newOrderMail, push } from '../console/laravel_queue.js'
import { recordSale } from '../console/support/books.js'
import { LedgerRefused } from '../console/support/ledger.js'
import { mayShare } from '../orders/support/portal.js'
import * as RC from '../reports/money.js'
import { filled, fl, r3 } from '../reports/php.js'
import { servicePurchased } from '../settings/business.js'
import * as P from '../settings/permissions.js'
import { conn, scalar } from './support/conn.js'
import { baisa } from '../t3/money.js'
import { quote, type Rules } from '../t3/loyalty.js'
import { NotPorted } from '../t3/sale.js'
import { phpTrim } from '../t5/php.js'
import { units } from '../t5/round.js'
import { move } from '../t5/stock.js'
import type { Ctx, Reply } from './http.js'
import { C } from './constants.js'
import * as Cashier from './support/cashier.js'
import * as Coupons from './support/coupons.js'
import * as Dues from './support/dues.js'
import * as Flags from './support/flags.js'
import { customOccasions } from './support/flower.js'
import { json } from './support/json.js'
import * as L from './support/lines.js'
import * as Loyalty from './support/loyalty.js'
import { afterCollected, assertAllowed, collect, invoiceFor } from './support/on_account.js'
import * as Shop from './support/shop.js'
import * as Ticket from './support/ticket.js'
import { working, type Row, type Work } from './support/work.js'
import { heldOrder, money, reportCtx } from './writes.js'

const NOW = `date_trunc('second', now() at time zone 'Asia/Muscat')`
const refuse = (c: Ctx, errors: Record<string, string | string[]>) => ValidationException.withMessages(errors, c.locale)
/** ValidationException بما يُضاف إلى جسم 422 (TotalChanged وRedemptionChanged) */
class Changed extends Error {
  constructor(readonly key: string, readonly msg: string, readonly extra: Row) { super(msg) }
}
const intOf = (v: unknown): number => Math.trunc(fl(v))
const blank = (v: unknown) => !filled(v === null || v === undefined ? null : String(v))

// ── FlowerOrder ──
const checkoutRules = async (c: Ctx): Promise<RuleSet> => rules.checkout({ customOccasions: await customOccasions(c.bid) })
async function validate(c: Ctx, request: LaravelRequest, set: RuleSet): Promise<Row> {
  const php = await request.validator(set.rules, set.messages?.[c.locale]).validatePhp()
  return { ...(php.size ? toJs(php) : {}), items: L.itemsOf(php) }
}
function flowerErrors(c: Ctx, d: Row): Record<string, string> {
  const e: Record<string, string> = {}
  const F = C.FLOWER
  if (!blank(d.fulfillment_type) && blank(d.scheduled_for)) e.scheduled_for = c.t('موعد التسليم مطلوب للطلبات التي تُجهَّز.')
  if (!blank(d.scheduled_for)) {
    if (blank(d.fulfillment_type)) e.fulfillment_type = c.t('حدّد نوع التنفيذ: توصيل أو استلام من المحل.')
    if (blank(d.customer) || phpTrim(String(d.customer)) === F.WALK_IN) e.customer = c.t('اسم العميل مطلوب للطلبات التي تُجهَّز.')
  }
  if (d.fulfillment_type !== F.DELIVERY) return e
  if (blank(d.recipient_name)) e.recipient_name = c.t('اسم المستلِم مطلوب لطلبات التوصيل.')
  if (blank(d.recipient_phone)) e.recipient_phone = c.t('رقم المستلِم مطلوب لطلبات التوصيل.')
  if (blank(d.delivery_address)) e.delivery_address = c.t('عنوان التوصيل مطلوب لطلبات التوصيل.')
  return e
}
const flowerColumns = (d: Row): Row =>
  Object.fromEntries((C.FLOWER.FIELDS as string[]).filter((f) => Object.hasOwn(d, f)).map((f) => [f, f === 'hide_sender' ? L.truthy(d[f]) : f === 'scheduled_for' ? (d[f] === null ? null : L.moment(d[f])) : d[f]]))

// ── رقمُ الفاتورة ولقطتُها ──
/** Snapshot::capture */
async function capture(c: Ctx, s: Shop.Settings): Promise<Row> {
  const b = c.shop.business
  const cur = await RC.baseCurrency(reportCtx(c))
  const text = (k: string) => phpTrim(String(b[k] ?? ''))
  return {
    v: C.SNAPSHOT.VERSION, seller: Object.fromEntries(['name', 'name_en', 'type', 'city', 'address', 'phone', 'email'].map((k) => [k, text(k)])), vat: phpTrim(s.vat_number ?? ''), cr: phpTrim(s.cr_number ?? ''),
    currency: { code: cur.code, symbol: cur.symbol, rate: cur.rate, is_base: true, decimals: cur.decimals, before: cur.before }, template: C.SNAPSHOT.TEMPLATE,
  }
}
const salePrefix = (s: Shop.Settings): string => { const p = phpTrim(s.inv_prefix ?? 'INV-').replace(/[%_\\]/g, ''); return p === '' ? 'INV-' : [...p].slice(0, 12).join('') }
/** OrderNumbers::createNumbered — يُعاد الترقيمُ إن سبق إليه غيرُه، حتى خمسٍ */
async function createNumbered(x: Work, c: Ctx, row: Row, prefix: string, start = 1): Promise<Row> {
  // الموضعُ في SQL بطول البادئة بايتاتٍ (strlen) والقطعُ بالحروف: بادئةٌ عربيّة تُقطع كما يقطعها Laravel
  const at = Buffer.byteLength(prefix) + 1
  for (let i = 1; ; i++)
    try {
      return await x.tx(async () => {
        const last = await x.one(`select number from orders where business_id = $1 and number::text like $2 order by nullif(regexp_replace(substring(number from ${at}), '\\D', '', 'g'), '')::bigint desc limit 1`, [c.bid, prefix + '%'])
        const n = last ? Number.parseInt(Buffer.from(last.number).subarray(at - 1).toString(), 10) || 0 : Math.max(0, start - 1)
        return x.insert('orders', { number: prefix + String(n + 1).padStart(6, '0'), vat_rounding: C.VAT_RULE, ...row })
      })
    } catch (e: any) {
      if (e?.code !== '23505' || i === 5) throw e
    }
}
async function branchOf(x: Work, c: Ctx): Promise<{ id: number | null; name: string }> {
  const b = c.activeBranchId === null ? null : await x.one('select id, name from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, c.activeBranchId])
  return { id: b?.id ?? null, name: b?.name ?? 'الفرع الرئيسي' }
}
/** StockLedger::move */
async function takeOff(x: Work, c: Ctx, branchId: number | null, used: Map<number, number>, type: string, employee: string, note: string | null) {
  const deltas = [...used].filter(([, q]) => q !== 0).sort((a, b) => a[0] - b[0])
  if (!deltas.length) return
  const rows = new Map((await x.q('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [c.bid, deltas.map(([id]) => id)])).map((p) => [p.id as number, p]))
  for (const [id, q] of deltas) await move(x.pg, { bid: c.bid, branchId, product: rows.get(id), delta: -q, type, employee, note })
}
const whole = (m: Map<number, number>) => new Map([...m].map(([id, q]) => [id, units(q)]))

// ── الولاء ──
type Redeem = { points: number; discount: number; replay: boolean; base: number; coupon: number }
async function redemptionChanged(x: Work, c: Ctx, r: Rules, customer: Row, base: number, coupon: number): Promise<Changed> {
  const balance = (await x.one('select points from customers where id = $1 and business_id = $2 and deleted_at is null', [customer.id, c.bid]))?.points ?? 0
  const offer = quote(r, balance, base, coupon, null)
  const say = await RC.moneyOf(reportCtx(c))
  const msg = offer.points > 0
    ? c.t('تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، والخصم المتاح :discount مقابل :points نقطة. أكّد من جديد قبل الدفع.', { balance, discount: say(offer.discount), points: offer.points })
    : c.t('تغيّر رصيد نقاط العميل أو قواعد الاستبدال — الرصيد الآن :balance نقطة، ولا خصمَ بالنقاط على هذه الفاتورة. أكمل البيع بلا خصم.', { balance })
  return new Changed('redeem_points', msg, { loyalty: { balance, points: offer.points, discount: offer.discount, reason: offer.reason, settings: Shop.tillSettings(r) } })
}
/** ما وافق عليه الكاشيرُ من خصم النقاط: يُثبَّت أو يُردّ؛ وبيعةُ الطابور قُبض ثمنُها فتُكتب كما قُبضت وتُراجَع */
async function resolveRedemption(x: Work, c: Ctx, r: Rules, customer: Row | null, base: number, coupon: number, d: Row): Promise<Redeem> {
  const none: Redeem = { points: 0, discount: 0, replay: false, base, coupon }
  const requested = intOf(d.redeem_points)
  if (!customer || requested <= 0) return none
  const agreed = (d.redeem_discount ?? null) === null ? null : fl(d.redeem_discount)
  if (agreed !== null && !L.truthy(d.replay)) {
    const q = quote(r, customer.points, base, coupon, requested)
    if (q.points !== requested || Math.abs(q.discount - r3(agreed)) > 0.0005) throw await redemptionChanged(x, c, r, customer, base, coupon)
    return { ...none, points: requested, discount: q.discount }
  }
  if (agreed === null) {
    const q = quote(r, requested, base, coupon, requested)
    return q.points > 0 ? { ...none, points: q.points, discount: q.discount, replay: true } : none
  }
  return { ...none, points: requested, discount: r3(Math.max(0, Math.min(r3(agreed), r3(base - coupon)))), replay: true }
}
async function recordLoyalty(x: Work, c: Ctx, r: Rules, order: Row, customer: Row | null, redeem: Redeem): Promise<{ earned: number; redeemed: number; balance: number | null }> {
  if (!customer || !r.on) return { earned: 0, redeemed: 0, balance: null }
  const note = 'استبدال عند البيع — فاتورة ' + order.number
  let spent = 0
  if (redeem.points > 0 && redeem.replay) spent = r.redeem ? await Loyalty.spendUpTo(x, customer, redeem.points, note, order.id) : 0
  else if (redeem.points > 0) {
    if (!(await Loyalty.spend(x, customer, redeem.points, note, order.id))) throw await redemptionChanged(x, c, r, customer, redeem.base, redeem.coupon)
    spent = redeem.points
  }
  const earned = r.earn_rate > 0 ? Math.floor(fl(order.total) * r.earn_rate) : 0
  if (earned > 0) await Loyalty.earn(x, customer, earned, 'اكتساب من الشراء — فاتورة ' + order.number, order.id)
  const discount = spent > 0 ? r3(Math.max(0, fl(order.discount) - fl(order.coupon_discount))) : 0
  const basis = spent > 0 ? json({ points: spent, discount_baisa: baisa(discount), gross_baisa: baisa(redeem.base) }) : null
  await x.q(`update orders set points_earned = $2, redeemed_points = $3, loyalty_basis = $4, updated_at = ${NOW} where id = $1`, [order.id, earned, spent, basis])
  return { earned, redeemed: spent, balance: (await x.one('select points from customers where id = $1', [customer.id]))!.points }
}
/** بيعةٌ وصلت بعد انقطاع: ما خالف فيها قواعدَ اليوم يُكتب عليها للمراجعة — والمبلغُ المقبوض لا يُمسّ */
async function reviewOffline(x: Work, r: Rules, order: Row, redeem: Redeem, spent: number, d: Row): Promise<void> {
  const requested = redeem.points
  const discount = r3(redeem.discount)
  const live = r.on && r.redeem
  const reasons: string[] = []
  let covered = 0, gap = 0
  let cap: number | null = null
  if (requested > 0) {
    covered = spent > 0 && live ? quote(r, spent, redeem.base, redeem.coupon, spent).discount : 0
    gap = r3(discount - covered)
    cap = Loyalty.cap(r, redeem.base, Math.max(0, r3(redeem.base - redeem.coupon)))
    if (!live) reasons.push('program_off')
    if (spent < requested) reasons.push('balance_short')
    if (live && discount - cap > 0.0005) reasons.push('over_cap')
    if (gap > 0.0005 && !reasons.length) reasons.push('not_covered')
  }
  const collected = (d.expected_total ?? null) === null ? null : r3(fl(d.expected_total))
  if (collected !== null && Math.abs(collected - fl(order.total)) >= 0.0005) reasons.push('amount_mismatch')
  if (!reasons.length) return
  const claimed = Loyalty.claimedRules(d.loyalty_rules ?? null)
  const agreed = (d.redeem_discount ?? null) === null ? null : r3(fl(d.redeem_discount))
  const context = requested <= 0 ? null
    : claimed === null || agreed === null || reasons.includes('amount_mismatch') ? 'unverified'
    : !Loyalty.follows(claimed, requested, agreed, redeem.base, redeem.coupon) ? 'suspected'
    : !Loyalty.sameRules(claimed, r) ? 'rules_changed' : null
  const iso = (t: DateTime) => t.toFormat("yyyy-MM-dd'T'HH:mm:ssZZ")
  const review = {
    requested_points: requested, spent_points: spent, discount, covered, gap: Math.max(0, gap), program_on: live, at: iso(DateTime.now().setZone('Asia/Muscat')), reasons, context, cap, collected, recorded: r3(fl(order.total)),
    queued_at: (d.queued_at ?? null) === null ? null : iso(DateTime.fromMillis(intOf(d.queued_at), { zone: 'UTC' })), cashier: order.employee_name,
  }
  await x.q(`update orders set loyalty_review = $2, updated_at = ${NOW} where id = $1`, [order.id, json(review)])
  await x.log('updated', `بيعة ${order.number} وصلت بعد انقطاع وفيها مخالفةٌ ماليّة تحتاج مراجعة (${reasons.join('، ')}${context ? ' — ' + context : ''})`, { subjectId: order.id, subjectType: 'order' })
}

/** ما يتبع البيعةَ من رسالة واتساب: طلبٌ مجدولٌ في متجر ريبون وحده، وأتمتتُه مشغّلة */
async function noWhatsApp(c: Ctx, status: string) {
  if (status !== C.STATUS.PENDING || !(C.WHATSAPP.RIBBON as number[]).includes(c.bid) || !c.shop.business.whatsapp_enabled || !servicePurchased(c.shop)) return
  if ((await scalar('select value from settings where business_id is null and key = $1 limit 1', [C.WHATSAPP.GLOBAL_KEY])) === '1') throw new NotPorted('WhatsAppAutomation: رسالةُ «استلام الطلب» لطلبٍ مجدول')
}

type Done = { order: Row; loyalty: { earned: number; redeemed: number; balance: number | null } }
async function completeSale(x: Work, c: Ctx, d: Row, till: Ticket.Verdict, as: Cashier.Attribution): Promise<Done> {
  let collected: number | null = null
  const done = await x.tx(async () => {
    const branch = await branchOf(x, c)
    const resumed = L.truthy(d.resume_id) ? String(intOf(d.resume_id)) : null
    if (resumed && !(await x.one('select id from orders where business_id = $1 and is_held = true and id = $2 for update', [c.bid, resumed])))
      throw refuse(c, { resume_id: c.t('هذه السلّة المعلّقة أُتمّت من جهازٍ آخر.') })
    const s = await Shop.settingsOf(c.bid)
    const lines = await L.lockShelves(x, c, await L.priceItems(x, c, d.items, s))
    await L.assertStock(x, c, lines, branch.id, s)
    const base = L.gross(lines)

    const code = (d.coupon_code ?? null) as string | null
    const coupon = await Coupons.find(x, c, code, true)
    if (filled(code)) {
      const why = Coupons.refusal(c, coupon, base, await money(c))
      if (why !== null) throw refuse(c, { coupon_code: why })
    }
    const couponDiscount = coupon ? Math.min(Coupons.discountFor(coupon, base), base) : 0
    const scheduled = filled(d.scheduled_for ?? null)
    await x.q('select id from businesses where id = $1 for update', [c.bid])

    const customer = await Coupons.customerFor(x, c, d.customer ?? null, d.customer_id ? intOf(d.customer_id) : null, d.customer_phone ?? null)
    await assertSellable(x, c, customer, d.block_override_reason ?? null)
    const couponKey = Coupons.identity(customer, d.customer_phone ?? null)
    if (coupon) {
      const why = await Coupons.limitRefusal(x, c, coupon, couponKey, customer?.id ?? null)
      if (why) throw refuse(c, { coupon_code: why })
    }
    if (customer && customer.language === null) {
      if ((d.customer_language ?? null) === null) throw refuse(c, { customer_language: c.t('اختر لغة رسائل واتساب للعميل قبل إتمام البيع.') })
      await x.update('customers', customer, { language: d.customer_language })
    }
    const loyalty = Shop.loyaltyRules(s, c.shop)
    const redeem = await resolveRedemption(x, c, loyalty, customer, base, couponDiscount, d)
    const discount = r3(Math.min(couponDiscount + redeem.discount, base))
    await Dues.assertCovered(c, lines, base, discount)
    const delivery = r3(fl(d.delivery_fee))
    const vat = await Shop.vatOf(c.bid, s)
    const tax = L.taxFor(lines, vat, base, discount)
    const subtotal = vat.inclusive ? r3(base - tax) : base
    const total = r3(subtotal - discount + tax + delivery)
    await assertScreenTotal(c, d, total, () => L.legacyTotal(lines, vat, base, discount, delivery))

    const isCredit = L.truthy(d.credit)
    const paidNow = isCredit ? r3(Math.min(fl(d.paid_now), total)) : total
    if (isCredit) {
      if (!Shop.creditAllowed(s)) throw refuse(c, { credit: c.t('البيع الآجل مُطفأ في إعدادات المتجر — يُفعَّل من الإعدادات: طرق الدفع.') })
      await assertAllowed(x, c, customer, r3(total - paidNow), d.credit_override_reason ?? null)
    }
    if (coupon) await x.q(`update coupons set used_count = used_count + 1, updated_at = ${NOW} where id = $1`, [coupon.id])
    const method = d.payment_method as string
    if (!Shop.paymentMethods(s).includes(method)) throw refuse(c, { payment_method: c.t('اختر وسيلة الدفع.') })

    const status = scheduled ? C.STATUS.PENDING : C.STATUS.COMPLETED
    await noWhatsApp(c, status)
    const cashier = await Cashier.nameOf(c, as)
    const cashierId = await Cashier.idOf(c, as)
    const bank = [C.PAY.CARD, C.PAY.TRANSFER].includes(method) ? (c.device?.business_id === c.bid ? c.device.bank_account_id : null) ?? (await x.one('select id from bank_accounts where business_id = $1 order by is_primary desc, id limit 1', [c.bid]))?.id ?? null : null
    const snapshot = await capture(c, s)
    const now = stamp()
    const order = await createNumbered(x, c, {
      document_snapshot: json(snapshot), business_id: c.bid, client_uuid: d.client_uuid ?? null, customer_name: customer?.name ?? d.customer ?? 'عميل نقدي', customer_name_en: customer?.name_en ?? null, customer_id: customer?.id ?? null,
      employee_name: cashier, user_id: cashierId, sent_by_user_id: c.user.id, till_ticket_id: till.ticket_id, attribution: till.mode, branch_id: branch.id, branch: branch.name, pos_device_id: c.device?.id ?? null, channel: C.CHANNEL_POS,
      bank_account_id: bank, payment_method: method, payment_status: isCredit ? 'غير مدفوع' : 'مدفوع', subtotal, discount, coupon_code: coupon?.code ?? null, coupon_discount: couponDiscount, tax, delivery_fee: delivery, total, ordered_at: now, status,
      ...flowerColumns(d), ...(scheduled ? {} : { left_shop_at: now }),
    }, salePrefix(s), Math.max(1, intOf(s.inv_start ?? 1)))
    if (coupon && (couponKey !== null || customer))
      await x.q(
        `insert into coupon_redemptions (business_id, coupon_id, order_id, store_payment_intent_id, customer_id, customer_key, reserved_until, redeemed_at, created_at, updated_at) values ($1, $2, $3, null, $4, $5, null, ${NOW}, ${NOW}, ${NOW}) on conflict do nothing`,
        [coupon.business_id, coupon.id, order.id, customer?.id ?? null, couponKey ?? 'customer:' + customer!.id]
      )
    await L.writeItems(x, c, order.id, lines, order)
    const used = L.usage(lines)
    await takeOff(x, c, branch.id, used.sale, C.STOCK_TYPES.SALE, cashier, null)
    await takeOff(x, c, branch.id, whole(used.recipe), C.STOCK_TYPES.RECIPE, cashier, order.number)
    await takeOff(x, c, branch.id, whole(used.addon), C.STOCK_TYPES.ADDON, cashier, order.number)
    await x.insert('transactions', {
      business_id: c.bid, order_id: order.id, reference: order.number, description: 'مبيعات نقطة البيع — ' + order.customer_name, kind: 'sale', method, bank_account_id: bank, type: 'دخل', amount: order.total, tax_amount: order.tax,
      employee_name: cashier, occurred_at: now,
    })
    if (resumed) {
      await x.q('delete from order_items where order_id = $1', [resumed])
      await x.q('delete from orders where id = $1', [resumed])
    }
    const points = await recordLoyalty(x, c, loyalty, order, customer, redeem)
    if (redeem.replay || L.truthy(d.replay)) await reviewOffline(x, loyalty, order, redeem, points.redeemed, d)
    try { await recordSale(x, order) } catch (e) {
      if (!(e instanceof LedgerRefused)) throw e
      await x.log('updated', `تعذّر ترحيل قيد البيع ${order.number}: ${e.message}`, { subjectId: order.id, subjectType: 'order' })
    }
    if (isCredit) {
      const invoice = customer!.monthly_billing ? null : await invoiceFor(x, c, order, customer!, d.due_at ?? null, cashierId, snapshot)
      if (paidNow > 0) collected = await collect(x, c, customer!, paidNow, method, invoice, cashierId)
    }
    return { order, loyalty: points }
  })
  if (collected !== null) await afterCollected(x, c, collected)
  return done
}
/** CustomerFlags::assertSellable */
async function assertSellable(x: Work, c: Ctx, customer: Row | null, reason: string | null): Promise<void> {
  if (!customer) return
  const s = await Flags.settings(c.bid)
  if (customer.alert_type !== C.FLAGS.BLOCK || !Flags.isOn(s, C.FLAGS.ALERTS) || !Flags.isOn(s, C.FLAGS.BLOCKING)) return
  const may = Flags.isOn(s, C.FLAGS.MANAGER_OVERRIDE) && P.may(c.user, C.FLAGS.OVERRIDE)
  const why = phpTrim(reason ?? '')
  if (may && why !== '') return x.log('updated', `تجاوز حظرَ البيع على «${customer.name}» — ${why}`, { subjectId: customer.id, subjectType: 'customer' })
  throw refuse(c, { customer_block: c.t(may ? 'البيع لهذا العميل موقوف — اكتب سببَ التجاوز للمتابعة.' : 'البيع لهذا العميل موقوف.') })
}
/** ما قيل للزبون هو ما يُكتب — وبيعةُ الطابور قُبضت فلا تُسأل */
async function assertScreenTotal(c: Ctx, d: Row, total: number, legacy: () => number): Promise<void> {
  if (L.truthy(d.replay)) return
  const screen = (d.expected_total ?? null) !== null
  const shown = screen ? r3(fl(d.expected_total)) : legacy()
  if (Math.abs(shown - total) < 0.0005) return
  const say = await RC.moneyOf(reportCtx(c))
  throw new Changed('expected_total',
    c.t(screen ? 'تغيّر مبلغ البيعة منذ فُتحت الشاشة: الصحيح :total لا :shown. راجعه مع العميل ثمّ اضغط الدفع مرّةً أخرى لتأكيده.' : 'شاشة الصندوق قديمة وتحسب :shown، والصحيح :total. أعد تحميل الصفحة ثمّ أكمل البيع.', { total: say(total), shown: say(shown) }),
    { totals: { total, shown, stale_screen: !screen } })
}

const REVIEW = { subjectType: C.REVIEW_SUBJECT }
export async function checkout(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const d = await validate(c, request, await checkoutRules(c))
  const early = flowerErrors(c, d)
  if (Object.keys(early).length) throw refuse(c, early)
  const uuid = L.truthy(d.client_uuid) ? String(d.client_uuid) : null
  const twin = () => conn.query('select number from orders where business_id = $1 and client_uuid = $2 limit 1', [c.bid, uuid]).then((r) => r.rows[0]?.number as string | undefined)
  const duplicate = (invoice: string): Reply => ({ json: { ok: true, invoice, duplicate: true } })
  const before = uuid && (await twin())
  if (before) return duplicate(before)

  const sold: { customer: boolean } = { customer: false }
  const reply = await working(c, async (x): Promise<Reply> => {
    const token = (d.till_ticket ?? null) as string | null
    const ms = (v: unknown) => ((v ?? null) === null ? null : intOf(v))
    const till: Ticket.Verdict = !L.truthy(d.replay)
      ? { mode: C.TICKET.LIVE, cashier: null, ticket_id: await Ticket.forThisSession(c, token), reason: null, claimed: null }
      : await Ticket.attribute(token, ms(d.queued_at), ms(d.till_ticket_seen), c.bid, c.activeBranchId, c.device?.id ?? null)
    if (till.mode === C.TICKET.REFUSED) {
      const of = till.claimed ? ' — تذكرتها لـ' + ((await x.one('select name from users where business_id = $1 and id = $2 and deleted_at is null', [c.bid, till.claimed]))?.name ?? '—') : ''
      await x.log('status', `رُفضت بيعة طابورٍ قبل أي كتابة (${till.reason})${of} — بقيت على الجهاز للمراجعة — مفتاحها ${d.client_uuid ?? '—'}`, REVIEW)
      throw refuse(c, { till_ticket: Ticket.refusal(c, till.reason!) })
    }
    let done: Done
    try { done = await completeSale(x, c, d, till, till.mode === C.TICKET.LIVE ? null : { user: till.cashier }) } catch (e: any) {
      if (e instanceof Changed) return { json: { message: e.msg, errors: { [e.key]: [e.msg] }, ...e.extra }, status: 422 }
      // خطأُ القاعدة: إن سبقت البيعةُ نفسُها من نافذةٍ أخرى فهي تكرارٌ لا عطل
      const found = typeof e?.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code) && uuid ? await twin() : undefined
      if (found) return duplicate(found)
      throw e
    }
    const { order, loyalty } = done
    await x.log('checkout', `أتمّ بيعًا ${order.number} بقيمة ${(await RC.moneyOf(reportCtx(c)))(fl(order.total))}`, { subjectId: order.id })
    await notifyNewOrder(x, c, order)
    sold.customer = order.customer_id !== null
    return { json: { ok: true, invoice: order.number, total: fl(order.total), points_earned: loyalty.earned, points_redeemed: loyalty.redeemed, points_balance: loyalty.balance } }
  })
  // رابطُ حساب العميل في الردّ (Portal::sale) — بعد أن يُعاد الاتّصال: وحدةُ C8 تقرأ من المجمع
  if (sold.customer && 'json' in reply && (await mayShare(c as any))) Object.assign(reply.json as Row, { portal: { url: C.PORTAL_URL } })
  return reply
}
async function notifyNewOrder(x: Work, c: Ctx, order: Row): Promise<void> {
  const to = c.shop.business.email
  if (!to || to === '0' || (await x.one(`select value from settings where business_id = $1 and key = 'notify_new_order' limit 1`, [c.bid]))?.value === '0') return
  // ما حُمّل على الطلب من علاقاتٍ ساعتَها (Books::costOf يقرأ بنودَه وإضافاتِها) يُحفظ في الحمولة
  // الطابورُ كما يضبطه Laravel (QUEUE_CONNECTION). ‎`sync`‎ (بيئةُ الاختبار) يرسل في الطلب نفسه بلا صفّ: والإرسالُ هنا غيرُ منقول، فيُسجَّل ولا تسقط البيعة (كـ‎`report($e)`‎)
  if (env('QUEUE_CONNECTION', 'database') === 'sync') return x.report(new NotPorted('NewOrderMail: الإرسالُ المباشر بلا طابور'), { order: order.id })
  await push(x.pg, newOrderMail(to, order.id, { relations: ['items', 'items.addons'] }))
}

/** تعليقُ السلّة أو حفظُها: طلبٌ بلا مالٍ ولا مخزون */
export async function hold(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const d = await validate(c, request, rules.hold())
  const saved = (d.kind ?? 'hold') === 'save'
  return working(c, (x) => x.tx(async (): Promise<Reply> => {
    const s = await Shop.settingsOf(c.bid)
    const lines = await L.priceItems(x, c, d.items, s)
    const total = L.gross(lines)
    const row = { customer_name: d.customer ?? 'عميل نقدي', status: saved ? 'محفوظ' : 'معلّق', subtotal: total, total, coupon_code: d.coupon_code ?? null }
    let order: Row | null
    if (L.truthy(d.resume_id)) {
      order = await heldOrder(x, c, String(intOf(d.resume_id)), true)
      if (!order) throw refuse(c, { resume_id: c.t('هذه السلّة المعلّقة لم تعد معلّقة: أُتمّت أو حُذفت من جهازٍ آخر. لم يُعلَّق شيء، والسلّة باقية.') })
      await x.q('delete from order_items where order_id = $1', [order.id])
      await x.update('orders', order, row, { subtotal: 'dec3', total: 'dec3' })
    } else {
      const branch = await branchOf(x, c)
      order = await createNumbered(x, c, {
        document_snapshot: json(await capture(c, s)), business_id: c.bid, employee_name: await Cashier.nameOf(c), user_id: await Cashier.idOf(c), branch_id: branch.id, branch: branch.name, is_held: true, ordered_at: stamp(), ...row,
      }, saved ? 'SAVE-' : 'HOLD-')
    }
    await L.writeItems(x, c, order.id, lines)
    return { json: { ok: true, number: order.number, id: order.id } }
  }))
}
