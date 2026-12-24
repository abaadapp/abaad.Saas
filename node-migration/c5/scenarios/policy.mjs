// C5 — الصندوق وسياسةُ «تقريب البوتيك بندًا بندًا» مشغّلة (المتاحةُ وحدها اليوم): بيعٌ ببندَي بوتيكٍ وبندٍ للمحلّ، آجل، إنقاص، إلغاء، ثمّ ورقةُ الشهر وما يُردّ بعدها.
// الإلغاءُ عند C8 والورقةُ عند C14: تعمل على شجرةٍ رُكّبت فيها الأبوابُ كلُّها (integration). 12.35٪ من 1.115 و3.345: مجموعُ البنود مقرَّبةً غيرُ تقريب المجموع.
import { q } from '../world.mjs'
export const KEY = 'accounting_policy.boutique_line_rounding'
export default () => {
  const out = [], post = (path, body = {}, x = {}) => ({ path, body, json: true, ...x })
  for (const [shop, as] of [[1, 'admin_a'], [5, 'admin_e']]) {
    const P = { a: 99701, b: 99702, own: 99703, c: 99704 }, name = { [P.a]: 'قطعة أ', [P.b]: 'قطعة ب', [P.own]: 'صنف المحلّ', [P.c]: 'قطعة البوتيك الثاني' }, l = (id, qty = 1, x = {}) => ({ id, name: name[id], qty, ...x })
    const base = [`delete from settings where business_id = ${shop} and key in ('vat_enabled', '${KEY}')`, `insert into settings (business_id, key, value) values (${shop}, 'vat_enabled', '0')`, `update businesses set boutiques_enabled = true, order_notes_and_edits_enabled = false where id = ${shop}`,
      `insert into boutiques (id, business_id, name, commission_rate) values (97, ${shop}, 'بوتيك سعود', 12.35), (98, ${shop}, 'الثاني', 7.77)`,
      `insert into products (id, business_id, name, price, cost, quantity, active, boutique_id) values (${P.a}, ${shop}, '${name[P.a]}', 1.115, 0, 90, true, 97), (${P.b}, ${shop}, '${name[P.b]}', 3.345, 0, 90, true, 97), (${P.own}, ${shop}, '${name[P.own]}', 2, 0.7, 90, true, null), (${P.c}, ${shop}, '${name[P.c]}', 1.115, 0, 90, true, 98)`,
      `insert into customers (id, business_id, name, phone, language, allow_credit_sales) values (99711, ${shop}, 'عميلُ الآجل', '91114444', 'ar', true)`]
    const on = `insert into settings (business_id, key, value) values (${shop}, '${KEY}', '2026-12-01T00:00:00+04:00')`, vat = `update settings set value = '1' where business_id = ${shop} and key = 'vat_enabled'`
    // ‎totals‎ يُسأل ثمّ يُؤكَّد: ردّان لكلّ بيعة
    const sell = (items, body = {}) => { const b = { items, payment_method: 'نقدي', ...body }; return [post('/pos/checkout', { expected_total: 0, ...b }), (r) => post('/pos/checkout', { ...b, expected_total: r.at(-1).json?.totals?.total ?? 0 })] }
    const numbers = (r) => r.map((x) => x.json?.invoice).filter(Boolean), item = async (n, id) => (await q('select i.id from order_items i join orders o on o.id = i.order_id where o.number = $1 and o.business_id = $2 and i.product_id = $3 limit 1', [n, shop, id]))[0]?.id
    const down = (k, id, quantity) => async (r) => ({ method: 'PUT', from: '/pos/orders', path: `/pos/orders/${numbers(r)[k]}/items/${await item(numbers(r)[k], id)}`, body: { quantity, reason: 'أعاد العميل قطعة' } })
    const cancel = (k) => async (r) => ({ method: 'DELETE', path: `/admin/orders/${numbers(r)[k]}`, from: '/admin/orders', body: { reason: 'ألغاه العميل' } }), settle = (b = 97) => ({ path: `/admin/products/boutiques/${b}/settle`, from: `/admin/products/boutiques/${b}`, body: { period: '2026-12' } }), look = (b = 97) => ({ method: 'GET', path: `/admin/products/boutiques/${b}?period=2026-12`, xhr: true })
    const mix = [l(P.a), l(P.b), l(P.own)], month = [...sell(mix), ...sell([l(P.a, 3), l(P.b, 2), l(P.c, 3)]), ...sell([l(P.a), l(P.own, 2)], { customer_id: 99711, credit: true, paid_now: 1 }), ...sell([l(P.b), l(P.a)])]
    const add = (k, steps, before = [], x = {}) => { for (const [mode, sets] of [['on', [on]], ['off', []]]) out.push({ name: `policy/${shop}/${k}/${mode}`, as, steps: steps.flat(), before: [...base, ...sets, before].flat(), ...x }) }
    add('sale', [sell(mix)]); add('credit', [sell(mix, { customer_id: 99711, credit: true }), sell([l(P.a, 2)], { customer_id: 99711, credit: true, paid_now: 1.005 })]); add('settle', [month, look(), settle(), look(), settle(98), settle()])
    add('return-settle', [month, down(1, P.a, 1), down(1, P.b, 0), settle(), look()]); add('cancel-settle', [month, cancel(1), settle(), look()]); add('credit-cancel-settle', [month, cancel(2), down(1, P.a, 1), settle()]); add('settle-return', [month, settle(), down(1, P.a, 2), down(1, P.a, 1), down(3, P.b, 0), look()]); add('settle-cancel', [month, settle(), cancel(0), cancel(1), look()]); add('all', [month, down(1, P.a, 1), cancel(3), settle(), down(0, P.b, 0), cancel(1), sell(mix), settle(), look()])
    add('settle-vat', [month, down(1, P.a, 1), settle()], [vat]); add('settle-coupon', [sell([l(P.a, 3), l(P.b)], { coupon_code: 'POL' }), sell(mix, { coupon_code: 'POL' }), sell([l(P.a)]), sell([l(P.a)]), settle(), down(0, P.a, 1)], `insert into coupons (business_id, code, type, value, min_order, active) values (${shop}, 'POL', 'نسبة', 10, 0, true)`)
    // شُغّلت بعد نصف المبيعات، ثمّ أُطفئت قبل المردود: الورقةُ تحفظ قاعدتَها
    out.push({ name: `policy/${shop}/switched/mid`, as, steps: [...sell(mix), ...sell([l(P.a, 3), l(P.b, 2)]), { sql: on }, ...sell([l(P.a), l(P.b)]), settle(), { sql: `delete from settings where key = '${KEY}'` }, down(1, P.a, 2), down(1, P.b, 1), look()], before: base })
    out.push({ name: `policy/${shop}/killed/on`, as, steps: [...month, settle()], before: [...base, on, "insert into settings (business_id, key, value) values (null, 'accounting_policy_kill.boutique_line_rounding', '1')"] })
  }
  return out
}
