// C13 — one successful write per older (T2…T11) write route, so that the LiveStamp cache key is compared where the owner's own run does not look at it.
//   node auto/scenario.mjs --file "$PWD/c13/scenarios/stamp.mjs"      Writes only; the C* workers compare the stamp in their own runners.
import { q } from '../../auto/lib.mjs'
const branch = 'select id from branches where business_id=1 and deleted_at is null order by id limit 1', rose = "select id from products where sku='T3-ROSE' and business_id=1"
const roseId = (await q(rose))[0].id
// the shelf row the first sale would create; without it every stock write also books the opening allocation (kept: slot databases only)
await q(`insert into branch_stocks (business_id, branch_id, product_id, quantity, created_at, updated_at) select 1, (${branch}), $1, (select quantity from products where id = $1), now(), now() where not exists (select 1 from branch_stocks where product_id = $1)`, [roseId])
const sold = (extra = '') => `select o.number from orders o join order_items i on i.order_id = o.id where o.business_id = 1 and o.status <> 'ملغي' and i.quantity >= 2 and not exists (select 1 from customer_invoice_orders c where c.order_id = o.id) and exists (select 1 from order_items x where x.order_id = o.id having count(*) = 1) ${extra} order by o.id desc limit 1`
const W = (name, path, body, vars = {}, o = {}) => ({ name: 'stamp/' + name, actor: 'admin_a', vars, steps: [{ method: 'POST', path, referer: '/admin/dashboard', body, ...o }] })
const hasOrder = (await q(sold())).length > 0 // after t3/t3c; a fresh slot has no sale to correct
if (!hasOrder) console.log('# no sold order in this database: DELETE/PUT admin/orders are skipped')
export default [
  W('POST admin/expenses', '/admin/expenses', { type: 'إيجار', amount: '12.345', method: 'نقدي', spent_at: '2026-12-10' }),
  { ...W('POST pos/checkout', '/pos/checkout', { items: [{ id: '{{rose}}', name: 'x', qty: 2 }], payment_method: 'نقدي' }, { rose }, { xhr: false, referer: '/pos', headers: { Accept: 'application/json' } }), actor: 'cashier_a' },
  { ...W('POST admin/inventory/adjustments', '/admin/inventory/adjustments', { branch_id: '{{branch}}', product_id: '{{rose}}', quantity_delta: -2, reason: 'تلف', adjusted_at: '2026-12-10' }, { branch, rose }),
    normalise: { mask: [{ table: 'expenses', column: 'reference', regex: '^(SHR-\\d{14}-)\\d+$', replace: '$1«rand»', reason: 'three random digits' }] } },
  { ...W('POST admin/inventory/stocktake', '/admin/inventory/stocktake', { branch_id: '{{branch}}', counts: { [roseId]: 7 } }, { branch }), normalise: { mask: [{ table: 'expenses', column: 'reference', regex: '^(SHR-\\d{14}-)\\d+$', replace: '$1«rand»', reason: 'three random digits' }] } },
  W('POST admin/inventory/movements', '/admin/inventory/movements', { branch_id: '{{branch}}', product_id: '{{rose}}', type: 'إضافة كمية', quantity: 5 }, { branch, rose }),
  // a key that is not a number: Laravel casts it, counts nothing and answers 302
  { ...W('POST admin/inventory/stocktake non-numeric key', '/admin/inventory/stocktake', { branch_id: '{{branch}}', counts: { abc: 7 } }, { branch }) },
  W('POST admin/customer-payments', '/admin/customer-payments', { customer_id: '{{customer}}', amount: 1.005, method: 'نقدي', request_key: 'c13-stamp-1' }, { customer: "select id from customers where business_id = 1 and deleted_at is null order by id limit 1" }),
  W('DELETE admin/orders/{number}', '/admin/orders/{{number}}', { reason: 'تجربة' }, { number: sold() }, { method: 'DELETE', referer: '/admin/orders' }),
  W('PUT admin/orders/{number}/items/{item}', '/admin/orders/{{number}}/items/{{item}}', { quantity: 1, reason: 'تجربة' }, { number: sold(), item: sold().replace('select o.number', 'select i.id') }, { method: 'PUT', referer: '/admin/orders' }),
  W('POST admin/integrations/whatsapp/numbers', '/admin/integrations/whatsapp/numbers', { notifications: 'api' }),
  W('POST admin/integrations/whatsapp/auto-reply', '/admin/integrations/whatsapp/auto-reply', { enabled: true, ar: 'مرحبًا', en: 'Hello', branch_id: null, cooldown_hours: 12 }),
].filter((d) => hasOrder || !/admin\/orders/.test(d.name))
