/** C3 — App\Support\Books: ترحيلُ البيعة وتحريرُ المصروف المقدّم، كاملَين بكلّ فروعهما */
import { type Ctx, type Row, num } from '../ctx.js'
import { day, now, parse, type DateTime } from '../clock.js'
import { round3 } from '../../t3/money.js'
import { type Line, bankLeaf, fit, openOr, post, postable } from './ledger.js'
import { policyOn } from './policies.js'

export const ORDER = 'App\\Models\\Order'
export const EXPENSE = 'App\\Models\\Expense'
export const SALE = 'مبيعات'
export const SALE_COST = 'تكلفة مبيعات'
const EXPENSE_ACCRUAL = 'مصروف مستحق'
const EXPENSE_RELEASE = 'تحرير مصروف مقدّم'
const BOUTIQUE_ACCRUAL = 'حصة بوتيك يوم البيع'
export const TYPE_ACCOUNTS: Record<string, string> = { 'إيجار': 'rent', 'كهرباء وماء': 'utilities', 'تسويق': 'marketing', 'صيانة': 'maintenance', 'نقل وتوصيل': 'transport', 'مواد خام': 'direct_purchases' }
export const EXPENSE_ACCOUNTS = ['rent', 'utilities', 'marketing', 'maintenance', 'transport', 'direct_purchases', 'other_expenses']

/** Books::liveEntriesFor */
export const liveEntries = (x: Ctx, type: string, id: number) =>
  x.q(`select * from journal_entries where sourceable_type = $1 and sourceable_id = $2 and reversed_at is null and reverses_id is null${type === ORDER ? ` and source <> '${BOUTIQUE_ACCRUAL}'` : ''} order by id`, [type, id])

