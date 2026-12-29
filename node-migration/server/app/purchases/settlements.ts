/** C11 — التسوياتُ الشهريّة: Admin\Purchasing\SupplierSettlementController. وما لا تسويةَ له متجرُه ‎404‎ قبل كلّ صلاحيّة */
import * as rules from '../core/validation/generated/admin_purchasing_supplier_settlement_controller.js'
import { find, float, int, PERM, type Row, type Tx } from './ctx.js'
import { Abort, allow, back, refusal, type LaravelRequest, type Reply } from './http.js'
import { ackFrom, OverlapRefused } from './support/overlap.js'
import * as Settlements from './support/settlements.js'
import { bankOptions } from './support/supplier_payments.js'

async function open(x: Tx): Promise<void> {
  if (!(await Settlements.enabled(x))) throw new Abort(404)
}
const one = (x: Tx) => find(x, 'supplier_settlements', 'SupplierSettlement', x.http.http.params.id)
const abilities = (x: Tx) => ({
  canApprove: x.may(PERM.INVOICE_APPROVE),
  canPay: x.may(PERM.INVOICE_PAY),
  canReverse: x.may(PERM.INVOICE_PAY) && x.may(PERM.JOURNAL_REVERSE),
})
/** ‎$request->wantsJson()‎ بلا ترويسة Inertia: البياناتُ وحدها */
function answer(x: Tx, page: string, props: Row): Reply {
  const { request } = x.http.http
  const accepts = (request.header('accept') ?? '').split(',')[0]
  return /[/+]json/.test(accepts) && !request.header('x-inertia') ? { json: props } : { page, props }
}

export async function index(x: Tx): Promise<Reply> {
  await open(x)
  allow(x, 'INVOICE_VIEW')
  const settlements = []
  for (const s of await x.q('select * from supplier_settlements where business_id = $1 order by month desc, sequence desc limit 60', [x.bid])) settlements.push(await Settlements.row(x, s))
  return answer(x, 'Admin/Purchases/Settlements', { ...abilities(x), settlements, today: Settlements.today(), banks: await bankOptions(x) })
}
export async function show(x: Tx): Promise<Reply> {
  await open(x)
  allow(x, 'INVOICE_VIEW')
  const s = await one(x)
  return answer(x, 'Admin/Purchases/SettlementShow', { ...abilities(x), settlement: await Settlements.detail(x, s), today: Settlements.today() })
}
export async function approve(x: Tx): Promise<Reply> {
  await open(x)
  allow(x, 'INVOICE_VIEW', 'INVOICE_APPROVE')
  const s = await one(x)
  try {
    await Settlements.approve(x, s.id)
  } catch (e) {
    return refusal(x, 'approve', e)
  }
  return back({ msg: x.__('اعتُمدت التسوية'), type: 'success' })
}
export async function pay(x: Tx, request: LaravelRequest): Promise<Reply> {
  await open(x)
  allow(x, 'INVOICE_PAY')
  const s = await one(x)
  const data = await request.validateSet(rules.pay({ bid: x.bid }))
  const allocations = new Map<number, number>((data.allocations ?? []).map((a: Row) => [int(a.invoice_id), float(a.amount)]))
  const ack = await ackFrom(request)
  try {
    const { replayed } = await Settlements.pay(x, Number(s.id), {
      amount: data.amount,
      request_key: data.request_key,
      from: data.from,
      bank_account_id: data.bank_account_id,
      paid_at: data.paid_at,
      allocations,
    }, ack)
    return back(
      replayed ? { msg: x.__('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.'), type: 'info' } : { msg: x.__('سُجّل السداد'), type: 'success' }
    )
  } catch (e) {
    return refusal(x, e instanceof OverlapRefused ? 'overlap' : 'amount', e)
  }
}
export async function reverse(x: Tx, request: LaravelRequest): Promise<Reply> {
  await open(x)
  allow(x, 'INVOICE_PAY', 'JOURNAL_REVERSE')
  const data = await request.validateSet(rules.reverse())
  const s = await one(x)
  try {
    await Settlements.reversePayment(x, Number(s.id), int(x.http.http.params.payment), data.reason)
  } catch (e) {
    return refusal(x, 'amount', e)
  }
  return back({ msg: x.__('عُكست الدفعة وعاد المتبقّي على السندات'), type: 'warning' })
}
