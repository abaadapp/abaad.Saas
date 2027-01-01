import { command, FAILED, OK } from '../define.js'
import { type Ctx, type Row, cachePrefix, num } from '../ctx.js'
import { now, stamp } from '../clock.js'
import { EXPENSE } from '../support/books.js'
import { deleteFile, forgetImage } from '../support/files.js'

const WINDOW = 90, DISMISSALS = 30, HISTORY = 30, VISITS = 400
/** DomainException: رفضٌ معروف، يبقى الصفُّ في المحذوفات. وما عداه يُبلَّغ ويُسمّى صفُّه ولا يوقف البقيّة، ثمّ يخرج الأمرُ بفشل */
class Kept extends Error {}

/** Books::expenseHasHistory */
async function hasHistory(x: Ctx, e: Row): Promise<boolean> {
  return (await x.one('select 1 from journal_entries where sourceable_type = $1 and sourceable_id = $2 limit 1', [EXPENSE, e.id])) !== null
    || (e.transaction_id !== null && (await x.one('select 1 from transactions where id = $1 and journal_entry_id is not null limit 1', [e.transaction_id])) !== null)
    || e.method === 'قيد داخلي'
}
/** Expense::sheetItSettles */
const settlesSheet = async (x: Ctx, e: Row) => (await x.one('select 1 from boutique_settlements where business_id = $1 and expense_id = $2 limit 1', [e.business_id, e.id])) !== null
/** TrashController::productPurgeRefusal */
const productKept = async (x: Ctx, p: Row) => Math.trunc(num(p.quantity)) !== 0
  || (await x.one('select 1 from branch_stocks where product_id = $1 and quantity <> 0 limit 1', [p.id])) !== null
  || (await x.one('select 1 from stock_adjustments where product_id = $1 limit 1', [p.id])) !== null
  || (await x.one('select 1 from recipe_items where component_product_id = $1 limit 1', [p.id])) !== null
/** TrashController::customerPurgeRefusal — مستنداتٌ ماليّة تبقى بصاحبها */
const customerKept = async (x: Ctx, id: number) => { for (const t of ['customer_invoices', 'customer_payments', 'customer_payment_links']) if (await x.one(`select 1 from ${t} where customer_id = $1 limit 1`, [id])) return true; return false }
/** BoutiqueHistory::productSold */
const soldForBoutique = async (x: Ctx, id: number) => (await x.one('select 1 from order_items where product_id = $1 and boutique_id is not null limit 1', [id])) !== null
  || (await x.one('select 1 from boutique_component_dues where product_id = $1 limit 1', [id])) !== null
/** ProductImages::files — صورُ الصنف التي لا يعرضها صنفٌ آخر في متجره */
async function filesOf(x: Ctx, p: Row): Promise<string[]> {
  const mine = [p.image, ...(await x.q('select path from product_images where product_id = $1', [p.id])).map((r) => r.path)].filter((v) => v !== null && v.trim() !== '' && !v.startsWith('http'))
  if (!mine.length) return []
  const shared = new Set((await x.q(`select image as path from products where business_id = $1 and id <> $2 and image = any($3) union all select path from product_images where business_id = $1 and product_id <> $2 and path = any($3)`, [p.business_id, p.id, mine])).map((r) => r.path))
  return mine.filter((v) => !shared.has(v))
}

const PURGE: Record<string, (x: Ctx, row: Row) => Promise<void>> = {
  async expense(x, row) {
    const file = await x.tx(async () => {
      const e = await x.one('select * from expenses where business_id = $1 and id = $2 and deleted_at is not null limit 1 for update', [row.business_id, row.id])
      if (!e || (await hasHistory(x, e))) throw new Kept()
      if (e.transaction_id !== null) await x.q('delete from transactions where id = $1', [e.transaction_id])
      // Expense::deleting — مصروفُ راتبٍ لا يُحذف بنموذجه أبدًا، ومصروفُ ورقة بوتيك كذلك
      if (e.payroll_key !== null || (await settlesSheet(x, e))) throw new Kept()
      await x.q('delete from expenses where id = $1', [e.id])
      return e.attachment as string | null
    })
    if (file && !file.startsWith('http')) deleteFile('private', file)
  },
  async product(x, row) {
    if (await soldForBoutique(x, Number(row.id))) throw new Kept()
    await x.tx(async () => {
      const p = await x.one('select * from products where business_id = $1 and id = $2 and deleted_at is not null limit 1 for update', [row.business_id, row.id])
      if (!p || (await productKept(x, p))) throw new Kept()
      for (const f of await filesOf(x, p)) await forgetImage(f, async () => (await filesOf(x, p)).includes(f))
      await x.q('delete from branch_stocks where product_id = $1', [p.id])
      await x.q('delete from products where id = $1', [p.id])
    })
  },
  async customer(x, row) {
    await x.tx(async () => {
      const c = await x.one('select id from customers where business_id = $1 and id = $2 and deleted_at is not null limit 1 for update', [row.business_id, row.id])
      if (!c || (await customerKept(x, Number(c.id)))) throw new Kept()
      await x.q('delete from customers where id = $1', [c.id])
    })
    if (row.business_id) { const key = cachePrefix() + 'customer-phone-review-ids:' + row.business_id; await x.q('delete from cache where key = any($1)', [[key, cachePrefix() + 'illuminate:cache:flexible:created:customer-phone-review-ids:' + row.business_id]]) }
  },
}

