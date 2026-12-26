/**
 * C14 — أوراقُ البوتيك: Boutiques::statement/settle، وBoutiqueDues::pay/refund، وBoutiqueReturns::review/receipt/offset.
 * كلُّ كتابةٍ في معاملةٍ بأقفال Laravel نفسها. وما قُيّد من الحصص يومَ البيع أو مع الفاتورة لا تقيّده الورقةُ ثانيةً
 * (سياسةُ boutique_sale_accrual مغلقة: لا تُكتب علامتُه اليوم). وتعليقُ مبالغ الأوراق وصفُّ النقد، ولا يوجدان إلّا بعد سياسةٍ لم تُعتمد، يُرفضان باسمهما 501.
 */
import { stamp as text, now, parse, day } from '../../console/clock.js'
import { expenseAccount } from '../../console/support/books.js'
import { openOr, post, type Line } from '../../console/support/ledger.js'
import { ym, ymd } from '../../reports/php.js'
import { logActivity } from '../../settings/activity.js'
import type { Queryable } from '../../settings/business.js'
import type { Ctx } from '../../settings/http.js'
import { NotPorted } from '../../t3/sale.js'
import { roundN } from '../../t5/round.js'
import * as T5 from '../../t5/stock.js'
import { COLLECTED, ORDER_COLLECTED, READY } from './boutique_history.js'
import { baisaRound, commission, rateH, split, type Split } from './boutique_money.js'
import { lineRounding, lineTotals } from './boutique_report.js'
import { bounds, netted } from './boutique_sales.js'
import { SOLD_SQL } from './constants.js'
import { all, create, exists, first, lockShop, NOW, phpStr, run, save, transaction, value, type Q, type Row } from './db.js'
import { clock } from './season_cycle.js'
import { ledgerOn } from './stock.js'

const r3 = (v: unknown) => roundN(Number(v ?? 0), 3) + 0
const money = (b: number) => b / 1000 + 0
const sum = <T>(list: readonly T[], f: (x: T) => unknown) => list.reduce((s, x) => s + Number(f(x) ?? 0), 0)
/** App\Exceptions\SettlementRefused */
export class Refused extends Error {}
const SETTLEMENT = 'App\\Models\\BoutiqueSettlement', RECOVERY = 'App\\Models\\BoutiqueReturnRecovery', RETURN = 'App\\Models\\BoutiqueReturn'
const TYPE = 'تسوية بوتيكات', ACCRUAL = 'استحقاق بوتيك', DUES = 'مستحقّات البوتيكات', BACK = 'مرتجع بوتيك', UNPAID = 'غير مدفوع', PAID = 'مدفوع'
/** Books::payingAccount */
const paying = (method: string) => (['بطاقة', 'تحويل بنكي', 'تحويل', 'شيك', 'بنك'].includes(method.trim()) ? 'bank' : 'cash')
export const amount3 = (x: number) => { const [a, b] = roundN(x, 3).toFixed(3).split('.'); return `${a.replace(/\B(?=(\d{3})+$)/g, ',')}.${b}` }
/** BooksPeriod::fit */
const fit = (head: string, tail: string) => { const t = tail !== '' ? ` — ${tail}` : ''; return [...([...head].slice(0, Math.max(0, 255 - [...t].length)).join('') + t)].slice(0, 255).join('') }
/** PosCashier::id — الكاشيرُ المختار في نقطة البيع بالجلسة نفسها، وإلّا الداخل */
async function actor(c: Ctx, q: Queryable): Promise<{ id: number; name: string }> {
  const id = Number(c.session.pos_cashier_id ?? 0)
  const chosen = id ? await first(q, "select id, name from users where business_id = $1 and id = $2 and role not in ('super_admin', 'admin') and status = 'نشط'", [c.bid, id]) : null
  return chosen ? { id: Number(chosen.id), name: chosen.name } : { id: Number(c.user.id), name: c.user.name as string }
}
/** ‎boutique_sheet_holds‎ لا تُكتب إلّا بعد سياسةٍ لم تُعتمد */
async function noHolds(q: Queryable, where: string, params: unknown[]): Promise<void> {
  if (await exists(q, `select 1 from boutique_sheet_holds where ${where} limit 1`, params)) throw new NotPorted('boutique sheet holds')
}

// ───────── الكشف ─────────
type Item = Row
const itemShare = (i: Item, back: Map<number, { quantity: number; gross: number }>): Split => {
  const gone = back.get(Number(i.id))
  return split(baisaRound(i.total) - (gone?.gross ?? 0), rateH(i.boutique_rate), rateH(i.boutique_vat_rate), i.boutique_agreed_price === null ? null : (Number(i.quantity) - (gone?.quantity ?? 0)) * baisaRound(i.boutique_agreed_price))
}
const ruled = (i: Item) => i.boutique_vat_rate !== null || i.boutique_agreed_price !== null
/** $1 المتجر، $2 البوتيك، $3 و$4 حدّا الشهر */
const UNSETTLED = `i.boutique_id = $2 and i.boutique_settlement_id is null and i.order_id in (select id from orders where business_id = $1 and ${SOLD_SQL} and ordered_at between $3 and $4)
  and (i.boutique_policy is null or i.order_id in (select id from orders where business_id = $1 and ${ORDER_COLLECTED}))`
const READY_IN = `${READY} and l.boutique_id = $2 and l.collected_at between $3 and $4`
const TIME = (c: string) => `to_char(${c}, 'YYYY-MM-DD HH24:MI:SS')`