/** Books::expenseAccount — ما اختاره المتجرُ لنوعه، ثمّ الأنواعُ المعروفة، ثمّ «أخرى» */
export async function expenseAccount(x: Ctx, type: string | null, bid: number): Promise<string> {
  const name = (type ?? '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
  if (name !== '') {
    const chosen = (await x.one('select account_key from expense_types where business_id = $1 and name = $2 limit 1', [bid, name]))?.account_key
    if (EXPENSE_ACCOUNTS.includes(chosen)) return chosen
  }
  return Object.hasOwn(TYPE_ACCOUNTS, name) ? TYPE_ACCOUNTS[name] : 'other_expenses'
}

/** Books::costOf — لقطةُ التكلفة على البند، وبطاقةُ الصنف حين تكون صفرًا (إلّا بندَ البوتيك)، ومعها الإضافات */
export async function costOf(x: Ctx, order: Row): Promise<number> {
  const items = await x.q('select * from order_items where order_id = $1 order by id', [order.id])
  const card = (i: Row) => num(i.cost) <= 0 && i.boutique_id === null
  const missing = [...new Set(items.filter((i) => card(i) && i.product_id).map((i) => Number(i.product_id)))]
  const cards = new Map<number, number>()
  if (missing.length) for (const r of await x.q('select id, cost from products where business_id = $1 and id = any($2) and deleted_at is null', [order.business_id, missing])) cards.set(Number(r.id), num(r.cost))
  const addons = items.length ? await x.q('select * from order_item_addons where order_item_id = any($1) order by id', [items.map((i) => i.id)]) : []
  let cost = 0
  for (const i of items) {
    cost += (card(i) ? (cards.get(Number(i.product_id)) ?? 0) : num(i.cost)) * Math.trunc(num(i.quantity))
    for (const a of addons) if (Number(a.order_item_id) === Number(i.id)) cost += num(a.cost) * Math.trunc(num(a.quantity))
  }
  return cost
}

/** Books::paymobDebit — بيعةُ الموقع بالبطاقة: أين قُيّدت أوّلَ مرّة، وإلّا «Paymob تحت التسوية» */
async function paymobDebit(x: Ctx, order: Row): Promise<string | Row> {
  const bank = async () => (await bankLeaf(x, Number(order.business_id), order.bank_account_id === null ? null : Number(order.bank_account_id))) ?? 'bank'
  const first = await x.one(`select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 and reverses_id is null order by id limit 1`, [order.business_id, ORDER, order.id, SALE])
  if (!first) return 'paymob_clearing'
  if (!(await x.one(`select 1 from store_payment_intents where business_id = $1 and order_id = $2 and status = 'paid' limit 1`, [order.business_id, order.id]))) return bank()
  const took = await x.one(`select a.* from journal_lines l left join accounts a on a.id = l.account_id where l.journal_entry_id = $1 and l.debit > 0 and a.system_key is distinct from 'receivable' order by l.id limit 1`, [first.id])
  if (!took || took.id === null || took.system_key === 'paymob_clearing') return 'paymob_clearing'
  return (await postable(x, took)) ? took : bank()
}

/** Books::recordSale — «أله قيد؟» يُسأل تحت قفل المتجر (#472): الثانيةُ تنتظر الأولى حتّى تلتزم، ثمّ تقرأ قيدَها فتنصرف */
export async function recordSale(x: Ctx, order: Row): Promise<void> {
  await x.tx(async () => {
    await x.q('select id from businesses where id = $1 for update', [order.business_id])
    if (!(await liveEntries(x, ORDER, Number(order.id))).length) await writeSale(x, order)
  })
}
/** Books::writeSale — قيدُ البيعة وقيدُ تكلفتها في معاملةٍ واحدة */
async function writeSale(x: Ctx, order: Row): Promise<void> {
  const bid = Number(order.business_id), id = Number(order.id)
  const subtotal = round3(num(order.subtotal) - num(order.discount) + num(order.delivery_fee))
  const tax = round3(num(order.tax)), total = round3(num(order.total))
  const at = order.ordered_at ?? order.created_at ? parse(order.ordered_at ?? order.created_at) : now()
  const cost = round3(await costOf(x, order))
  const owedTo = async () => round3(num((await x.one('select sum(amount) as s from boutique_component_dues where order_id = $1', [id]))!.s))
  if (total <= 0 && cost <= 0 && (await owedTo()) <= 0) return
  const method = String(order.payment_method ?? '')
  const debit: string | Row = order.payment_status === 'غير مدفوع' ? 'receivable'
    : method === 'نقدي' || method === 'كاش' ? 'cash'
      : order.channel === 'website' && method === 'بطاقة' ? await paymobDebit(x, order)
        : ((await bankLeaf(x, bid, order.bank_account_id === null ? null : Number(order.bank_account_id))) ?? 'bank')
  const paid = debit === 'receivable' ? total : round3(Math.max(0, total - num(order.balance_due) - num(order.paid_after_sale)))
  const owed = debit === 'receivable' ? 0 : round3(total - paid)
  const common = { bid, date: at, branchId: order.branch_id === null ? null : Number(order.branch_id), userId: order.user_id === null ? null : Number(order.user_id), from: { type: ORDER, id, business_id: bid } }
  await x.tx(async () => {
    if (total > 0 || paid > 0) {
      const lines: Line[] = []
      if (paid > 0) lines.push({ account: debit, debit: paid })
      if (owed > 0) lines.push({ account: 'receivable', debit: owed })
      if (owed < 0) lines.push({ account: 'receivable', credit: -owed })
      if (subtotal > 0) lines.push({ account: order.channel === 'website' ? 'sales_website' : 'sales', credit: subtotal })
      if (tax > 0) lines.push({ account: 'tax_payable', credit: tax })
      await post(x, { ...common, description: x.__('بيع — فاتورة ') + order.number, lines, source: SALE })
    }
    const boutique = await owedTo()
    const shelf = round3(Math.max(0, cost - boutique)), charged = round3(shelf + boutique)
    if (charged > 0) {
      const lines: Line[] = [{ account: 'cogs', debit: charged }]
      if (shelf > 0) lines.push({ account: 'inventory', credit: shelf })
      if (boutique > 0) lines.push({ account: 'boutique_payable', credit: boutique })
      await post(x, { ...common, description: x.__('تكلفة بيع — فاتورة ') + order.number, lines, source: SALE_COST })
    }
    // BoutiqueSaleAccrual::accrue — سياسةٌ غيرُ متاحة في الكود (available=false)، فلا يُبلَغ ما بعدها. إن فُتحت يومًا تسقط البيعةُ هنا بصوتٍ لا بصمت (constants-check يكشف الفتح)
    if ((await x.one('select 1 from order_items where order_id = $1 and boutique_id is not null and boutique_settlement_id is null and boutique_accrual_entry_id is null limit 1', [id])) && (await policyOn(x, bid, 'boutique_sale_accrual')))
      throw new Error('boutique_sale_accrual is on: BoutiqueSaleAccrual::accrue is not ported')
  })
}

/** Books::hasPrepaidEntry — للمصروف قيدٌ حيّ (غيرُ الاستحقاق والتحرير) مدينُه «مصروفات مدفوعة مقدّمًا» */
async function hasPrepaidEntry(x: Ctx, expenseId: number): Promise<boolean> {
  const ids = (await liveEntries(x, EXPENSE, expenseId)).filter((e) => e.source !== EXPENSE_ACCRUAL && e.source !== EXPENSE_RELEASE).map((e) => e.id)
  return ids.length > 0 && (await x.one(`select 1 from journal_lines l join accounts a on a.id = l.account_id where l.journal_entry_id = any($1) and l.debit > 0 and a.system_key = 'prepaid_expenses' limit 1`, [ids])) !== null
}
/** Books::releasePrepaid — كلُّ حصّةٍ حلّت في معاملتها؛ ومصروفٌ لم يعد له قيدٌ مقدَّمٌ حيّ تُحذف حصصُه الباقية */
export async function releasePrepaid(x: Ctx, expense: Row, upTo: DateTime = now()): Promise<number> {
  const id = Number(expense.id), bid = Number(expense.business_id), limit = day(upTo.startOf('month'))
  const rows = await x.q('select * from expense_prepaid_releases where expense_id = $1 and journal_entry_id is null order by month', [id])
  if (!rows.length) return 0
  if (!((await hasPrepaidEntry(x, id)) && expense.deleted_at === null)) {
    await x.q('delete from expense_prepaid_releases where id = any($1)', [rows.map((r) => r.id)])
    return 0
  }
  let done = 0
  for (const row of rows) {
    if (row.month > limit) break
    await x.tx(async () => {
      const locked = await x.one('select * from expense_prepaid_releases where id = $1 limit 1 for update', [row.id])
      if (!locked || locked.journal_entry_id !== null) return
      const entry = await post(x, {
        bid, description: fit(x.__('تحرير مصروف مقدّم: ') + (expense.type ?? '') + ' ' + row.month.slice(0, 7)),
        lines: [{ account: await expenseAccount(x, expense.type, bid), debit: num(locked.amount), memo: expense.description }, { account: 'prepaid_expenses', credit: num(locked.amount) }],
        date: await openOr(x, bid, parse(row.month)), source: EXPENSE_RELEASE, branchId: expense.branch_id === null ? null : Number(expense.branch_id), from: { type: EXPENSE, id, business_id: bid },
      })
      await x.update('expense_prepaid_releases', locked, { journal_entry_id: Number(entry.id) })
      done++
    })
  }
  return done
}
