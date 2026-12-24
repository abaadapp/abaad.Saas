// LiveStamp (ختم «هل تغيّر شيء؟» في جدول cache): كلّ كتابةٍ منقولة تُحرّك ختم متجرها كما في Laravel (terminating → LiveStamp::flush).
// المشغّل العامّ يقارن الآن مفاتيح live-stamp المتحرّكة بطول قيمتها (auto/scenario.mjs). ست كتابات من T2/T3/T5B + مفتاح عدّ غير رقميّ (Laravel يردّ 302).
import { q } from '../lib.mjs'
const branch = 'select id from branches where business_id=1 and deleted_at is null order by id limit 1', rose = `select product_id from branch_stocks s join products p on p.id = s.product_id where p.business_id = 1 and s.quantity >= 5 and p.deleted_at is null and p.tracks_stock is not false order by (p.sku = 'T3-ROSE') desc, p.id limit 1`
const roseId = Object.values((await q(rose))[0] ?? (await q("select id from products where sku='T3-ROSE' and business_id=1"))[0])[0]
const W = (name, path, body, vars = {}, o = {}) => ({ name: 'stamp/' + name, actor: 'admin_a', vars, steps: [{ method: 'POST', path, referer: '/admin/dashboard', body, ...o }] })
export default [
  W('POST admin/expenses', '/admin/expenses', { type: 'إيجار', amount: '12.345', method: 'نقدي', spent_at: '2026-12-10' }),
  { ...W('POST pos/checkout', '/pos/checkout', { items: [{ id: '{{rose}}', name: 'x', qty: 2 }], payment_method: 'نقدي' }, { rose }, { xhr: false, referer: '/pos', headers: { Accept: 'application/json' } }), actor: 'cashier_a' },
  { ...W('POST admin/inventory/adjustments', '/admin/inventory/adjustments', { branch_id: '{{branch}}', product_id: '{{rose}}', quantity_delta: -2, reason: 'تلف', adjusted_at: '2026-12-10' }, { branch, rose }),
    normalise: { mask: [{ table: 'expenses', column: 'reference', regex: '^SHR-\\d{14}-\\d+$', replace: 'SHR-«ts»-«rand»', reason: 'wall-clock second of the write (differs between the two sides under load) and three random digits' }] } },
  { ...W('POST admin/inventory/stocktake', '/admin/inventory/stocktake', { branch_id: '{{branch}}', counts: { [roseId]: 7 } }, { branch }), normalise: { mask: [{ table: 'expenses', column: 'reference', regex: '^SHR-\\d{14}-\\d+$', replace: 'SHR-«ts»-«rand»', reason: 'wall-clock second of the write (differs between the two sides under load) and three random digits' }] } },
  W('POST admin/inventory/movements', '/admin/inventory/movements', { branch_id: '{{branch}}', product_id: '{{rose}}', type: 'إضافة كمية', quantity: 5 }, { branch, rose }),
  // a key that is not a number: Laravel casts it, counts nothing and answers 302
  { ...W('POST admin/inventory/stocktake non-numeric key', '/admin/inventory/stocktake', { branch_id: '{{branch}}', counts: { abc: 7 } }, { branch }) },
]
