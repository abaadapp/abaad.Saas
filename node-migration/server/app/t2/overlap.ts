/**
 * SupplierBillOverlap::suspects — تنبيه التكرار الاستشاريّ عند تسجيل مصروفٍ قد يغطّي سندات مورّدين معتمدة في شهره.
 * يُسأل لمتجرٍ اختار طريقةً (monthly/direct) ولسعودِ القائمة فقط؛ وغيره لا يتغيّر عنده شيء.
 * المال بالبيسة (عددٌ صحيح) كما في Laravel، والنتيجة { reason, invoices[] } أو null.
 */
import type pg from 'pg'
import { K, laravelBase } from '../t4/env.js'
import { E } from './expense.js'
import { PhpFloat } from '../t3/sale.js'

const LIMIT = 20
const bs = (v: any): number => Math.round(Number.parseFloat(String(v ?? 0)) * 1000)
const r3 = (n: number): number => Math.round(n * 1000) / 1000

type Bill = { id: number; supplier_id: number | null; supplier_name: string | null; supplier_ref: string | null; issued_at: string; purchase_nature: string | null; expense_type: string | null; total: string; paid: string; settlement_id: number | null }
const outstanding = (i: { total: any; paid: any }) => r3(Math.max(0, Number(i.total) - Number(i.paid)))

export type Suspects = { reason: string; invoices: any[] }

export async function overlapSuspects(c: pg.PoolClient, bid: number, type: string, amount: number, spentAt: string | null): Promise<Suspects | null> {
  const a = bs(amount)
  if (a <= 0) return null
  const mode = (await c.query(`select value from settings where business_id = $1 and key = 'supplier_bills.mode' order by id desc limit 1`, [bid])).rows[0]?.value
  let chosen = false
  try { const m = JSON.parse(mode ?? 'null')?.mode; chosen = m === 'monthly' || m === 'direct' } catch { chosen = false }
  if (!(chosen || (E.SAUD_BUSINESSES ?? []).map(Number).includes(Number(bid)))) return null

  // Carbon::parse($spent_at ?? now())->startOfMonth()
  const day = spentAt ?? (await c.query(`select ((now() at time zone '${K.APP_TZ}')::date)::text d`)).rows[0].d
  const start = (await c.query(`select date_trunc('month', $1::date)::date::text s, (date_trunc('month', $1::date) + interval '1 month')::date::text e, to_char(date_trunc('month', $1::date), 'YYYY-MM') m`, [day])).rows[0]
  const bills: Bill[] = (await c.query(
    `select i.id, i.supplier_id, s.name supplier_name, i.supplier_ref, i.issued_at::text issued_at, i.purchase_nature, i.expense_type, i.total::text total, i.paid::text paid, i.settlement_id
       from supplier_invoices i left join suppliers s on s.id = i.supplier_id
      where i.business_id = $1 and i.approval_status = $2 and i.approved_at is not null and i.issued_at >= $3::date and i.issued_at < $4::date
      order by i.issued_at, i.id`, [bid, E.APPROVED ?? 'معتمد', start.s, start.e])).rows
  if (!bills.length) return null

  const chosenKey = (await c.query('select account_key from expense_types where business_id = $1 and name = $2 limit 1', [bid, type.trim()])).rows[0]?.account_key
  const account = E.EXPENSE_ACCOUNTS.includes(chosenKey) ? chosenKey : (Object.hasOwn(E.TYPE_ACCOUNTS, type.trim()) ? E.TYPE_ACCOUNTS[type.trim()] : 'other_expenses')
  const purchasesType = account === 'direct_purchases'
  const total = (g: Bill[]) => g.reduce((s, i) => s + bs(i.total), 0)

  let hit: [string, Bill[]] | null = null
  const single = bills.filter((i) => bs(i.total) === a && (purchasesType || (i.purchase_nature === 'operating' && (i.expense_type ?? '').trim() === type.trim())))
  if (single.length) hit = ['single', single]

  if (!hit) {
    // groupBy يحفظ ترتيب أوّل ظهور للمفتاح
    const by = (f: (i: Bill) => string) => { const m = new Map<string, Bill[]>(); for (const i of bills) { const k = f(i); (m.get(k) ?? m.set(k, []).get(k)!).push(i) } return [...m.values()] }
    for (const g of [bills, ...by((i) => String(i.supplier_id ?? '')), ...by((i) => String(i.purchase_nature ?? ''))]) {
      if (g.length >= 2 && total(g) === a) { hit = ['sum', g]; break }
    }
  }

  if (!hit) {
    for (const s of (await c.query('select id from supplier_settlements where business_id = $1 and month = $2 order by id', [bid, start.m])).rows) {
      const members = (await c.query(`select total::text total, paid::text paid from supplier_invoices where business_id = $1 and settlement_id = $2 and approval_status = $3`, [bid, s.id, E.APPROVED ?? 'معتمد'])).rows
      const inn = bills.filter((i) => i.settlement_id === s.id)
      const row = { total: r3(members.reduce((t, i) => t + Number(i.total), 0)), paid: r3(members.reduce((t, i) => t + Math.min(Number(i.paid), Number(i.total)), 0)), due: r3(members.reduce((t, i) => t + outstanding(i), 0)) }
      if (inn.length && [bs(row.total), bs(row.paid), bs(row.due)].includes(a)) { hit = ['settlement', inn]; break }
    }
  }

  if (!hit && purchasesType && a <= total(bills)) hit = ['purchases_type', bills]
  if (!hit) return null

  return {
    reason: hit[0],
    invoices: hit[1].slice(0, LIMIT).map((i) => ({
      id: Number(i.id), reference: String(i.supplier_ref ?? ''), supplier: i.supplier_name, issued_at: i.issued_at, nature: i.purchase_nature,
      total: new PhpFloat(Number(i.total)), remaining: new PhpFloat(outstanding(i)), url: `${laravelBase}/admin/purchases/invoices/${i.id}`,
    })),
  }
}