/** BoutiqueDues::credits — ما بقي من رصيد المتجر على البوتيك، قيدًا قيدًا */
export async function credits(q: Queryable, bid: number, boutique: number, through: string | null): Promise<[number, number][]> {
  const rows = await all(q, `select d.id, -d.amount as amount, coalesce((select sum(o.amount) from boutique_credit_offsets o where o.credit_id = d.id), 0) as used
    from boutique_component_dues d where d.business_id = $1 and d.boutique_id = $2 and d.kind = 'credit' and ($3::timestamp is null or d.period_at <= $3) order by d.period_at, d.id`, [bid, boutique, through])
  return rows.map((r): [number, number] => [Number(r.id), roundN(Number(r.amount) - Number(r.used), 3)]).filter(([, left]) => left > 0)
}
/** BoutiqueDues::statement */
export async function dues(q: Queryable, bid: number, boutique: number, period: string) {
  const [from, to] = bounds(period)
  const rows = await all(q, `select *, ${TIME('period_at')} as at from boutique_component_dues where business_id = $1 and boutique_id = $2 and boutique_settlement_id is null and kind in ('due', 'reversal')
    and period_at between $3 and $4 and (waits = false or order_id in (select id from orders where business_id = $1 and ${ORDER_COLLECTED})) order by period_at, id`, [bid, boutique, from, to])
  const have = await credits(q, bid, boutique, to), due = r3(sum(rows, (r) => r.amount)), plan: [number, number][] = [], lines = new Map<string, Row>()
  let credit = 0
  for (const [id, left] of have) {
    const take = roundN(Math.min(left, due - credit), 3)
    if (take <= 0) break
    credit = roundN(credit + take, 3)
    plan.push([id, take])
  }
  for (const r of rows) {
    const k = `${r.product_id}|${r.unit_price}|${r.source}`
    if (!lines.has(k)) lines.set(k, { product_id: Number(r.product_id), name: r.product_name, source: r.source, unit_price: Number(r.unit_price), quantity: 0, amount: 0 })
    const l = lines.get(k)!
    l.quantity = r3(l.quantity + Number(r.quantity)); l.amount = r3(l.amount + Number(r.amount))
  }
  return {
    lines: [...lines.values()], due, credit: credit + 0, credit_available: r3(sum(have, ([, x]) => x)), net: r3(due - credit), count: rows.length,
    from_at: (rows[0]?.at ?? null) as string | null, to_at: (rows.at(-1)?.at ?? null) as string | null, ids: rows.map((r) => Number(r.id)), plan,
  }
}
export type Statement = Awaited<ReturnType<typeof statement>>
/** Boutiques::statement — بنودُ الشهر التي لم تُسوَّ: على مجموعة الصنف كما كان، أو على كلّ بندٍ بسياسته */
export async function statement(q: Queryable, bid: number, boutique: number, period: string, byLine: boolean) {
  const span = bounds(period), P = [bid, boutique, ...span]
  const rows = await all(q, `select i.*, ${TIME('o.ordered_at')} as at from order_items i join orders o on o.id = i.order_id where ${UNSETTLED.replace(/\bi\.order_id in \(select id from orders/g, 'i.order_id in (select orders.id from orders')} order by o.ordered_at`, P)
  const back = await netted(q, bid, rows.map((r) => r.id))
  const invoiced = await all(q, `select l.*, ${TIME('l.collected_at')} as at from boutique_invoice_lines l where ${READY_IN} order by l.collected_at, l.id`, P)
  const moments = [rows[0]?.at, rows.at(-1)?.at, invoiced[0]?.at, invoiced.at(-1)?.at].filter(Boolean).sort() as string[]
  let from = moments[0] ?? span[0], to = moments.at(-1) ?? span[0]
  /** سطورُ المجموعة (كما كان) ثمّ ما تحمل قاعدتَها ثمّ الفواتير؛ والمبالغُ بالبيسة حتى النهاية */
  const plain = new Map<string, Row>(), own = new Map<string, Row>(), bills = new Map<string, Row>(), KEYS = ['gross', 'adjustment', 'vat', 'commission', 'net'] as const
  const take = (m: Map<string, Row>, k: string, fresh: () => Row) => { if (!m.has(k)) m.set(k, fresh()); return m.get(k)! }
  for (const r of rows) {
    const rate = roundN(Number(r.boutique_rate ?? 0), 2), left = Number(r.quantity) - (back.get(Number(r.id))?.quantity ?? 0), key = `${Number(r.product_id ?? 0)}|${r.name}|${r.variant_name ?? ''}|${rate}`
    const head = () => ({ product_id: r.product_id ? Number(r.product_id) : null, name: r.name, variant: r.variant_name, rate, source: 'orders', quantity: 0, gross: 0 })
    if (byLine || ruled(r)) {
      const part = itemShare(r, back), l = take(byLine ? plain : own, byLine ? key : `r|${key}|${r.boutique_vat_rate === null ? 0 : Number(r.boutique_vat_rate)}|${r.boutique_agreed_price === null ? '' : Number(r.boutique_agreed_price)}`, () => ({ ...head(), adjustment: 0, vat: 0, commission: 0, net: 0 }))
      l.quantity += left
      for (const k of KEYS) l[k] += part[k]
    } else {
      const l = take(plain, key, () => ({ ...head(), commission: 0, net: 0 }))
      l.quantity += left
      l.gross += Number(r.total) - (back.get(Number(r.id))?.gross ?? 0) / 1000
    }
  }
  const total = { gross: 0, adjustment: 0, vat: 0, commission: 0, net: 0 }
  let quantity = 0
  if (!byLine)
    for (const l of plain.values()) {
      const gross = baisaRound(roundN(l.gross, 3)), cut = commission(gross, rateH(l.rate))
      Object.assign(l, { quantity: r3(l.quantity), gross, commission: cut, net: gross - cut })
      quantity += l.quantity; total.gross += gross; total.commission += cut; total.net += gross - cut
    }
  for (const l of byLine ? plain.values() : own.values()) { l.quantity = r3(l.quantity); quantity += l.quantity; for (const k of KEYS) total[k] += l[k] }
  let invoiceRule = false
  for (const r of invoiced) {
    const rate = roundN(Number(r.rate), 2), piece = r.kind === 'piece', left = r3(Number(r.quantity) - Number(r.returned_quantity))
    const l = take(bills, `i|${r.kind}|${Number(r.product_id ?? 0)}|${r.name}|${rate}|${piece ? r.parent_name : ''}`, () => ({
      product_id: r.product_id ? Number(r.product_id) : null, name: r.name, variant: null, rate, piece, parent: piece ? r.parent_name : null, source: 'invoices', quantity: 0, gross: 0, ...(byLine ? { adjustment: 0, vat: 0 } : {}), commission: 0, net: 0,
    }))
    const part = Object.fromEntries(['gross', 'commission', 'net'].map((k) => [k, baisaRound(r[k]) - baisaRound(r[`returned_${k}`])])) as Row
    part.adjustment = r.agreed_price === null ? 0 : part.gross - Math.round((baisaRound(left) * baisaRound(r.agreed_price)) / 1000)
    part.vat = part.gross - part.adjustment - part.commission - part.net
    invoiceRule ||= part.adjustment !== 0 || part.vat !== 0
    l.quantity = r3(l.quantity + left); quantity += left
    for (const k of KEYS) { total[k] += part[k]; if (k in l) l[k] += part[k] }
  }
  const lines = [...plain.values(), ...own.values(), ...bills.values()].map((l) => ({ ...l, ...Object.fromEntries(KEYS.filter((k) => k in l).map((k) => [k, money(l[k])])) }) as Row).sort((a, b) => b.gross - a.gross)
  const components = await dues(q, bid, boutique, period)
  if (components.count > 0) {
    from = [...(moments.length ? [from] : []), components.from_at!].sort()[0]
    to = [...(moments.length ? [to] : []), components.to_at!].sort().at(-1)!
  }
  const used = byLine || (await exists(q, 'select 1 from boutique_invoice_lines where business_id = $1 limit 1', [bid])), mine = 'l.boutique_id = $2 and l.quantity > l.returned_quantity'
  return {
    period, from: from.slice(0, 10), to: to.slice(0, 10), from_at: from, to_at: to, partial: !(period.slice(0, 7) < ym(clock())), lines, quantity: r3(quantity),
    gross: money(total.gross), ...(byLine ? { adjustment: money(total.adjustment), vat: money(total.vat) } : {}), commission: money(total.commission), net: money(total.net), lines_count: lines.length, components, payable: r3(money(total.net) + components.net),
    ...(used
      ? {
          awaiting: await lineTotals(q, `${mine} and l.boutique_settlement_id is null and l.voided_at is null and l.collected_at is null`, [bid, boutique]),
          reopened: await lineTotals(q, `${mine} and l.boutique_settlement_id is not null and exists (select 1 from customer_invoices where customer_invoices.id = l.customer_invoice_id and customer_invoices.status = 'صادرة' and not ${COLLECTED})`, [bid, boutique]),
        }
      : {}),
    ...(byLine || (!own.size && !invoiceRule) ? {} : { vat: money(total.vat), adjustment: money(total.adjustment) }),
  }
}
/** كما يخرج في الشاشة: خطّةُ الرصيد كائنٌ بمعرّفاتها، أو قائمةٌ فارغة */
export const shown = (s: Statement) => {
  const { plan, ...components } = s.components
  return { ...s, components: { ...components, credit_plan: plan.length ? Object.fromEntries(plan) : [] } }
}

