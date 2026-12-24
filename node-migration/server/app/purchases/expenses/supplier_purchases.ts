/**
 * C11 — مشترياتُ الموردين في المصروفات الشهريّة: SaudPurchases::{totals,forExpenses} لمتجر سعود، وSupplierBillRows لمن اختار طريقةَ سنداته.
 * الصفوفُ مشتقّةٌ من السندات المعتمَدة لا مصروفاتٌ مكتوبة، ولا يقرؤها ربح.
 */
import type { Period } from '../../reports/period.js'
import { round3 } from '../../t3/money.js'
import { K } from '../constants.js'
import { num, type Row, type Tx } from '../ctx.js'
import { routeUrl } from '../http.js'
import { periodSql } from '../orders.js'
import { chosen } from '../support/bill_mode.js'
import * as View from '../support/bill_view.js'
import { INVOICE } from '../support/ledger.js'
import * as Settlements from '../support/settlements.js'
import * as Invoices from '../support/supplier_invoices.js'
import { displayName, paymentsOf } from '../support/supplier_payments.js'

const I = K.INVOICES
const N = K.NATURE
type Money = { count: number; total: number; paid: number; outstanding: number }
export const isSaud = (x: Tx): boolean => (K.SAUD_BUSINESSES as readonly number[]).includes(x.bid)

const add = (list: Money[]): Money =>
  list.reduce((s, m) => ({ count: s.count + m.count, total: round3(s.total + m.total), paid: round3(s.paid + m.paid), outstanding: round3(s.outstanding + m.outstanding) }), { count: 0, total: 0, paid: 0, outstanding: 0 })
/** المعتمَدُ غيرُ الملغى بتاريخ السند، من كلّ السندات لا من الصفوف المعروضة؛ والباقي لكلّ سندٍ على حدة */
async function byNature(x: Tx, period: Period): Promise<Map<string, Money>> {
  const groups = await x.q(
    `select purchase_nature as nature, count(*) as count, coalesce(sum(total), 0) as total, coalesce(sum(paid), 0) as paid,
            coalesce(sum(case when total > paid then total - paid else 0 end), 0) as outstanding
       from supplier_invoices where business_id = $1 and approval_status = $2 and approved_at is not null${periodSql(period, 'issued_at')} group by purchase_nature`,
    [x.bid, I.APPROVED]
  )
  const out = new Map<string, Money>()
  for (const g of groups) {
    const key = (N.SUPPORTED as readonly string[]).includes(g.nature) ? g.nature : K.ROWS.UNCLASSIFIED
    const m = { count: Number(g.count), total: num(g.total), paid: num(g.paid), outstanding: num(g.outstanding) }
    out.set(key, add([...(out.has(key) ? [out.get(key)!] : []), m]))
  }
  return out
}
export const saudTotals = async (x: Tx, period: Period): Promise<Money> => add([...(await byNature(x, period)).values()])
export async function billTotals(x: Tx, period: Period) {
  const groups = await byNature(x, period)
  const of = (keys: readonly string[]) => add(keys.flatMap((k) => groups.get(k) ?? []))
  const [profit, stock] = [of(K.EXPENSES.PROFIT_NATURES), of([N.STOCK, K.ROWS.UNCLASSIFIED])]
  return { ...add([profit, stock]), profit, stock, by_nature: groups.size ? Object.fromEntries(groups) : [] }
}