/** TrashPurge — محوُ ما انقضت مهلتُه في السلّة، ثمّ إخفاءاتُ التنبيهات القديمة، ثمّ دوراتُ المتابعة المنتهية */
export default command({
  name: 'trash:purge',
  description: 'محو المحذوفات التي انقضت مهلة استردادها محوًا نهائيًّا',
  options: [{ name: 'days', value: true, description: 'المهلة بالأيام — تُقرأ من TrashController افتراضًا' }, { name: 'dry-run', description: 'يعدّ ولا يمحو' }],
  async run(x, input) {
    const asked = input.value('days'), days = asked === null || asked === '' || asked === '0' ? WINDOW : Math.trunc(num(asked)), dry = input.flag('dry-run')
    const cutoff = stamp(now().minus({ days }))
    let total = 0, kept = 0, keptProducts = 0, keptCustomers = 0, refused = 0
    const failed: string[] = []
    for (const [type, table] of [['product', 'products'], ['expense', 'expenses'], ['customer', 'customers']]) {
      let erased = 0
      for (const row of await x.q(`select * from ${table} where deleted_at is not null and deleted_at < $1`, [cutoff])) {
        if (type === 'expense' && ((await hasHistory(x, row)) || (await settlesSheet(x, row)))) { kept++; continue }
        if (type === 'product' && (await productKept(x, row))) { keptProducts++; continue }
        if (type === 'customer' && (await customerKept(x, Number(row.id)))) { keptCustomers++; continue }
        if (!dry) { try { await PURGE[type](x, row) } catch (e) { if (e instanceof Kept) refused++; else { failed.push(`${type}#${row.id}`); x.report(e, { type, id: Number(row.id), business_id: Number(row.business_id) }) } continue } }
        erased++; total++
      }
      x.line(`  ${type.padEnd(8)} ${erased}`)
    }
    x.info(dry ? `سيُمحى ${total} صفًّا مضى على حذفها أكثر من ${days} يومًا` : `مُحي ${total} صفًّا نهائيًّا (أقدم من ${days} يومًا)`)
    if (kept > 0) x.line(`  أُبقي ${kept} مصروفًا دليلًا محاسبيًّا لا يُمحى — له قيدٌ في الدفتر، أو هو مصروفُ ورقة تسوية بوتيك`)
    if (keptProducts > 0) x.line(`  أُبقي ${keptProducts} صنفًا في المحذوفات — له رصيدٌ في المخزون أو سجلُّ تسويات بقيودها؛ يُشطب رصيدُه من «تسويات المخزون» أولًا`)
    if (keptCustomers > 0) x.line(`  أُبقي ${keptCustomers} عميلًا في المحذوفات — له فواتير أو تحصيلات أو روابط دفع تبقى بصاحبها`)
    if (refused > 0) x.line(`  تُخطّي ${refused} صفًّا رُفض محوُه عند دوره (استُعيد قبل لحظة، أو صار له سجلّ) — مسمًّى في السجلّ`)
    const sweep = async (label: string, table: string, where: string, age: number, will: (n: number) => string, did: (n: number) => string) => {
      const before = stamp(now().minus({ days: age })), n = Number((await x.one(`select count(*) as n from ${table} where ${where} < $1`, [before]))!.n)
      if (!dry && n > 0) await x.q(`delete from ${table} where ${where} < $1`, [before])
      x.line(`  ${label} ${n}`); x.info(dry ? will(n) : did(n))
    }
    await sweep('تنبيهات', 'dismissed_notifications', 'created_at', DISMISSALS, (n) => `سيُمحى ${n} صفَّ إخفاءٍ انقضت مدّته`, (n) => `مُحي ${n} صفَّ إخفاءٍ انقضت مدّته (أقدم من ${DISMISSALS} يومًا)`)
    await sweep('دورات', 'notification_states', 'resolved_at', HISTORY, (n) => `سيُمحى ${n} صفَّ متابعةٍ خرج من السجلّ`, (n) => `مُحي ${n} صفَّ متابعةٍ خرج من السجلّ (أقدم من ${HISTORY} يومًا)`)
    // مجاميعُ زيارات صفحتي تبقى 400 يوم. وقبل أن يُركَّب جدولُها لا شيء
    if ((await x.one("select to_regclass('public.bio_visits') is not null as yes"))!.yes) await sweep('زيارات', 'bio_visits', 'day', VISITS, (n) => `سيُمحى ${n} صفَّ إحصاءٍ انقضت مدّته`, (n) => `مُحي ${n} صفَّ إحصاءٍ انقضت مدّته (أقدم من ${VISITS} يومًا)`)
    if (failed.length) { x.line(`تعذّر محوُ ${failed.length} صفًّا بخطأٍ غير متوقَّع: ${failed.join('، ')} — التفاصيل في السجلّ`); return FAILED }
    return OK
  },
})