// ───────── الإصدار ─────────
const CHANGED = 'صدرت ورقةٌ لهذه البيعات قبل لحظة — افتح الشاشة من جديد.'
/** BoutiqueDues::offset */
async function spend(c: Ctx, tx: Q, sheet: Row, boutique: number, plan: [number, number][]): Promise<void> {
  if (!plan.length) return
  await all(tx, "select id from boutique_component_dues where id = any($1::bigint[]) and kind = 'credit' order by id for update", [plan.map(([id]) => id)])
  const left = new Map(await credits(tx, c.bid, boutique, null))
  for (const [id, amount] of plan) {
    if (amount <= 0 || amount > (left.get(id) ?? 0) + 0.0005) throw new Refused(c.t('تغيّر رصيدُ المتجر على البوتيك قبل لحظة — افتح الشاشة من جديد.'))
    await create(tx, 'boutique_credit_offsets', { business_id: c.bid, boutique_id: boutique, credit_id: id, boutique_settlement_id: sheet.id, amount: roundN(amount, 3) })
  }
}
/** BoutiquePolicy::used — ورقةٌ تقرأ التحصيل */
const readsCollection = (q: Queryable, bid: number) =>
  exists(q, `select 1 where exists (select 1 from order_items where boutique_policy is not null and order_id in (select id from orders where business_id = $1)) or exists (select 1 from boutique_component_dues where business_id = $1 and waits = true)`, [bid])
