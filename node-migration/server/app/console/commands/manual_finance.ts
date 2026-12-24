/** C3 — أدواتُ الاستدراك التي تُشغَّل بيدٍ ولا تُجدوَل: معاملاتُ دخلٍ ناقصة، وتحصيلات، وبضاعةٌ وفاقدٌ بلا قيد، وتوازنُ الفروع */
import { command, FAILED, OK } from '../define.js'
import { type Ctx, type Row, num } from '../ctx.js'
import { day, now, parse, stamp } from '../clock.js'
import { amount3, round3 } from '../../t3/money.js'
import { chunkById } from '../support/eloquent.js'
import { account, post, trialTotals } from '../support/ledger.js'
import { EXPENSE } from '../support/books.js'

const SOLD = `is_held = false and status <> 'ملغي'`
const PO = 'App\\Models\\PurchaseOrder', GRN = 'App\\Models\\GoodsReceiptNote', SI = 'App\\Models\\SupplierInvoice', PAYMENT = 'App\\Models\\CustomerPayment'
const given = (v: string | null) => v !== null && v !== '' && v !== '0'
const shops = async (x: Ctx, only: string | null) => (given(only) ? x.q('select id, name from businesses where id = $1 order by id', [only]) : x.q('select id, name from businesses order by id'))
/** str_pad بالبايت كما في sprintf('%-28s') */
const padBytes = (s: string, n: number) => s + ' '.repeat(Math.max(0, n - Buffer.byteLength(s)))
const only = { name: 'business', value: true, description: 'متجرٌ بعينه' }
const dryRun = { name: 'dry-run', description: 'اعرض ولا تكتب' }

const incomeOf = (o: Row, seller: string | null): Row => ({
  business_id: Number(o.business_id), order_id: Number(o.id), reference: o.number, description: 'مبيعات نقطة البيع — ' + (o.customer_name ?? 'عميل نقدي'), method: o.payment_method ?? 'نقدي',
  type: 'دخل', amount: o.total, tax_amount: o.tax ?? 0, employee_name: seller, occurred_at: o.ordered_at ?? o.created_at,
})
/** BackfillSalesTransactions */
export const backfillSales = command({
  name: 'finance:backfill-sales', description: 'إنشاء معاملات دخل للمبيعات القديمة التي لا تملك معاملة مالية', options: [only],
  async run(x, input) {
    const b = input.value('business'); let created = 0
    const orders = await x.q(`select * from orders where ${SOLD}${given(b) ? ' and business_id = $1' : ''} and not exists (select 1 from transactions t where t.order_id = orders.id and t.deleted_at is null) order by id`, given(b) ? [b] : [])
    for (const o of orders) { await x.insert('transactions', incomeOf(o, o.employee_name ?? '—')); created++ }
    x.info(`تم إنشاء ${created} معاملة دخل للمبيعات القديمة.`)
    return OK
  },
})
/** RepairOrderIncome */
export const repairOrderIncome = command({
  name: 'finance:repair-order-income', description: 'يكتب قيد الدخل الناقص للفواتير المباعة', options: [only, dryRun],
  async run(x, input) {
    const dry = input.flag('dry-run'), b = input.value('business')
    const where = `${SOLD} and not exists (select * from transactions where orders.id = transactions.order_id and type = 'دخل' and transactions.deleted_at is null)${given(b) ? ' and business_id = $1' : ''}`, values = given(b) ? [b] : []
    const total = Number((await x.one(`select count(*) as n from orders where ${where}`, values))!.n)
    if (total === 0) { x.info('كلّ فاتورةٍ مباعة لها قيدُ دخلها.'); return OK }
    x.line(`فواتير بلا قيد دخل: ${total}`)
    let written = 0, sum = 0
    await chunkById(x, 'orders', where, values, 200, async (o) => { sum += num(o.total); written++; if (!dry) await x.insert('transactions', incomeOf(o, o.employee_name)) })
    x.info(`${dry ? 'كان سيُكتب ' : 'كُتب '}${written} قيدًا بمجموع ${amount3(sum)}`)
    return OK
  },
})

