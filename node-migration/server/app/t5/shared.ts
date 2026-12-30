/** T5A — قراءات مشتركة بين شاشات المنتجات والمخزون: Demo::currentBranchId/branches/inventory وما يلزمها. قراءة فقط. */
import { db, K } from '../t4/env.js'
import { statusAt, statusFor } from './round.js'
import { roundN } from './round.js'
import { books } from './stock.js'
import { round3 } from '../t3/money.js'

/** Demo::currentBranchId — `current_branch` في الجلسة إن كان فرعًا من متجر المستخدم، وإلّا null. ومن في معاملةٍ يمرّر وصلتَها (`q`) */
export async function currentBranchId(bid: number, session: Record<string, any>, q: { query: (text: string, values: any[]) => Promise<any> } = db): Promise<number | null> {
  const id = Math.trunc(Number(session.current_branch ?? 0)) || 0
  if (id <= 0) return null
  return (await q.query('select 1 from branches where id = $1 and business_id = $2 and deleted_at is null', [id, bid])).rowCount ? id : null
}

/** Demo::branches — الفروع مع عدد الطلبات المبيعة والأجهزة (نفس استعلام T4) */
export async function branchesRows(bid: number) {
  const rows = await db.query(
    `select b.id, b.name, b.phone, b.address,
            (select count(*) from orders o where o.branch_id = b.id and o.is_held = false and o.status <> $2) as orders,
            (select count(*) from pos_devices d where d.branch_id = b.id) as devices
       from branches b where b.business_id = $1 and b.deleted_at is null order by b.id`,
    [bid, K.ORDER_CANCELLED]
  )
  return rows.rows.map((b: any) => ({ id: Number(b.id), name: b.name, phone: b.phone, address: b.address, orders: Number(b.orders), devices: Number(b.devices) }))
}

/** Demo::ln */
export const ln = (locale: string, ar: string | null, en: string | null) => (locale === 'en' && en !== null && en !== '' ? en : String(ar ?? ''))

/** Demo::inventory — صفوف المخزون بحسب الفرع الحاليّ (null = كلّ الفروع) */
export async function inventory(bid: number, here: number | null, locale: string) {
  const names = new Map<number, string>((await db.query('select id, name from branches where business_id = $1 and deleted_at is null', [bid])).rows.map((r: any) => [Number(r.id), r.name]))
  const stocks = new Map<number, any[]>()
  // بلا order by كما في Laravel (`BranchStock::where(...)->get()`): ترتيبُ الفروع في الصفّ ما تعطيه القاعدة
  for (const s of (await db.query('select product_id, branch_id, quantity from branch_stocks where business_id = $1', [bid])).rows) {
    const list = stocks.get(Number(s.product_id)) ?? []
    list.push(s)
    stocks.set(Number(s.product_id), list)
  }
  const bk = await books(db, bid)
  const prods = (await db.query("select *, to_char(updated_at, 'YYYY-MM-DD') as updated_ymd from products where business_id = $1 and deleted_at is null order by id", [bid])).rows
  const worth = (p: any, qty: number) => ((p.tracks_stock ?? true) && !p.boutique_id ? round3(Number(p.cost) * qty) : 0)
  return prods.map((p: any) => {
    const tracked = p.tracks_stock ?? true
    const total = Number(p.quantity)
    const hereQty = here ? Number((bk[Number(p.id)] ?? {})[here] ?? 0) : 0
    const alert = Number(p.alert_qty)
    const qty = here ? hereQty : total
    return {
      id: Number(p.id),
      name: p.name,
      name_en: p.name_en,
      label: ln(locale, p.name, p.name_en),
      sku: p.sku,
      qty,
      totalQty: total,
      min: p.alert_qty === null ? null : alert,
      status: here ? statusAt(tracked, hereQty, alert) : statusAt(tracked, total, alert),
      cost: Number(p.cost),
      value: worth(p, here ? hereQty : total),
      totalValue: worth(p, total),
      tracked,
      consigned: Boolean(p.boutique_id),
      updated: p.updated_ymd ?? '—',
      branches: (stocks.get(Number(p.id)) ?? [])
        .map((s: any) => ({ name: names.get(Number(s.branch_id)) ?? '—', qty: Number(s.quantity) }))
        .filter((b: any) => b.qty > 0),
    }
  })
}

/** BranchTransfers::inTransit — ما خرج من المصدر ولم يدخل رفًّا (سندات in_transit وdiscrepancy). ما لم يُستلم منه شيءٌ بعدُ `received_qty` فيه null، وهو صفرٌ في PHP */
export async function inTransit(bid: number) {
  const lines = (
    await db.query(
      `select l.branch_transfer_id, l.product_id, l.unit_cost, p.boutique_id,
              greatest(0, coalesce(l.sent_qty, 0) - coalesce(l.received_qty, 0) - l.lost_qty - l.returned_qty - l.late_qty) as outstanding
         from branch_transfer_lines l join branch_transfers t on t.id = l.branch_transfer_id
         left join products p on p.id = l.product_id and p.deleted_at is null
        where l.business_id = $1 and t.status in ('in_transit', 'discrepancy')
        order by l.id`,
      [bid]
    )
  ).rows.filter((l: any) => Number(l.outstanding) > 0)
  const products: Record<string, number> = {}
  for (const l of lines) products[String(l.product_id ?? '')] = (products[String(l.product_id ?? '')] ?? 0) + Number(l.outstanding)
  return {
    quantity: lines.reduce((s: number, l: any) => s + Number(l.outstanding), 0),
    value: roundN(lines.reduce((s: number, l: any) => s + (l.boutique_id ? 0 : Number(l.unit_cost) * Number(l.outstanding)), 0), 3),
    transfers: new Set(lines.map((l: any) => Number(l.branch_transfer_id))).size,
    products,
  }
}

export { statusFor }
