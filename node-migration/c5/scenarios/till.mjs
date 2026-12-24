// C5 — صفحةُ الصندوق وكتالوجُه على الجهاز
const T1 = 'cashier_a@till1'
export default (id) => {
  const out = [], add = (name, as, steps, x = {}) => out.push({ name, as, steps: [steps].flat(), ...x })
  const open = (x = {}) => ({ method: 'GET', path: '/pos', ...x })
  const partial = (only) => open({ headers: { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Partial-Component': 'Pos/Index', 'X-Inertia-Partial-Data': only } })
  const off = "insert into settings (business_id, key, value, updated_at) values (null, 'pos_catalog_on_device', '0', '2026-12-01 10:00:00')"
  add('till/open', T1, [open(), open()]); add('till/owner', 'admin_a@till2', open()); add('till/edit', 'c5_fin@till1', open()); add('till/support', 'support:admin_a', open())
  add('till/partial', T1, [partial('stock'), partial('products,stock'), partial('coupons')]); add('till/switched-off', T1, [open(), partial('products')], { before: off })
  add('till/first-device', 'cashier_f', open()); add('till/first-taken', 'cashier_f', open(), { before: `insert into pos_devices (business_id, branch_id, name, token_hash, status) values (${id.shop_f}, ${id.b_f}, 'قائم', 'z', 'نشط')` })
  add('till/revive', 'c5_set@tilloff', open(), { before: 'update branches set deleted_at = now() where id = 2' }); add('till/two-branches', 'cashier_a', open()); add('till/plan', 'cashier_g', open())
  add('till/seen-now', T1, open(), { before: `update pos_devices set last_seen_at = now() at time zone 'Asia/Muscat'` })
  add('till/no-branches', 'cashier_f', open(), { before: `update branches set deleted_at = now() where business_id = ${id.shop_f}` })
  add('till/settings', T1, open(), { before: [`insert into settings (business_id, key, value) values (1, 'pay_cash', '0'), (1, 'pay_credit', '0'), (1, 'loyalty_enabled', '0'), (1, 'pos_addons_layout', 'section'), (1, 'custom_orders_enabled', '0'), (1, 'tax_mode', 'inclusive'), (1, 'currency', 'AED')`, `update settings set value = '0' where business_id = 1 and key = 'vat_enabled'`] })
  add('till/settings2', 'c5_fin@till1', open(), { before: [`insert into settings (business_id, key, value) values (1, 'pay_cash', '0'), (1, 'pay_card', '0'), (1, 'pay_transfer', '0'), (1, 'loyalty_redeem_mode', 'percent'), (1, 'loyalty_redeem_max_pct', ''), (1, 'loyalty_redeem_max_amount', '12.3456'), (1, 'customer_block_manager_override', '0'), (null, 'vat_rate', '7.5')`, `delete from settings where business_id = 1 and key in ('vat_rate', 'vat_enabled')`] })
  add('till/templates', T1, open(), { before: [
    `insert into custom_order_templates (id, business_id, name, name_en, modes, default_mode, base_label, active, sort_order) values (9001, 1, 'باقة عروس', 'Bridal', '["budget"]', null, 'أساس', true, 2), (9002, 1, 'أولى', null, '["value","budget"]', 'budget', null, true, 1), (9003, 1, 'موقوف', null, '["value"]', null, null, false, 0)`,
    `insert into custom_order_fields (id, template_id, label, label_en, type, required, active, sort_order) values (9101, 9001, 'اللون', 'Colour', 'select', true, true, 1), (9102, 9001, 'مخفيّ', null, 'text', false, false, 2)`,
    `insert into custom_order_field_options (field_id, label, label_en, active, sort_order) values (9101, 'أحمر', 'Red', true, 2), (9101, 'أبيض', null, true, 1), (9101, 'أسود', null, false, 0)`] })
  add('till/templates-gone', T1, open(), { before: `insert into custom_order_templates (business_id, name, modes, active) values (1, 'موقوف', '["value"]', false)` })
  add('till/seasons-hijri', T1, open(), { before: `update seasons set calendar = 'hijri', starts_at = (now() - interval '3 days')::date, ends_at = (now() + interval '3 days')::date where id = ${id.s_yearly}` })
  add('till/images', T1, [open({}), partial('products')], { before: [`update products set image = 'products/nofile.jpg' where id = ${id.p_rose}`, `update products set image = 'https://x.test/a.png' where id = ${id.p_disc}`, `update products set image = 'other/a.png' where id = ${id.p_ten}`] })
  // ── الكتالوج: أوّلُ مرّة، ثمّ «كما هو»، ثمّ ما تبدّل وحده
  const feed = (body, x) => ({ path: '/pos/catalog-feed', body, json: true, ...x }), S = '1:1:ar:1'
  const known = (r, i = 0) => ({ scope: S, t: r[i].json.t, b: r[i].json.b, ih: r[i].json.ih, oh: r[i].json.oh })
  const many = `insert into products (business_id, name, price, cost, quantity, active, created_at, updated_at) select 1, 'ص ' || g, g * 0.125, 0.1, g, true, '2026-12-01', '2026-12-01' from generate_series(1, 100) g`
  const old = ['products', 'product_variants', 'product_addons', 'categories', 'recipe_items'].map((t) => `update ${t} set updated_at = '2026-12-01 10:00:00' where business_id = 1`)
  add('catalog/full', T1, feed({ scope: S })); add('catalog/same', T1, [feed({ scope: S }), (r) => feed(known(r)), (r) => feed({ ...known(r), deep: true }), (r) => feed({ ...known(r), t: 'junk.x' })], { before: [many, ...old] })
  add('catalog/changed', T1, [feed({ scope: S }), { sql: `update products set price = 99.5, updated_at = '2026-12-02 10:00:00' where id = ${id.p_rose}` }, (r) => feed(known(r)), { sql: `update product_variants set name = 'أصغر', updated_at = '2026-12-02 11:00:00' where id = ${id.v_s}` }, (r) => feed(known(r)), { sql: `delete from products where name = 'ص 7'` }, (r) => feed({ ...known(r), deep: true })], { before: [many, ...old] })
  add('catalog/quantity-only', T1, [feed({ scope: S }), { sql: `update products set quantity = 1, updated_at = '2026-12-02 10:00:00' where id = ${id.p_rose}` }, (r) => feed(known(r))], { before: old })
  add('catalog/addon', T1, [feed({ scope: S }), { sql: `update addons set active = false where id = ${id.a_wrap}` }, (r) => feed(known(r))], { before: [many, ...old] })
  add('catalog/grew', T1, [feed({ scope: S }), { sql: many }, (r) => feed(known(r))]); add('catalog/hash-off', T1, [feed({ scope: S }), (r) => feed({ ...known(r), oh: r[0].json.oh.replace(/^.{16}/, '0'.repeat(16)) })], { before: [many, ...old] })
  for (const [k, v] of Object.entries({ b3: 3, b0: 0, btext: '1', big: 512 })) add(`catalog/bad-${k}`, T1, [feed({ scope: S }), (r) => feed({ ...known(r), b: v })])
  add('catalog/scope', T1, [feed({ scope: '2:1:ar:1' }), feed({}), feed({ scope: '1:1:en:1' })]); add('catalog/off', T1, feed({ scope: S }), { before: off }); add('catalog/novat', T1, feed({ scope: S }), { before: `update settings set value = '0' where business_id = 1 and key = 'vat_enabled'` })
  add('catalog/plan', 'cashier_h', feed({ scope: S })); add('catalog/legacy-addons', T1, feed({ scope: S }), { before: [`insert into product_addons (business_id, product_id, addon_id, sort_order) values (1, ${id.p_rose}, ${id.a_wrap}, 1)`, `update addons set scope = 'selected' where id = ${id.a_link}`, `update addons set product_id = ${id.p_disc} where id = ${id.a_vase}`] })
  return out
}