const CHEQUE = 'شيك'
const isCheque = (p: Row) => String(p.method ?? '').trim() === CHEQUE
/** CollectionRows::incomeOf — ما خُصّص لفواتيرَ لا طلباتِ خلفها (الطلبُ كُتب دخلُه يوم بيعه) */
const collected = async (x: Ctx, p: Row) => round3(Math.max(0, Math.min(num((await x.one(`select sum(a.amount) as s from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id
  where a.customer_payment_id = $1 and i.business_id = $2 and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id)`, [p.id, p.business_id]))!.s), num(p.amount))))
/** CollectionRows::record */
async function recordCollection(x: Ctx, p: Row, amount: number): Promise<void> {
  const cheque = isCheque(p)
  const entry = await x.one('select id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 order by id desc limit 1', [p.business_id, PAYMENT, p.id, cheque ? 'تحصيل شيك' : 'تحصيل عميل'])
  let when = cheque && p.cheque_settled_at ? parse(p.cheque_settled_at) : parse(p.occurred_at)
  if (day(when) === day(now()) && when.toFormat('HH:mm:ss') === '00:00:00') when = now()
  const numbers = [...new Set((await x.q(`select i.number from customer_payment_allocations a join customer_invoices i on i.id = a.customer_invoice_id where a.customer_payment_id = $1
    and not exists (select 1 from customer_invoice_orders o where o.customer_invoice_id = i.id) order by i.id`, [p.id])).map((r) => r.number).filter((n) => n && n !== '0'))]
  const customer = (await x.one('select name from customers where business_id = $1 and id = $2 and deleted_at is null limit 1', [p.business_id, p.customer_id]))?.name
  const description = `${x.__('تحصيل فاتورة')} ${numbers.join('، ')}${customer ? ' — ' + customer : ''}${p.external_reference ? ` — ${x.__('مرجع')} ${p.external_reference}` : ''}`
  await x.insert('transactions', {
    business_id: Number(p.business_id), customer_payment_id: Number(p.id), reference: p.number, description: [...description].slice(0, 255).join(''), kind: 'customer_collection', type: 'دخل',
    method: p.method === 'تحويل' ? 'تحويل بنكي' : p.method, bank_account_id: p.bank_account_id, amount, tax_amount: 0, employee_name: null, occurred_at: stamp(when), journal_entry_id: entry?.id ?? null,
  })
}
/** BackfillCustomerCollections — تجريبٌ ما لم يُقل ‎--apply‎ */
export const backfillCollections = command({
  name: 'finance:backfill-collections', description: 'استدراك صفوف الحركة المالية لتحصيلات فواتير العملاء الغائبة',
  options: [only, { name: 'apply', description: 'اكتب فعلًا (بدونه: تجريبٌ بلا كتابة)' }, { name: 'dry-run', description: 'تجريبٌ — هو الافتراضيّ' }],
  async run(x, input) {
    const apply = input.flag('apply') && !input.flag('dry-run')
    x.info(apply ? 'وضع الكتابة (--apply)' : 'تجريبٌ بلا كتابة — أضف --apply للكتابة')
    const t = { rows: 0, amount: 0, cancelled: 0, cheque: 0, none: 0, already: 0, failed: 0 }
    for (const b of await shops(x, input.value('business'))) {
      let rows = 0, amount = 0
      await chunkById(x, 'customer_payments', 'business_id = $1', [b.id], 200, async (p) => {
        if (await x.one('select 1 from transactions where customer_payment_id = $1 limit 1', [p.id])) { t.already++; return }
        if (p.cancelled_at !== null) { t.cancelled++; return }
        if (isCheque(p) && p.cheque_status !== 'محصَّل') { t.cheque++; return }
        const income = await collected(x, p)
        if (income <= 0) { t.none++; return }
        if (apply) try { await x.tx(() => recordCollection(x, p, income)) } catch (e: any) { t.failed++; x.error(`${p.number}: ${e.message}`); return }
        rows++; amount += income
        x.line(`  ${p.number}  ${p.occurred_at}  ${round3(income).toFixed(3)}`)
      })
      t.rows += rows; t.amount += amount
      x.line(`متجر ${b.id} (${b.name}): ${rows} صفًّا، ${round3(amount).toFixed(3)}`)
    }
    x.newLine()
    x.info(`${apply ? 'كُتب' : 'سيُكتب'} ${t.rows} صفًّا بمجموع ${round3(t.amount).toFixed(3)} — موجود سلفًا: ${t.already}، ملغى: ${t.cancelled}، شيك غير مصروف: ${t.cheque}، بلا حصّة دخل: ${t.none}، أخفق: ${t.failed}`)
    return t.failed > 0 ? FAILED : OK
  },
})

