// C5 — تفاصيلُ الطلب واستعادةُ المعلَّق
const T1 = 'cashier_a@till1', FIN = 'c5_fin@till1'
export default (id) => {
  const out = [], add = (name, as, steps, x = {}) => out.push({ name, as, steps: [steps].flat(), ...x })
  const see = (n, x) => ({ method: 'GET', path: `/pos/orders/${n}`, from: '/pos/orders', ...x }), rich = id.rich, one = 'C5-000001', upd = (set, n = rich) => `update orders set ${set} where business_id = 1 and number = '${n}'`
  const feature = 'update businesses set order_notes_and_edits_enabled = true where id = 1'
  for (const [who, as] of Object.entries({ cashier: T1, editor: FIN, owner: 'admin_a', sales: 'sales_a', b2: 'c5_b2@till2', other: 'cashier_b@tillb', support: 'support:admin_a', noplan: 'cashier_h' })) add(`order/${who}`, as, [see(rich), see(one)])
  add('order/nope', T1, [see('NOPE-1'), see('nope', { json: true })]); add('order/held', T1, see('HOLD-000001')); add('order/feature', FIN, [see(rich), see('HOLD-000001')], { before: feature }); add('order/feature-cashier', T1, see(rich), { before: feature })
  add('order/yesterday', FIN, see(rich), { before: [feature, upd("ordered_at = ordered_at - interval '1 day'")] }); add('order/undated', FIN, see(rich), { before: [feature, upd('ordered_at = null')] }); add('order/cancelled', FIN, see(rich), { before: [feature, upd("status = 'ملغي'")] })
  add('order/website', FIN, see(rich), { before: [feature, upd("channel = 'website', status = 'جديد', card_message = 'أهلًا\n\nاكتب «شكرًا»', is_gift = true, recipient_location_mode = 'contact_recipient', delivery_address = null, occasion_type = 'other', occasion_text = 'مفاجأة'")] })
  add('order/website-old', 'admin_a', see(rich), { before: [upd("channel = 'website', status = 'قيد التجهيز', recipient_location_mode = 'provided', is_gift = true, occasion_type = 'يوم المعلّم', confirmed_at = ordered_at, confirmed_by_name = 'هدى', confirmed_by = 1, attribution = 'unverified', card_file = 'x/y.pdf', card_file_name = 'y.pdf'")] })
  add('order/confirmed-anon', T1, see(rich), { before: upd("confirmed_at = ordered_at - interval '3 days', confirmed_by_name = ' ', attribution = 'unverified', occasion_type = null") })
  add('order/customer-gone', T1, see(rich), { before: `update customers set deleted_at = now() where id = ${id.cu_plain}` }); add('order/customer-blocked', T1, see(rich), { before: `update customers set alert_type = 'block', alert_reason = null where id = ${id.cu_plain}` })
  add('order/due', T1, see(rich), { before: upd('balance_due = 3.250') }); add('order/unpaid', T1, see(rich), { before: upd("payment_status = 'غير مدفوع'") })
  add('order/edits', T1, see(rich), { before: `insert into order_edits (business_id, order_id, kind, subject, qty_before, qty_after, order_total_before, order_total_after, reason, employee_name, created_at) select 1, id, 'line', 'وردة', 3, 2, 10, 7.5, 'سبب', null, '2026-12-20 10:11:12' from orders where number = '${rich}'` })
  add('order/terms', T1, see(rich), { before: [`insert into store_terms_versions (id, business_id, version, body_ar, body_en, hash_ar, hash_en) values (77, 1, 3, 'شروط', 'Terms', 'ha', 'he')`, upd("terms_version_id = 77, terms_lang = 'en', terms_hash = 'he', terms_accepted_at = '2026-12-20 10:11:12'")] })
  add('order/bundled', T1, see(rich), { before: `update order_items set addons_total = 5, total = 0 where addons_total > 0` }); add('order/included', T1, see(rich), { before: `update order_items set addons_total = 0` }); add('order/legacy-custom', T1, see(rich), { before: `update order_items set custom_details = '{"mode":"value","flower_value":7,"colors":[" أحمر ","","أبيض"],"packaging_label":"ذهبيّ","florist_notes":"  "}' where custom_details is not null` })
  add('order/boutique', T1, see(rich), { before: [`insert into boutiques (id, business_id, name, commission_rate) values (55, 1, 'بوتيك', 10)`, `update order_items set boutique_id = 55, boutique_name = 'بوتيك' where order_id = (select id from orders where number = '${rich}')`, `update products set boutique_id = 55 where id = ${id.p_vase}`] })
  add('order/english', 'c5_set@till1', see(rich)); add('order/gift-phone', 'manager_a@till1', see(rich), { before: upd('is_gift = true') })
  // ── استعادةُ المعلَّق
  const back = (n) => ({ method: 'GET', path: `/pos/orders/${n}/resume`, from: '/pos/orders' })
  for (const k of ['held', 'saved', 'heldcustom']) add(`resume/${k}`, FIN, [back(id[k]), { method: 'GET', path: '/pos' }, { method: 'GET', path: '/pos' }])
  add('resume/other-branch', FIN, back(id.held2)); add('resume/nope', FIN, back(999999)); add('resume/english', 'c5_set@till1', back(id.saved)); add('resume/other-shop', 'cashier_b@tillb', back(id.held))
  return out
}