/** Boutiques::branchScope — حصّةُ كلّ فرعٍ من الورقة؛ null إن كان منها ما لا فرعَ له */
async function branchShares(q: Queryable, bid: number, itemIds: number[], billIds: number[], net: number, byLine: boolean): Promise<[number, number][] | null> {
  const rows = await all(q, 'select i.*, o.branch_id from order_items i join orders o on o.id = i.order_id where i.id = any($1::bigint[]) order by i.id', [itemIds]), back = await netted(q, bid, itemIds)
  const mils = new Map<number, number>(), groups = new Map<string, { branch: number; gross: number; rate: number }>(), add = (b: unknown, x: number) => mils.set(Number(b ?? 0), (mils.get(Number(b ?? 0)) ?? 0) + x)
  for (const r of rows) {
    if (byLine || ruled(r)) { add(r.branch_id, itemShare(r, back).net); continue }
    const rate = roundN(Number(r.boutique_rate ?? 0), 2), k = `${r.branch_id}|${Number(r.product_id ?? 0)}|${r.name}|${r.variant_name ?? ''}|${rate}`
    if (!groups.has(k)) groups.set(k, { branch: Number(r.branch_id ?? 0), gross: 0, rate })
    groups.get(k)!.gross += Number(r.total) - (back.get(Number(r.id))?.gross ?? 0) / 1000
  }
  for (const l of await all(q, 'select branch_id, sum(settled_net) as net from boutique_invoice_lines where id = any($1::bigint[]) group by branch_id', [billIds])) add(l.branch_id, baisaRound(l.net))
  for (const g of groups.values()) { const gross = baisaRound(roundN(g.gross, 3)); add(g.branch, gross - commission(gross, rateH(g.rate))) }
  if (!mils.size || mils.has(0)) return null
  const list = [...mils].sort((a, b) => b[1] - a[1])
  if (list.length > 1) list[0][1] += baisaRound(net) - sum(list, ([, m]) => m)
  return list
}
// ───────── ما قُيّد يومَ البيع (BoutiqueSaleAccrual) ─────────
const AT_SALE = 'حصة بوتيك يوم البيع'
/** ‎accountFor‎: حسابُ الحصّة — ما قُيّد به أوّلُ بندٍ منها، وإلّا فتصنيفُ البوتيك اليوم */
async function sharesAccount(q: Queryable, boutique: Row, itemIds: number[]): Promise<string> {
  const entry = await value(q, 'select boutique_accrual_entry_id from order_items where id = any($1::bigint[]) and boutique_accrual_entry_id is not null order by id limit 1', [itemIds])
  const key = entry && (await value(q, 'select a.system_key from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = $1 and l.debit > 0 order by l.id limit 1', [entry]))
  if (key === 'boutique_shares' || key === 'consigned_cogs') return key
  const kind = await value(q, 'select accrual_class from boutique_classifications where boutique_id = $1 and effective_from <= $2 order by effective_from desc, id desc limit 1', [boutique.id, day(now())])
  return kind === 'principal' && boutique.sold_in_name !== 'boutique' ? 'consigned_cogs' : 'boutique_shares'
}
/** ‎accountOf‎: الحسابُ الذي قُيّدت به حصّةُ بندٍ يومَ بيعه — يُعرف من مذكّرة السطر */
async function accountAtSale(q: Queryable, bid: number, note: Row): Promise<Row | null> {
  const lines = await all(q, `select l.journal_entry_id, l.memo, a.* from journal_entries e join journal_lines l on l.journal_entry_id = e.id and l.debit > 0 join accounts a on a.id = l.account_id
    where e.business_id = $1 and e.sourceable_type = 'App\\Models\\Order' and e.sourceable_id = $2 and e.source = $3 and e.posted = true and e.reverses_id is null and e.reversed_at is null order by e.id, l.id`, [bid, note.order_id, AT_SALE])
  return lines.find((l) => (note.order_item_id !== null ? String(l.memo ?? '').endsWith(` · oi:${note.order_item_id}`) : String(l.memo ?? '').startsWith(`${note.name} · oi:`))) ?? null
}
/** ‎settleAccruedSheet‎: القديمُ من البنود على حساب المصروف، وفرقُ التقريب على حساب الحصص، والباقي وحدَه دَينٌ جديد */
async function accruedLines(q: Queryable, c: Ctx, boutique: Row, expense: Row, items: Row[], oldBills: number, atSale: number, itemsAtSale: number, account: Line['account']): Promise<Line[]> {
  // حصّةُ البند هنا بلا ما خُصم منه: Laravel لا يحمّل الخصمَ في هذا الموضع
  const old = sum(items.filter((i) => i.boutique_accrued === null), (i) => itemShare(i, new Map()).net) + oldBills
  const rest = baisaRound(expense.amount) - atSale - itemsAtSale, drift = rest - old, shares = await sharesAccount(q, boutique, items.map((i) => Number(i.id)))
  return [
    ...(old > 0 ? [{ account, debit: money(old), memo: expense.description }] : []),
    ...(drift > 0 ? [{ account: shares, debit: money(drift), memo: c.t('فرق تقريب') }] : drift < 0 ? [{ account: shares, credit: money(-drift), memo: c.t('فرق تقريب') }] : []),
    ...(rest > 0 ? [{ account: 'boutique_payable', credit: money(rest) }] : rest < 0 ? [{ account: 'boutique_payable', debit: money(-rest) }] : []),
  ]
}
/** Boutiques::settle */
export async function settle(c: Ctx, q: Queryable, b: Row, period: string): Promise<Row> {
  const boutique = Number(b.id), said = await statement(q, c.bid, boutique, period, await lineRounding(q, c.bid))
  if (!said.lines_count && !said.components.count)
    throw new Refused(c.t((await exists(q, 'select 1 from boutique_settlements where business_id = $1 and boutique_id = $2 and period = $3', [c.bid, boutique, period])) ? 'لا بيعَ جديدًا بعد تسويته الأخيرة — لا تسوية بلا بيع.' : 'لا مبيعات لهذا البوتيك في هذا الشهر — لا تسوية بلا بيع.'))
  return transaction(c, async (tx) => {
    const P = [c.bid, boutique, ...bounds(period)]
    const orders = (await all(tx, `select distinct i.order_id from order_items i where ${UNSETTLED} order by i.order_id`, P)).map((r) => r.order_id)
    await all(tx, 'select id from orders where id = any($1::bigint[]) order by id for update', [orders])
    await lockShop(tx, c.bid)
    const byLine = await lineRounding(tx, c.bid), s = await statement(tx, c.bid, boutique, period, byLine), same = (x: Statement) => JSON.stringify([x.lines_count, x.gross, x.net, x.components.count, x.components.net])
    if (same(s) !== same(said)) throw new Refused(c.t('تغيّرت مبيعات البوتيك في هذا الشهر قبل لحظة — افتح الكشف من جديد وراجعه قبل الإصدار.'))
    const items = await all(tx, `select i.* from order_items i where ${UNSETTLED}`, P), itemIds = items.map((i) => Number(i.id))
    const bills = await all(tx, `select l.id, l.accrued_on, l.net - l.returned_net as net from boutique_invoice_lines l where ${READY_IN} order by l.id for update`, P), billIds = bills.map((l) => Number(l.id))
    // بالبيسة: ما قُيّد مع فاتورته، وما قُيّد من البنود يومَ بيعها، وما بقي من الفواتير على الورقة
    const billed0 = (on: boolean) => baisaRound(r3(sum(bills.filter((l) => (l.accrued_on !== null) === on), (l) => l.net))), atSale = billed0(true), itemsAtSale = sum(items.filter((i) => i.boutique_accrued !== null), (i) => baisaRound(i.boutique_accrued))
    const number = `BQ-${period}-${Number(await value(tx, 'select count(*) from boutique_settlements where business_id = $1 and period = $2', [c.bid, period])) + 1}`
    const x = ledgerOn(c, tx), postedAt = await openOr(x, c.bid, parse(`${s.to} 23:59:59`))
    const expense = s.lines_count === 0 ? null : await create(tx, 'expenses', {
      business_id: c.bid, type: TYPE, description: s.partial ? c.t('تسوية :name حتى :to', { name: b.name, to: s.to }) : c.t('تسوية :name عن :period', { name: b.name, period }),
      amount: s.net, reference: number, due_date: s.to, spent_at: day(postedAt), status: UNPAID, employee_name: c.user.name,
    })
    const sheet = await create(tx, 'boutique_settlements', {
      business_id: c.bid, boutique_id: boutique, number, period, covered_from: s.from_at, covered_to: s.to_at, gross: s.gross, adjustment: s.adjustment ?? 0, vat: s.vat ?? 0, reads_collection: await readsCollection(tx, c.bid),
      commission: s.commission, net: s.net, lines_count: s.lines_count, kind: 'settlement', rounding: byLine ? 'line' : null, components_due: s.components.due, components_credit: s.components.credit, components_net: s.components.net,
      expense_id: expense?.id ?? null, accrued_at_sale: money(atSale + itemsAtSale), issued_at: text(),
    })
    const claimed = await run(tx, `update order_items set boutique_settlement_id = $1, updated_at = ${NOW} where id = any($2::bigint[]) and boutique_settlement_id is null`, [sheet.id, itemIds])
    const billed = await run(tx, `update boutique_invoice_lines set boutique_settlement_id = $1, settled_quantity = quantity - returned_quantity, settled_gross = gross - returned_gross, settled_commission = commission - returned_commission,
      settled_net = net - returned_net, updated_at = ${NOW} where id = any($2::bigint[]) and boutique_settlement_id is null and voided_at is null and collected_at is not null`, [sheet.id, billIds])
    if (claimed !== itemIds.length || billed !== billIds.length) throw new Refused(c.t(CHANGED))
    await run(tx, `update boutique_return_nettings set boutique_settlement_id = $1, status = 'netted', updated_at = ${NOW} where business_id = $2 and order_item_id = any($3::bigint[]) and status = 'netting' and boutique_settlement_id is null`, [sheet.id, c.bid, itemIds])
    if ((await run(tx, `update boutique_component_dues set boutique_settlement_id = $1, updated_at = ${NOW} where id = any($2::bigint[]) and boutique_settlement_id is null`, [sheet.id, s.components.ids])) !== s.components.ids.length) throw new Refused(c.t(CHANGED))
    await spend(c, tx, sheet, boutique, s.components.plan)
    if (expense && Number(expense.amount) > 0) {
      const amount = Number(expense.amount), shares = await branchShares(tx, c.bid, itemIds, billIds, amount, byLine), branch = shares?.length === 1 ? shares[0][0] : null
      // ExpenseScope::apply
      if (shares) {
        await save(tx, 'expenses', expense, { branch_id: branch })
        if (shares.length > 1) for (const [id, m] of shares) if (m > 0) await create(tx, 'expense_branch_allocations', { expense_id: expense.id, branch_id: id, amount: m / 1000 })
      }
      const account = await expenseAccount(x, TYPE, c.bid), rest = money(baisaRound(amount) - atSale)
      const lines: Line[] = itemsAtSale > 0 ? await accruedLines(tx, c, b, expense, items, billed0(false), atSale, itemsAtSale, account) : rest > 0 ? [{ account, debit: rest, memo: expense.description }, { account: 'boutique_payable', credit: rest }] : []
      if (lines.length > 1)
        await post(x, { bid: c.bid, description: c.t('استحقاق تسوية بوتيك — ورقة ') + number, date: postedAt, source: ACCRUAL, branchId: branch, userId: Number(c.user.id), from: { type: SETTLEMENT, id: Number(sheet.id), business_id: c.bid }, lines })
    }
    await logActivity(tx, c, 'created', `تسوية بوتيك ${b.name} عن ${period} بمبلغ ${phpStr(s.net)}`, { subjectId: Number(sheet.id), subjectType: 'boutique_settlement' })
    return sheet
  })
}