/** قفلُ المتجر ثمّ السؤالُ والكتابةُ في معاملةٍ واحدة */
const underShopLock = <T>(x: Ctx, bid: number, work: () => Promise<T>): Promise<T> => x.tx(async () => { await x.q('select id from businesses where id = $1 for update', [bid]); return work() })
/** PostMissingStockLosses::missing — شرطٌ واحدٌ للقائمة ولإعادة السؤال تحت القفل */
const missingLosses = (x: Ctx, bid: number, id: number | null = null): Promise<Row[]> => x.q(`select * from expenses where business_id = $1 and type = 'فاقد جرد' and deleted_at is null
  and not exists (select 1 from journal_entries j where j.sourceable_id = expenses.id and j.sourceable_type = $2)${id === null ? '' : ' and id = $3'} order by id`, id === null ? [bid, EXPENSE] : [bid, EXPENSE, id])
/** PostMissingStockLosses — رفضُ الدفتر يوقف الأمر كما في Laravel، وما سبقه مكتوب */
export const postMissingStockLosses = command({
  name: 'finance:post-missing-stock-losses', description: 'ترحيل فاقد الجرد الذي كُتب مصروفًا ولم يصل دفتر الأستاذ', options: [only, dryRun],
  async run(x, input) {
    const dry = input.flag('dry-run'), all = await shops(x, input.value('business')); let posted = 0, value = 0
    for (const b of all) {
      const bid = Number(b.id)
      const missing = await missingLosses(x, bid)
      if (!missing.length) continue
      const sum = round3(missing.reduce((s, e) => s + num(e.amount), 0))
      x.line(`  ${b.name} — ${missing.length} صفًّا بـ${amount3(sum)} ر.ع`)
      if (dry) { posted += missing.length; value += sum; continue }
      for (const listed of missing) {
        // والصفُّ يُقرأ ثانيةً تحت قفل المتجر (#474): ما رُحّل أو حُذف منذ قُرئت القائمةُ يُترك، وما عُدّل يُرحَّل كما هو الآن
        const amount = await underShopLock(x, bid, async () => {
          const [e] = await missingLosses(x, bid, Number(listed.id)), amount = round3(num(e?.amount))
          if (amount <= 0) return null
          await post(x, { bid, description: e.description ?? '', lines: [{ account: 'other_expenses', debit: amount }, { account: 'inventory', credit: amount }], date: e.spent_at === null ? now() : parse(e.spent_at), source: 'تعديل مخزون', from: { type: EXPENSE, id: Number(e.id), business_id: bid } })
          return amount
        })
        if (amount === null) continue
        posted++; value += amount
      }
    }
    if (posted === 0) { x.info('لا فاقدَ ينتظر ترحيلًا.'); return OK }
    x.newLine(); x.info(`${dry ? 'عدٌّ بلا كتابة — ' : ''}رُحّل ${posted} صفًّا بـ${amount3(value)} ر.ع`)
    for (const b of all) {
      const r = (await x.one('select sum(l.debit) as d, sum(l.credit) as c from journal_lines l join journal_entries j on j.id = l.journal_entry_id where j.business_id = $1', [b.id]))!, d = round3(num(r.d)), c = round3(num(r.c))
      x.line(`  ${b.name} — مدين ${amount3(d)} / دائن ${amount3(c)}${Math.abs(d - c) < 0.005 ? ' ✓' : ' ✗ فرق ' + amount3(d - c)}`)
    }
    return OK
  },
})