const listed = (period: Period) => `from supplier_invoices where business_id = $1 and approval_status = any($2) and approved_at is not null${periodSql(period, 'issued_at')}`
const LISTED = [I.APPROVED, I.CANCELLED]
async function rowsOf(x: Tx, period: Period, limit: number) {
  const invoices = await x.q(`select * ${listed(period)} order by issued_at desc, id desc limit ${limit}`, [x.bid, LISTED])
  const ids = invoices.map((i) => i.id)
  const names = async (sql: string, column: string) => new Map((await x.q(sql, [invoices.map((i) => i[column])])).map((r) => [Number(r.id), r]))
  const suppliers = await names('select id, name from suppliers where id = any($1)', 'supplier_id')
  const orders = await names('select id, number from purchase_orders where id = any($1)', 'purchase_order_id')
  const banks = await names('select * from bank_accounts where id = any($1)', 'bank_account_id')
  const entries = new Map<number, string>()
  for (const e of await x.q(
    'select sourceable_id, number from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = any($3) and source = $4 and reverses_id is null order by id desc',
    [x.bid, INVOICE, ids, 'سند مورّد']
  ))
    entries.set(Number(e.sourceable_id), e.number)
  const paid = (await paymentsOf(x, ids)).filter((p) => !p.reversed).sort((a, b) => a.id - b.id)
  const rows = invoices.map((i) => {
    const cancelled = i.approval_status === I.CANCELLED
    const bank = banks.get(Number(i.bank_account_id))
    return {
      id: Number(i.id),
      reference: i.supplier_ref,
      entry: entries.get(Number(i.id)) ?? null,
      order: orders.get(Number(i.purchase_order_id))?.number ?? null,
      supplier: suppliers.get(Number(i.supplier_id))?.name ?? null,
      issued_at: i.issued_at,
      due_at: i.due_at,
      total: num(i.total),
      paid: num(i.paid),
      outstanding: cancelled ? 0 : Invoices.outstanding(i),
      status: cancelled ? I.CANCELLED : i.status,
      cancelled,
      overdue: Invoices.isOverdue(i),
      bank: bank ? displayName(x, bank) : null,
      paid_from: [...new Set(paid.filter((p) => p.invoice === Number(i.id)).map((p) => p.from).filter((f) => f && f !== '0'))],
      url: routeUrl('admin.purchases.invoices.show', { id: i.id }),
    }
  })
  return { invoices, rows }
}
const saudPurchases = async (x: Tx, period: Period) => ({ category: K.SAUD_CATEGORY, rows: (await rowsOf(x, period, 500)).rows, totals: await saudTotals(x, period) })

const LABELS: Record<string, string> = { [N.STOCK]: 'مشتريات مخزونية', [N.OPERATING]: 'مصروفات تشغيلية', [N.DIRECT_NONSTOCK]: 'مشتريات مباشرة غير مخزونية' }
async function billRows(x: Tx, period: Period, mode: string) {
  const { invoices, rows } = await rowsOf(x, period, K.EXPENSE_ROWS)
  const all = Number(await x.scalar(`select count(*) ${listed(period)}`, [x.bid, LISTED]))
  const view = await View.rows(x, invoices)
  const seen = invoices.map((i, n) => {
    const v = view.get(Number(i.id))!
    const nature: string | null = i.purchase_nature
    return {
      ...rows[n],
      state: v.state,
      nature,
      nature_label: x.__(LABELS[nature ?? ''] ?? 'غير مصنَّف (مخزون)'),
      enters_profit: (K.EXPENSES.PROFIT_NATURES as readonly (string | null)[]).includes(nature),
      branch: v.branch,
      account: v.account,
      remaining: v.remaining,
      settlement: v.settlement,
    }
  })
  const link = (id: number) => routeUrl('admin.purchases.settlements.show', { id })
  const settlements = []
  for (const s of await x.q('select * from supplier_settlements where business_id = $1 and id = any($2) order by month desc, sequence desc', [x.bid, invoices.map((i) => i.settlement_id)]))
    settlements.push({ ...(await Settlements.row(x, s as Row)), url: link(Number(s.id)) })
  const banner = await View.banner(x)
  return {
    category: K.SAUD_CATEGORY,
    mode,
    rows: seen,
    totals: await billTotals(x, period),
    truncated: all > seen.length ? { shown: seen.length, total: all } : null,
    settlements,
    banner: banner ? { ...banner, url: link(banner.id) } : null,
  }
}
/** ما ترسله الشاشةُ في ‎`supplierPurchases`‎، ولا تُرسَل لغير هذين */
export async function supplierPurchases(x: Tx, period: Period) {
  const mode = await chosen(x)
  return mode !== null ? billRows(x, period, mode) : isSaud(x) ? saudPurchases(x, period) : null
}