// ───────── مالُ القطع ─────────
/** BoutiqueDues::pay */
export const payPieces = (c: Ctx, sheetId: unknown, method: string): Promise<void> =>
  transaction(c, async (tx) => {
    const s = await first(tx, 'select * from boutique_settlements where id = $1 for update', [sheetId])
    if (!s || s.components_paid_at !== null || Number(s.components_due) <= 0) return
    await noHolds(tx, 'boutique_settlement_id = $1 and boutique_component_due_id is not null', [s.id])
    const at = now(), net = r3(s.components_net), credit = Number(s.components_credit)
    const lines: Line[] = [{ account: 'boutique_payable', debit: r3(s.components_due) }, ...(credit > 0 ? [{ account: 'boutique_receivable', credit }] : []), ...(net > 0 ? [{ account: paying(method), credit: net }] : [])]
    await post(ledgerOn(c, tx), { bid: c.bid, description: c.t('سداد مستحقّات مكوّنات — ورقة ') + s.number, lines, date: at, source: DUES, branchId: null, userId: (await actor(c, tx)).id, from: { type: SETTLEMENT, id: Number(s.id), business_id: c.bid } })
    await save(tx, 'boutique_settlements', s, { components_paid_at: text(at), components_method: method, ...((await readsCollection(tx, c.bid)) ? { components_read_at: text() } : {}) })
  })