/** GoodsReceipts::itemValue — قيمةُ كمّيّةٍ من بندٍ بعد نصيبها من خصمه */
function itemValue(i: Row, quantity: number): number {
  const ordered = num(i.quantity), discount = num(i.discount)
  if (discount <= 0 || ordered <= 0) return round3(quantity * num(i.cost))
  const gross = round3(num(i.cost) * ordered), net = round3(gross - Math.min(gross, round3(discount)))
  return round3((net * Math.min(quantity, ordered)) / ordered)
}
/** GoodsReceipts::receivedOnOrder − recognizedStock */
async function receiptGap(x: Ctx, bid: number, poId: number): Promise<number> {
  const items = await x.q('select * from purchase_order_items where purchase_order_id = $1', [poId])
  const received = round3(items.filter((i) => i.product_id).reduce((s, i) => s + itemValue(i, num(i.received_quantity)), 0))
  const acc = await account(x, bid, 'inventory')
  const r = acc ? (await x.one(`select coalesce(sum(l.debit), 0) as d, coalesce(sum(l.credit), 0) as c from journal_lines l join journal_entries j on j.id = l.journal_entry_id where l.account_id = $1 and j.business_id = $2
    and ((j.sourceable_type = $4 and j.sourceable_id in (select id from goods_receipt_notes where purchase_order_id = $3)) or (j.sourceable_type = $5 and j.sourceable_id in (select id from supplier_invoices where purchase_order_id = $3)) or (j.sourceable_type = $6 and j.sourceable_id = $3))`, [acc.id, bid, poId, GRN, SI, PO]))! : { d: 0, c: 0 }
  return round3(received - round3(num(r.d) - num(r.c)))
}
/** PostMissingGoodsReceipts */
export const postMissingGoodsReceipts = command({
  name: 'finance:post-missing-goods-receipts', description: 'ترحيل بضاعةٍ استُلمت ولم يصل سندُها — إلى «بضاعة مستلمة بلا فاتورة»', options: [only, dryRun],
  async run(x, input) {
    const dry = input.flag('dry-run'), all = await shops(x, input.value('business')); let posted = 0, value = 0
    for (const b of all) {
      const bid = Number(b.id), rows: [Row, number][] = []
      for (const po of await x.q('select * from purchase_orders where business_id = $1 and exists (select 1 from purchase_order_items i where i.purchase_order_id = purchase_orders.id and i.product_id is not null and i.received_quantity > 0) order by id', [bid])) { const gap = await receiptGap(x, bid, Number(po.id)); if (gap > 0) rows.push([po, gap]) }
      if (!rows.length) continue
      const sum = round3(rows.reduce((s, r) => s + r[1], 0))
      x.line(`  ${b.name} — ${rows.length} أمرًا بـ${amount3(sum)} ر.ع`)
      if (dry) { posted += rows.length; value += sum; continue }
      for (const [listed] of rows) {
        // والفارقُ يُقاس ثانيةً تحت قفل المتجر (#474): ما قيّدته يدٌ أخرى يُنقص منه ويُرحَّل الباقي وحدَه
        const gap = await underShopLock(x, bid, async () => {
        const po = await x.one('select * from purchase_orders where id = $1', [listed.id]), gap = po ? await receiptGap(x, bid, Number(po.id)) : 0
        if (!po || gap <= 0) return null
        const at = (await x.one(`select max(received_at) as m from goods_receipt_notes where purchase_order_id = $1 and status = 'معتمد'`, [po.id]))!.m
        const memo = po.supplier_name && po.supplier_name !== '0' ? po.supplier_name : po.supplier_id ? ((await x.one('select name from suppliers where id = $1', [po.supplier_id]))?.name ?? null) : null
        await post(x, { bid, description: x.__('استدراك استلام — أمر ') + po.number, lines: [{ account: 'inventory', debit: gap }, { account: 'goods_received_not_invoiced', credit: gap, memo }], date: at ? parse(at) : now(), source: 'استدراك استلام', branchId: po.branch_id === null ? null : Number(po.branch_id), from: { type: PO, id: Number(po.id), business_id: bid } })
        return gap
        })
        if (gap === null) continue
        posted++; value += gap
      }
    }
    if (posted === 0) { x.info('لا استلامَ ينتظر ترحيلًا.'); return OK }
    x.newLine(); x.info(`${dry ? 'عدٌّ بلا كتابة — ' : ''}رُحّل ${posted} أمرًا بـ${amount3(value)} ر.ع`)
    if (!dry) for (const b of all) { const t = await trialTotals(x, Number(b.id)); x.line(`  ${Math.abs(t.debit - t.credit) < 0.0005 ? '✓' : '✗'} ${b.name} — مدين ${amount3(t.debit)} / دائن ${amount3(t.credit)}`) }
    return OK
  },
})

