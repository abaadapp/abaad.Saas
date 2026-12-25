/**
 * T5-0 — مكتبة المخزون المشتركة: StockLedger وBranchStock كما في Laravel، في موضعٍ واحد.
 * استُخرجت من نسخٍ مكرّرة في t3/sale.ts وt3c/cancel.ts وt3d/ret.ts (السلوك نفسه، بإثبات الاختبارات الكاملة).
 * كلّ دالّة تعمل داخل معاملة العميل `c` المفتوحة من المستدعي؛ لا تفتح معاملة ولا تلتزم.
 */
import type { PoolClient } from 'pg'
import { K } from '../t4/env.js'

/** الختم الزمنيّ بالثانية بتوقيت التطبيق (now() في Laravel مقطوعًا بالثانية عند الكتابة) */
export const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`

type Q = Pick<PoolClient, 'query'>

/** Contention::attempt — كتابةٌ في نقطة حفظ؛ اصطدام الفرادة (23505) يردّ null ويُبقي المعاملة حيّة (PostgreSQL يُجهضها بغير ذلك) */
export async function attempt<T>(c: Q, write: () => Promise<T>): Promise<T | null> {
  await c.query('savepoint t5_attempt')
  try {
    const out = await write()
    await c.query('release savepoint t5_attempt')
    return out
  } catch (e: any) {
    if (e?.code === '23505') {
      await c.query('rollback to savepoint t5_attempt')
      await c.query('release savepoint t5_attempt')
      return null
    }
    throw e
  }
}

/** StockLedger::lockShelves — صفوف الأصناف بترتيب الرقم قبل أيّ قفلٍ على صفّ المتجر */
export async function lockShelves(c: Q, bid: number | string, productIds: Array<number | string | null | undefined>): Promise<void> {
  const ids = [...new Set(productIds.map((x) => Number(x)).filter((x) => Number.isSafeInteger(x) && x !== 0))].sort((a, b) => a - b)
  if (!ids.length) return
  await c.query('select id from products where business_id = $1 and id = any($2) order by id for update', [bid, ids])
}

/** BranchStock::ensureAllocated — أوّل حركة لصنفٍ لم يُوزَّع تضع رصيده كلّه في أوّل فروع المتجر (الفرع الرئيسيّ لا الفاعل) */
export async function ensureAllocated(c: Q, bid: number | string, productId: number | string, quantity: number | string): Promise<void> {
  if ((await c.query('select 1 from branch_stocks where product_id = $1 limit 1', [productId])).rowCount) return
  const main = (await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
  if (!main) return
  await attempt(c, () => c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, main, productId, quantity]))
}

/** BranchStock::adjust — جملة UPDATE واحدة؛ فإن لم يوجد الصفّ يُنشأ في نقطة حفظ وعند الاصطدام يُطبَّق الفرق على ما أنشأه السابق */
export async function adjust(c: Q, bid: number | string, branchId: number | string | null, productId: number | string, delta: number): Promise<void> {
  if (!branchId || delta === 0) return
  const apply = async () => (await c.query(`update branch_stocks set quantity = quantity + $3, updated_at = ${STAMP} where branch_id = $1 and product_id = $2`, [branchId, productId, delta])).rowCount ?? 0
  if (await apply()) return
  const created = await attempt(c, () => c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, branchId, productId, delta]))
  if (created === null) await apply()
}

/** BranchStock::draw — خصمٌ مشروط لا ينزل تحت الصفر في جملةٍ واحدة؛ false إن لم يكفِ الرفّ */
export async function draw(c: Q, branchId: number | string, productId: number | string, amount: number): Promise<boolean> {
  if (amount <= 0) return true
  return ((await c.query(`update branch_stocks set quantity = quantity - $3, updated_at = ${STAMP} where branch_id = $1 and product_id = $2 and quantity >= $3`, [branchId, productId, amount])).rowCount ?? 0) > 0
}

/** BranchStock::books — [الصنف][الفرع] => الكمّيّة؛ والصنف بلا صفوف يُنسب رصيده كلّه إلى أوّل فرع */
export async function books(c: Q, bid: number | string): Promise<Record<number, Record<number, number>>> {
  const main = (await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
  const stocks = (await c.query('select product_id, branch_id, quantity from branch_stocks where business_id = $1', [bid])).rows
  const by = new Map<number, Record<number, number>>()
  for (const s of stocks) {
    const m = by.get(Number(s.product_id)) ?? {}
    m[Number(s.branch_id)] = Number(s.quantity)
    by.set(Number(s.product_id), m)
  }
  const out: Record<number, Record<number, number>> = {}
  for (const p of (await c.query('select id, quantity from products where business_id = $1 and deleted_at is null order by id', [bid])).rows) {
    out[Number(p.id)] = by.get(Number(p.id)) ?? (main ? { [Number(main)]: Number(p.quantity) } : {})
  }
  return out
}

/** InventoryMovement::create — حركةٌ مقيَّدة للتدقيق (الكمّيّة نصّ بإشارة) */
export async function note(
  c: Q,
  m: { bid: number | string; branchId: number | string | null; product: { id: any; name: any; sku: any }; type: string; delta: number; employee: string | null; note?: string | null }
): Promise<void> {
  await c.query(
    `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, updated_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,${STAMP},${STAMP})`,
    [m.bid, m.branchId, m.product.id, m.product.name, m.product.sku, m.type, (m.delta > 0 ? '+' : '') + m.delta, m.employee, m.note ?? null]
  )
}

/**
 * StockLedger::move لصنفٍ واحد — ensureAllocated ثمّ زيادة الإجماليّ ثمّ رفّ الفرع ثمّ الحركة.
 * `product` صفّ products كما قُرئ (مقفلًا) قبل التغيير. الصنف غير المرتبط بالمخزون لا يتحرّك.
 * `correction: true` = سلوك OrderCorrection::moveStock (لا توزيع بلا فرع). يردّ true إن تحرّك.
 */
export async function move(
  c: Q,
  o: { bid: number | string; branchId: number | string | null; product: any; delta: number; type: string; employee: string | null; note?: string | null; correction?: boolean }
): Promise<boolean> {
  if (o.delta === 0 || !o.product) return false
  if (!(o.product.tracks_stock ?? true)) return false
  // StockLedger::move يوزّع دائمًا؛ OrderCorrection::moveStock (الإلغاء والمرتجع) لا يوزّع إلّا لطلبٍ له فرع (`if ($branchId)`)
  if (!o.correction || o.branchId) await ensureAllocated(c, o.bid, o.product.id, o.product.quantity)
  await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [o.product.id, o.delta])
  await adjust(c, o.bid, o.branchId, o.product.id, o.delta)
  await note(c, { bid: o.bid, branchId: o.branchId, product: o.product, type: o.type, delta: o.delta, employee: o.employee, note: o.note })
  return true
}