/** BoutiqueDues::refund — سندُ استرداد رصيد المتجر من البوتيك */
export const refund = (c: Ctx, b: Row, method: string, asked: number | null): Promise<Row> =>
  transaction(c, async (tx) => {
    const boutique = Number(b.id)
    await lockShop(tx, c.bid)
    await all(tx, "select id from boutique_component_dues where business_id = $1 and boutique_id = $2 and kind = 'credit' for update", [c.bid, boutique])
    const have = await credits(tx, c.bid, boutique, null), available = r3(sum(have, ([, x]) => x)), amount = asked === null ? available : roundN(asked, 3)
    if (available <= 0 || amount <= 0) throw new Refused(c.t('لا رصيدَ للمتجر على هذا البوتيك يُستردّ.'))
    if (amount > available + 0.0005) throw new Refused(c.t('المستردُّ أكثرُ من رصيد المتجر على البوتيك (:left).', { left: phpStr(available) }))
    const plan: [number, number][] = []
    for (let left = amount, i = 0; i < have.length && left > 0; i++) { const take = roundN(Math.min(have[i][1], left), 3); plan.push([have[i][0], take]); left = roundN(left - take, 3) }
    const at = now(), period = at.toFormat('yyyy-MM'), n = Number(await value(tx, 'select count(*) from boutique_settlements where business_id = $1 and period = $2', [c.bid, period])) + 1
    const covered = (await first(tx, `select ${TIME('min(period_at)')} as first, ${TIME('max(period_at)')} as last from boutique_component_dues where id = any($1::bigint[])`, [plan.map(([id]) => id)]))!
    const doc = await create(tx, 'boutique_settlements', {
      business_id: c.bid, boutique_id: boutique, number: `BQR-${period}-${n}`, kind: 'refund', period, covered_from: covered.first, covered_to: covered.last, gross: 0, commission: 0, net: 0, lines_count: 0,
      components_due: 0, components_credit: amount, components_net: -amount, components_paid_at: text(at), components_method: method, issued_at: text(),
    })
    await spend(c, tx, doc, boutique, plan)
    await post(ledgerOn(c, tx), {
      bid: c.bid, description: c.t('استرداد من :name — سند ', { name: b.name }) + doc.number, date: at, source: DUES, branchId: null, userId: (await actor(c, tx)).id, from: { type: SETTLEMENT, id: Number(doc.id), business_id: c.bid },
      lines: [{ account: paying(method), debit: amount }, { account: 'boutique_receivable', credit: amount }],
    })
    await logActivity(tx, c, 'created', `استرداد من بوتيك ${b.name} بمبلغ ${phpStr(amount)}${c.user.name ? ` — ${c.user.name}` : ''}`, { subjectId: Number(doc.id), subjectType: 'boutique_settlement' })
    return doc
  })