/** RepairBranchBalance — فرقُ الإجماليّ عن مجموع فروعه يُنسب إلى الفرع الأوّل */
export const repairBalance = command({
  name: 'inventory:repair-balance', description: 'ينسب الفرقَ بين إجمالي الصنف ومجموع فروعه إلى الفرع الأول', options: [{ ...only, description: 'نشاطٌ بعينه بدل الجميع' }, dryRun],
  async run(x, input) {
    const dry = input.flag('dry-run'), b = input.value('business'); let repaired = 0, skipped = 0
    const sums = new Map((await x.q('select product_id, sum(quantity) as total from branch_stocks group by product_id')).map((r) => [Number(r.product_id), Math.trunc(num(r.total))]))
    const first = new Map<number, number>(); for (const r of await x.q('select id, business_id from branches where deleted_at is null order by id')) if (!first.has(Number(r.business_id))) first.set(Number(r.business_id), Number(r.id))
    for (const p of given(b) ? await x.q('select * from products where business_id = $1 and deleted_at is null', [b]) : await x.q('select * from products where deleted_at is null')) {
      const id = Number(p.id), bid = Number(p.business_id)
      if (!sums.has(id)) continue
      const gap = Math.trunc(num(p.quantity)) - sums.get(id)!
      if (gap === 0) continue
      const branch = first.get(bid)
      if (!branch) { x.warn(`  ${p.name}: لا فرع لهذا النشاط — تُرك كما هو`); skipped++; continue }
      const book = Math.trunc(num((await x.one('select quantity from branch_stocks where branch_id = $1 and product_id = $2 limit 1', [branch, id]))?.quantity))
      if (gap < 0 && book + gap < 0) { x.warn(`  ${p.name}: فرقٌ سالب (${gap}) أكبر ممّا في الفرع — يحتاج نظرًا بيد`); skipped++; continue }
      const signed = (gap >= 0 ? '+' : '') + gap
      x.line(`  ${padBytes(p.name, 28)} ${signed} → فرع ${branch}`); repaired++
      if (dry) continue
      await x.tx(async () => {
        const { count } = await x.exec('update branch_stocks set quantity = quantity + $3, updated_at = $4 where branch_id = $1 and product_id = $2', [branch, id, gap, stamp()])
        if (!count) await x.insert('branch_stocks', { business_id: bid, branch_id: branch, product_id: id, quantity: gap })
        await x.insert('inventory_movements', { business_id: bid, branch_id: branch, product_id: id, product_name: p.name, sku: p.sku, type: 'تصحيح توازن', quantity: signed, employee_name: 'النظام', note: x.__('كميّةٌ أُضيفت بلا فرع فلم تكن تُباع — نُسبت إلى الفرع الأول') })
      })
    }
    x.newLine()
    x.info(dry ? `عرضٌ فقط — ${repaired} صنفًا سيُصحَّح، و${skipped} يحتاج نظرًا بيد.` : `صُحِّح ${repaired} صنفًا، و${skipped} يحتاج نظرًا بيد.`)
    return OK
  },
})
