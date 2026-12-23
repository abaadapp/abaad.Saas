/** C11 — SupplierBillState وSupplierBillView: حالُ السند كما تُعرض وكما يُصفّى بها، وما تضيفه «سندات الموردين» إلى الشاشة */
import { K } from '../constants.js'
import { num, type Row, type Tx } from '../ctx.js'
import { chosen, since } from './bill_mode.js'
import { vatRate } from './settings.js'
import * as Settlements from './settlements.js'
import { outstanding } from './supplier_invoices.js'
import { bankOptions, displayName, paymentsOf } from './supplier_payments.js'

const S = K.STATE
const I = K.INVOICES
const N = K.NATURE

/** SupplierBillState::of — `month` شهرُ التسوية التي في السند، أو null */
export function stateOf(i: Row, month: string | null, today: string): string {
  if (i.approval_status === I.CANCELLED) return S.CANCELLED
  if (i.approval_status === I.REJECTED) return S.REJECTED
  if (i.approval_status !== I.APPROVED) return S.DRAFT
  if (outstanding(i) <= 0.0005) return S.PAID
  if (num(i.paid) > 0.0005) return S.PARTLY_PAID
  if (i.settlement_mode === K.MODE.MONTHLY && i.settlement_id !== null) return Settlements.isReady({ month }) ? S.DUE : S.IN_SETTLEMENT
  return i.due_at !== null && i.due_at <= today ? S.DUE : S.APPROVED
}
/** SupplierBillState::scope — الشرطُ نفسُه في القاعدة؛ `bind` يضيف قيمةً ويعيد موضعها */
export function scope(state: string, bind: (v: unknown) => string): string {
  const today = Settlements.today()
  const month = bind(today.slice(0, 7))
  const day = bind(today)
  const approved = `approval_status = ${bind(I.APPROVED)}`
  const monthly = `settlement_mode = ${bind(K.MODE.MONTHLY)} and settlement_id is not null`
  const within = (op: string) => `(${monthly} and exists (select 1 from supplier_settlements s where supplier_invoices.settlement_id = s.id and s.month ${op} ${month}))`
  const inSettlement = within('>=')
  const unpaid = `${approved} and (total - paid) > 0.0005 and paid <= 0.0005`
  const due = `(${within('<')} or (not (${monthly}) and (due_at is not null and due_at::date <= ${day}::date)))`
  switch (state) {
    case S.DRAFT:
      return `approval_status = ${bind(I.PENDING)}`
    case S.REJECTED:
      return `approval_status = ${bind(I.REJECTED)}`
    case S.CANCELLED:
      return `approval_status = ${bind(I.CANCELLED)}`
    case S.PAID:
      return `${approved} and (total - paid) <= 0.0005`
    case S.PARTLY_PAID:
      return `${approved} and (total - paid) > 0.0005 and paid > 0.0005`
    case S.IN_SETTLEMENT:
      return `${unpaid} and ${inSettlement}`
    case S.DUE:
      return `${unpaid} and ${due}`
    case S.APPROVED:
      return `${unpaid} and not ${inSettlement} and not ${due}`
    default:
      return '1 = 0'
  }
}

/** SupplierBillView::rows — لكلّ سندٍ حالُه وفرعُه ومن أين سُدّد وتسويتُه */
export async function rows(x: Tx, invoices: Row[]) {
  const ids = invoices.map((i) => Number(i.id))
  const of = async (sql: string, values: unknown[]) => new Map((await x.q(sql, values as any[])).map((r) => [Number(r.id), r]))
  const branches = await of('select id, name from branches where id = any($1) and deleted_at is null', [invoices.map((i) => i.branch_id)])
  const settlements = await of('select * from supplier_settlements where id = any($1)', [invoices.map((i) => i.settlement_id)])
  const banks = await of('select * from bank_accounts where business_id = $1', [x.bid])
  const paid = await paymentsOf(x, ids)
  const today = Settlements.today()
  return new Map(
    invoices.map((i) => {
      const live = paid.filter((p) => p.invoice === Number(i.id) && !p.reversed)
      let labels = [...new Set(live.map((p) => p.from).filter((f): f is string => Boolean(f) && f !== '0'))]
      const bank = i.bank_account_id ? banks.get(Number(i.bank_account_id)) : undefined
      if (!labels.length) labels = bank ? [displayName(x, bank)] : i.paid_from === 'cash' ? [x.__('الصندوق')] : []
      const s = settlements.get(Number(i.settlement_id))
      return [
        Number(i.id),
        {
          state: stateOf(i, s?.month ?? null, today),
          nature: i.purchase_nature,
          branch: branches.get(Number(i.branch_id))?.name ?? null,
          branch_id: i.branch_id ? Number(i.branch_id) : null,
          account: labels.length ? labels.join(' + ') : null,
          paid: num(i.paid),
          remaining: i.approval_status === I.APPROVED ? outstanding(i) : 0,
          approved_at: i.approved_at === null ? null : String(i.approved_at).slice(0, 10),
          last_paid_at: live.map((p) => p.at).sort().at(-1) ?? null,
          settlement: s ? { id: Number(s.id), month: String(s.month), sequence: Number(s.sequence), supplementary: Number(s.sequence) > 1 } : null,
        },
      ] as const
    })
  )
}

export async function page(x: Tx) {
  return {
    mode: await chosen(x),
    since: await since(x),
    states: S.ALL,
    natures: natures(x),
    branches: (await x.q('select id, name from branches where business_id = $1 and deleted_at is null order by name asc', [x.bid])).map((b) => ({
      value: String(b.id),
      label: String(b.name),
    })),
    banner: await banner(x),
    banks: await bankOptions(x),
    expenseTypes: await expenseTypes(x),
    taxRate: await vatRate(x),
  }
}
export function natures(x: Tx) {
  const label: Record<string, string> = {
    [N.STOCK]: 'مشتريات مخزونية',
    [N.OPERATING]: 'مصروفات تشغيلية',
    [N.DIRECT_NONSTOCK]: 'مشتريات مباشرة غير مخزونية',
    [N.BOUTIQUE]: 'بضاعة بوتيك',
    [N.FIXED_ASSET]: 'أصول ثابتة',
  }
  const note: Record<string, string> = {
    [N.BOUTIQUE]: 'بضاعة البوتيك لا تُسجَّل بسند مورّد: تكلفتها تُستحقّ عند البيع وتُسدَّد بورقة تسوية البوتيك.',
    [N.FIXED_ASSET]: 'الأصول الثابتة لا تُسجَّل بسند مورّد بعد — سجّلها من «الأصول الثابتة».',
  }
  return N.ALL.map((n) => ({
    value: n,
    label: x.__(label[n]),
    available: (N.SUPPORTED as readonly string[]).includes(n),
    note: note[n] ? x.__(note[n]) : null,
  }))
}
export const expenseTypes = async (x: Tx): Promise<string[]> =>
  (await x.q('select name from expense_types where business_id = $1 order by name asc', [x.bid])).map((r) => r.name)

/** أحدثُ تسويةٍ تنتظر اعتمادًا أو سدادًا */
export async function banner(x: Tx) {
  const recent = await x.q('select * from supplier_settlements where business_id = $1 order by month desc, sequence desc limit 6', [x.bid])
  for (const s of recent) {
    const r = await Settlements.row(x, s)
    if (r.needs_approval || (r.ready && s.status === K.SETTLEMENTS.APPROVED && r.due > 0.0005))
      return { id: r.id, month: r.month, supplementary: r.supplementary, due: r.due, count: r.count, needs_approval: r.needs_approval }
  }
  return null
}