// ───────── المرتجعات ─────────
export const remaining = async (q: Queryable, claim: Row): Promise<number> => Math.max(0, roundN(Number(claim.amount) - Number((await value(q, 'select sum(amount) from boutique_return_recoveries where boutique_return_id = $1', [claim.id])) ?? 0), 3))
/** Boutiques::accrual */
const accrual = (q: Queryable, bid: number, sheet: unknown) =>
  first(q, `select * from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 and posted = true and reverses_id is null and reversed_at is null limit 1`, [bid, SETTLEMENT, sheet, ACCRUAL])
const isPaid = (e: Row) => e.status === null || e.status === PAID
export const accrued = async (q: Queryable, bid: number, sheet: Row): Promise<boolean> => Number(sheet.accrued_at_sale) > 0 || (await accrual(q, bid, sheet.id)) !== null
/** BoutiqueReturns::payable — باقي الورقة بعد ما خُصم منها */
export const payable = async (q: Queryable, expense: Row, sheet: Row): Promise<number> =>
  Math.max(0, roundN(Number(expense.amount) - r3(await value(q, `select coalesce((select sum(amount) from boutique_returns where boutique_settlement_id = $1 and status = 'reduced'), 0) + coalesce((select sum(amount) from boutique_return_recoveries where boutique_settlement_id = $1 and kind = 'offset'), 0)`, [sheet.id])), 3))
async function bookReturn(c: Ctx, tx: Q, note: Row, sheet: Row, expense: Row, side: string): Promise<string> {
  const x = ledgerOn(c, tx), at = await openOr(x, c.bid, now()), amount = r3(note.amount)
  // حسابُ الحصّة: ما قُيّد به البندُ يومَ بيعه، وإلّا فطرفُ قيد الورقة المدين، أو قيدُ مصروفها، أو حسابُ نوعه
  const own = await accountAtSale(tx, c.bid, note)
  const entry = own ? null : (await accrual(tx, c.bid, sheet.id)) ?? (await first(tx, `select * from journal_entries where sourceable_type = 'App\\Models\\Expense' and sourceable_id = $1 and reversed_at is null and reverses_id is null order by id limit 1`, [expense.id]))
  const account = own ?? (entry ? await first(tx, 'select a.* from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = $1 and l.debit > 0 order by l.id limit 1', [entry.id]) : null)
  await post(x, {
    bid: c.bid, description: fit(c.t('مرتجع بوتيك — ورقة ') + sheet.number, `${note.name} × ${note.quantity}`), date: at, source: BACK, branchId: expense.branch_id === null ? null : Number(expense.branch_id), userId: Number(c.user.id),
    from: { type: RETURN, id: Number(note.id), business_id: c.bid }, lines: [{ account: side, debit: amount }, { account: account ?? (await expenseAccount(x, TYPE, c.bid)), credit: amount, memo: note.name }],
  })
  return day(at)
}
/** BoutiqueReturns::review — من يتحمّل المرتجع: البوتيك (يُخصم من ورقته أو يصير مطالبة) أو المتجر */
export const review = (c: Ctx, id: unknown, bearer: string, why: string): Promise<void> =>
  transaction(c, async (tx) => {
    const note = (await first(tx, 'select * from boutique_returns where id = $1 for update', [id]))!
    if (note.status !== 'review') throw new Refused(c.t('حُسم هذا الإشعار قبل لحظة — افتح الشاشة من جديد.'))
    if (note.order_item_id !== null) await noHolds(tx, 'order_item_id = $1', [note.order_item_id])
    const decided = { basis: 'accountant', decision_note: why, decided_by: c.user.id, decided_at: text() }
    if (bearer !== 'boutique') {
      await save(tx, 'boutique_returns', note, { ...decided, status: 'shop', bearer: 'shop' })
      if (note.condition === 'sellable') await offShelf(c, tx, note)
      return
    }
    const sheet = await first(tx, 'select * from boutique_settlements where id = $1', [note.boutique_settlement_id])
    const expense = sheet?.expense_id ? await first(tx, 'select * from expenses where id = $1 for update', [sheet.expense_id]) : null, amount = r3(note.amount)
    const branch = expense?.branch_id ?? (expense && (await exists(tx, 'select 1 from expense_branch_allocations where expense_id = $1', [expense.id])) ? note.branch_id : null)
    const row = { ...decided, bearer: 'boutique', terms_ref: await value(tx, 'select returns_terms_ref from boutiques where id = $1', [note.boutique_id]), branch_id: branch }
    if (!sheet || !expense || amount <= 0) return void (await save(tx, 'boutique_returns', note, { ...row, status: 'reduced', booked_at: ymd(clock()) }))
    const booked = await accrued(tx, c.bid, sheet), fits = !isPaid(expense) && (!booked || amount <= (await payable(tx, expense, sheet)) + 0.0005)
    const at = !fits ? await bookReturn(c, tx, note, sheet, expense, 'boutique_receivable') : booked ? await bookReturn(c, tx, note, sheet, expense, 'boutique_payable') : null
    await save(tx, 'boutique_returns', note, { ...row, status: fits ? 'reduced' : 'claim', booked_at: at })
  })
