/**
 * T3D — قيدُ البيعة وعكسُه كما يكتبهما Laravel لطلبٍ قائم (Books::recordSale / Books::unpostSale → Ledger::reverse)، يستعملهما الإلغاء وتصحيحُ الكمّيّة.
 * ما لم يُنقل (501): حساب بنكيّ للمتجر (Bank::leaf)، بيعةُ موقعٍ بالبطاقة (Paymob)، رصيدٌ مستحقّ أو مسدَّدٌ بعد البيع، وحصّة بوتيك.
 */
import { K } from '../t4/env.js'
import { round3 } from '../t3/money.js'
import { NotPorted, post, S, STAMP, type Q } from '../t3/sale.js'
import { assertOpen } from './period.js'

export const f = (v: any): number => { if (v === null || v === undefined) return 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
export const cut = (s: string, n: number) => [...s].slice(0, n).join('')

/** عكس كلّ القيود الحيّة لطلبٍ بقيدٍ جديدٍ يقلب الأطراف — Books::unpostSale (بلا عكسٍ جزئيّ) */
export async function reverseLive(c: Q, bid: number, userId: number, orderId: number, M: Record<string, string>, reason: string): Promise<void> {
  const live = (await c.query(`select id from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null and source <> 'حصة بوتيك يوم البيع' order by id`, [S.SOURCEABLE, orderId])).rows
  for (const { id: entryId } of live) {
    const original = (await c.query('select * from journal_entries where id = $1 for update', [entryId])).rows[0]
    if (!original || original.reversed_at) continue
    if ((await c.query('select count(*)::int n from journal_lines where journal_entry_id = $1', [entryId])).rows[0].n < 2) continue
    await c.query('select id from businesses where id = $1 for update', [bid])
    // Ledger::reverse ← Ledger::post: لا قيدَ بتاريخ اليوم في فترةٍ مقفلة
    await assertOpen(c, bid, (await c.query(`select ((now() at time zone '${K.APP_TZ}')::date)::text d`)).rows[0].d)
    const n = (await c.query(`select coalesce(max(substr(number, 4)::int), 0) as n from journal_entries where business_id = $1 and number like 'JV-%' and substr(number, 4) ~ '^[0-9]+$'`, [bid])).rows[0].n
    const tail = ' — ' + reason
    const description = cut(cut(M.rev_desc + original.description, Math.max(0, 255 - [...tail].length)) + tail, 255)
    const rev = (await c.query(
      `insert into journal_entries (business_id, branch_id, number, entry_date, description, source, sourceable_type, sourceable_id, created_by, updated_at, created_at)
       values ($1,$2,$3,(now() at time zone '${K.APP_TZ}')::date,$4,$5,$6,$7,$8,${STAMP},${STAMP}) returning id`,
      [bid, original.branch_id, 'JV-' + String(Number(n) + 1).padStart(6, '0'), description, cut(M.rev_source + original.source, 30), original.sourceable_type, original.sourceable_id, userId])).rows[0].id
    await c.query(`insert into journal_lines (journal_entry_id, account_id, debit, credit, memo, updated_at, created_at) select $1, account_id, credit, debit, memo, ${STAMP}, ${STAMP} from journal_lines where journal_entry_id = $2 order by id`, [rev, entryId])
    const sums = (await c.query('select sum(debit) = sum(credit) as balanced from journal_lines where journal_entry_id = $1', [rev])).rows[0]
    if (!sums.balanced) throw new Error('unbalanced reversal')
    await c.query(`update journal_entries set posted = true, posted_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [rev])
    await c.query(`update journal_entries set reverses_id = $2, updated_at = ${STAMP} where id = $1`, [rev, entryId])
    await c.query(`update journal_entries set reversed_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [entryId])
  }
}

/** Books::recordSale لطلبٍ قائمٍ بحاله الحاليّة (نقدٌ أو آجلٌ لا حسابَ بنكيّ فيه) */
export async function recordSale(c: Q, bid: number, orderId: number, M: Record<string, string>): Promise<void> {
  const order = (await c.query('select *, coalesce(ordered_at, created_at)::text as at_t from orders where id = $1', [orderId])).rows[0]
  const items = (await c.query('select * from order_items where order_id = $1 order by id', [orderId])).rows
  const exactSubtotal = round3(f(order.subtotal) - f(order.discount) + f(order.delivery_fee))
  const tax = round3(f(order.tax)); const total = round3(f(order.total))
  // costOf: لقطة التكلفة على البند، وبطاقة الصنف حين تكون صفرًا
  const cards = new Map<number, number>()
  const missing = items.filter((i: any) => f(i.cost) <= 0 && i.boutique_id === null && i.product_id !== null).map((i: any) => Number(i.product_id))
  if (missing.length) for (const r of (await c.query('select id, cost from products where business_id = $1 and id = any($2)', [bid, missing])).rows) cards.set(Number(r.id), f(r.cost))
  let cost = 0
  for (const i of items) { let unit = f(i.cost); if (f(i.cost) <= 0 && i.boutique_id === null) unit = cards.get(Number(i.product_id)) ?? 0; cost += unit * Math.trunc(Number(i.quantity)) }
  cost = round3(cost)
  if (total <= 0 && cost <= 0) return
  if (order.channel !== S.CHANNEL_POS) throw new NotPorted('not a till order')
  if (order.bank_account_id !== null) throw new NotPorted('order bound to a bank account')
  const credit = order.payment_status === 'غير مدفوع'
  const cash = (S.CASH_WORDS as string[]).includes(String(order.payment_method))
  if (!credit && !cash && (await c.query('select 1 from bank_accounts where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('bank accounts present')
  if (f(order.balance_due) !== 0 || f(order.paid_after_sale) !== 0) throw new NotPorted('order settled after sale')
  const debit = credit ? 'receivable' : cash ? 'cash' : 'bank'
  const paid = credit ? total : round3(Math.max(0, total - 0 - 0))
  const at = String(order.at_t)
  if (total > 0 || paid > 0) {
    const lines: { account: string; debit?: number; credit?: number }[] = []
    if (paid > 0) lines.push({ account: debit, debit: paid })
    if (exactSubtotal > 0) lines.push({ account: 'sales', credit: exactSubtotal })
    if (tax > 0) lines.push({ account: 'tax_payable', credit: tax })
    await post(c, bid, M.sale_entry + order.number, lines, at, S.SALE, order.branch_id, order.user_id, orderId)
  }
  const charged = round3(round3(Math.max(0, cost)))
  if (charged > 0) await post(c, bid, M.cost_entry + order.number, [{ account: 'cogs', debit: charged }, { account: 'inventory', credit: charged }], at, S.SALE_COST, order.branch_id, order.user_id, orderId)
}