/** BoutiqueReturns::offShelf — خرجت القطعةُ من رفّ البوتيك */
async function offShelf(c: Ctx, tx: Q, note: Row): Promise<void> {
  const order = await first(tx, 'select number, branch_id from orders where id = $1', [note.order_id]), qty = Number(note.quantity)
  if (!order || qty <= 0 || !note.product_id) return
  const product = await first(tx, 'select * from products where business_id = $1 and id = $2 and deleted_at is null', [c.bid, note.product_id])
  await T5.move(tx, {
    bid: c.bid, branchId: order.branch_id, product, delta: -qty, type: 'تعديل فاتورة', employee: (await actor(c, tx)).name, note: `${order.number} — ${c.t('مرتجعٌ تحمّله المتجر — خرج من رفّ البوتيك')}`,
  })
}
const claimsOf = (q: Queryable, bid: number, boutique: unknown, lock = '') => all(q, `select * from boutique_returns where business_id = $1 and boutique_id = $2 and status = 'claim' order by id ${lock}`, [bid, boutique])
export async function openClaims(q: Queryable, bid: number, boutique: unknown): Promise<number> {
  let total = 0
  for (const claim of await claimsOf(q, bid, boutique)) total += await remaining(q, claim)
  return r3(total)
}
async function closeIfRecovered(tx: Q, claim: Row): Promise<void> {
  if ((await remaining(tx, claim)) <= 0.0005) await save(tx, 'boutique_returns', claim, { status: 'recovered' })
}
/** BoutiqueReturns::receipt — ما استلمه المتجرُ من البوتيك عن مطالباته، أقدمَها أوّلًا */
export const receipt = (c: Ctx, b: Row, asked: number, method: string, reference: string): Promise<void> =>
  transaction(c, async (tx) => {
    await lockShop(tx, c.bid)
    const claims = await claimsOf(tx, c.bid, b.id, 'for update'), open = await openClaims(tx, c.bid, b.id), amount = roundN(asked, 3)
    if (amount <= 0 || amount > open + 0.0005) throw new Refused(c.t('المطالَب به من :name :open — والاستلامُ لا يزيد عليه.', { name: b.name, open: amount3(open) }))
    const x = ledgerOn(c, tx), at = await openOr(x, c.bid, now())
    let left = amount
    for (const claim of claims) {
      if (left <= 0.0005) break
      const take = roundN(Math.min(left, await remaining(tx, claim)), 3)
      if (take <= 0) continue
      left = roundN(left - take, 3)
      const row = await create(tx, 'boutique_return_recoveries', { business_id: c.bid, boutique_id: b.id, boutique_return_id: claim.id, kind: 'receipt', amount: take, method, reference, user_id: c.user.id })
      await post(x, {
        bid: c.bid, description: fit(c.t('استرداد مرتجع من البوتيك: ') + b.name, reference), date: at, source: BACK, branchId: null, userId: Number(c.user.id), from: { type: RECOVERY, id: Number(row.id), business_id: c.bid },
        lines: [{ account: paying(method), debit: take }, { account: 'boutique_receivable', credit: take, memo: claim.name }],
      })
      await closeIfRecovered(tx, claim)
    }
  })
/** BoutiqueReturns::offset — تُخصم المطالباتُ من ورقةٍ لم تُسدَّد. يعيد ما خُصم */
export const offset = (c: Ctx, b: Row, sheet: Row): Promise<number> =>
  transaction(c, async (tx) => {
    await lockShop(tx, c.bid)
    const expense = sheet.expense_id ? await first(tx, 'select * from expenses where id = $1 and deleted_at is null for update', [sheet.expense_id]) : null
    if (!expense || isPaid(expense) || !(await accrued(tx, c.bid, sheet))) throw new Refused(c.t('لا يُخصم إلّا من ورقةٍ لهذا البوتيك لم تُسدَّد وقُيّدت يومَ صدورها.'))
    await noHolds(tx, 'boutique_settlement_id = $1 and boutique_component_due_id is null', [sheet.id])
    const claims = await claimsOf(tx, c.bid, b.id, 'for update'), room = await payable(tx, expense, sheet), x = ledgerOn(c, tx)
    let total = 0
    for (const claim of claims) {
      const take = roundN(Math.min(room - total, await remaining(tx, claim)), 3)
      if (take <= 0) continue
      const had = await first(tx, 'select * from boutique_return_recoveries where boutique_return_id = $1 and boutique_settlement_id = $2 limit 1', [claim.id, sheet.id])
      const row = had
        ? await save(tx, 'boutique_return_recoveries', had, { amount: roundN(Number(had.amount) + take, 3) })
        : await create(tx, 'boutique_return_recoveries', { business_id: c.bid, boutique_id: b.id, boutique_return_id: claim.id, kind: 'offset', amount: take, boutique_settlement_id: sheet.id, user_id: c.user.id })
      await post(x, {
        bid: c.bid, description: fit(c.t('خصم مرتجع من ورقة ') + sheet.number, claim.name), date: await openOr(x, c.bid, now()), source: BACK, branchId: expense.branch_id === null ? null : Number(expense.branch_id), userId: Number(c.user.id),
        from: { type: RECOVERY, id: Number(row.id), business_id: c.bid }, lines: [{ account: 'boutique_payable', debit: take }, { account: 'boutique_receivable', credit: take, memo: claim.name }],
      })
      await closeIfRecovered(tx, claim)
      total = roundN(total + take, 3)
    }
    if (total <= 0) throw new Refused(c.t('لا مطالبةَ مفتوحة تُخصم، أو لا متّسعَ في هذه الورقة.'))
    return total
  })
