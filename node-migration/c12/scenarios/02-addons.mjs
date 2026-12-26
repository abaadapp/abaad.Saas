// C12 — كتالوجُ الإضافات وطلباتُها واستحقاقاتُها والإطلاق
/** تاريخٌ بمنطقة التطبيق */
const DAY = (n) => new Date(Date.now() + 4 * 3600000 + n * 86400000).toISOString().slice(0, 10)
export default function (id) {
  const S = [], add = (name, steps, more = {}) => S.push({ name, as: 'super', steps: [steps].flat(), ...more })
  const post = (path, body = {}, more) => ({ path: '/super-admin' + path, body, from: '/super-admin/subscriptions/addons', ...more }), put = (path, body, more) => ({ method: 'PUT', path: '/super-admin' + path, body, from: '/super-admin/subscriptions/addons', ...more })
  const en = "update users set locale = 'en'", W = { writes: true }, SIGN = "insert into settings (business_id, key, value) values (null, 'signup_agreement_required', '1')", DRAFTS = "update platform_document_templates set service_code = null where service_code in ('whatsapp_api', 'instagram', 'whatsapp_business_app', 'api_integrations')"
  const SIGNUP_DOC = ["insert into signup_requests (id, ref) values (900, 'C12REF')", "insert into signup_request_documents (id, signup_request_id, number, snapshot, snapshot_hash, total, token_hash, token_enc, token_expires_at, issued_at) values (900, 900, 'QT-P-0900', '{}', 'x', 1, 'x', 'x', now(), now())", `update invoices set signup_document_id = 900 where id = ${id.inv_addon}`]
  const paid = { name: 'خدمة', pricing: 'paid', unit: 'store', monthly_price: 2.5, yearly_price: '25', for_new_merchants: true }

  // ── الكتالوج ──
  add('catalog/إضافة', post('/subscriptions/addons', { ...paid, name_en: ' X ', description: 'و', sort: '7', code: 'mine' }), W)
  add('catalog/إضافةٌ معروضةٌ مجّانيّةٌ تُسقط أسعارها', post('/subscriptions/addons', { ...paid, pricing: 'free', for_sale: true }), W)
  add('catalog/فروعٌ بغير وحدة الفرع', post('/subscriptions/addons', { ...paid, capability: 'branches' }), { before: "delete from subscription_addon_plans where subscription_addon_id in (select id from subscription_addons where capability = 'branches')" })
  add('catalog/فروعٌ بوحدة المتجر بالإنجليزيّة', put(`/subscriptions/addons/${id.addon_extra_branch}`, { ...paid, capability: 'branches', for_sale: 1 }), { before: en })
  add('catalog/حقولٌ مرفوضة', post('/subscriptions/addons', { pricing: 'paid', unit: 'x', capability: 'pos', monthly_price: 0 }))
  add('catalog/حقولٌ مرفوضة بالإنجليزيّة', post('/subscriptions/addons', { pricing: 'paid', capability: 'zzz' }), { before: en })
  add('catalog/تعديل', put(`/subscriptions/addons/${id.addon_off}`, { ...paid, for_sale: false, sort: null }), W)
  add('catalog/تعديلٌ بلا تغيير', put(`/subscriptions/addons/${id.addon_off}`, { name: 'موقوفة البيع', pricing: 'paid', unit: 'store', monthly_price: 3, yearly_price: 30, for_sale: false, for_new_merchants: true, sort: 92 }), W)
  add('catalog/تبديلُ ما تفتحه ولها استحقاق', put(`/subscriptions/addons/${id.addon_website}`, { ...paid, for_sale: true, capability: null }))
  add('catalog/تبديلُ ما تفتحه ولها طلبٌ مفتوح', put(`/subscriptions/addons/${id.addon_whatsapp}`, { ...paid, for_sale: true, capability: null }))
  add('catalog/تبديلُ ما تفتحه ولا أحدَ عليها', put(`/subscriptions/addons/${id.addon_loyalty}`, { ...paid, for_sale: true, capability: null }), W)
  add('catalog/تعديلُ غير موجودة', put('/subscriptions/addons/999999', { ...paid, for_sale: true }))

  // ── الباقات والإطلاق ──
  const plans = (a, map, more) => add(`plans/${a} ${JSON.stringify(map)}`, put(`/subscriptions/addons/${id['addon_' + a]}/plans`, { plans: map }), more)
  plans('website', { [id.plan_basic]: 'included', [id.plan_enterprise]: 'eligible', [id.plan_pro]: null }, W)
  plans('website', { [id.plan_basic]: 'eligible', [id.plan_pro]: 'eligible' }, W)
  plans('website', {}, W); plans('website', { 999999: 'eligible' }); plans('pos', { [id.plan_basic]: 'eligible' }); plans('website', { [id.plan_pro]: 'x' })
  add('plans/بلا حقل', put(`/subscriptions/addons/${id.addon_website}/plans`, {}))
  add('plans/قائمةٌ مرقّمة', put(`/subscriptions/addons/${id.addon_website}/plans`, { plans: ['eligible', 'included'] }))
  const price = (plan, monthly, yearly, more) => add(`price/${plan} ${monthly}/${yearly}`, put(`/plans/${id['plan_' + plan] ?? plan}/policy-price`, { monthly, yearly }), more)
  price('basic', '9.5', 95.0004, W); price('pro', 19.995, '199.900', W); price('pro', 20, 200, W); price('basic', 0, 1); price('basic', 0.0004, 1); price(999999, 1, 1)
  const READY = [`insert into plan_policy_prices (plan_id, policy, monthly_price, yearly_price) values (${id.plan_basic}, 'addons_v1', 7, 70)`], OPEN = [...READY, "insert into settings (business_id, key, value) values (null, 'new_merchant_addon_pricing_enabled', '1')"]
  const L = '/subscriptions/addons/launch'
  add('launch/ناقص', post(L, { enabled: true, acknowledged: true }))
  add('launch/ناقصٌ بالإنجليزيّة وبلا باقةٍ أساسيّة', post(L, { enabled: '1', acknowledged: '1' }), { before: [en, "update plans set code = null where code = 'basic'"] })
  add('launch/نقطةُ البيع مشمولة', post(L, { enabled: true, acknowledged: true }), { before: ["update subscription_addon_plans set mode = 'included'", 'update plans set capabilities = null', 'update subscription_addons set monthly_price = null where id = ' + id.addon_website] })
  add('launch/نقطةُ البيع لا تُباع', post(L, { enabled: true, acknowledged: true }), { before: [...READY, "update subscription_addons set for_new_merchants = false where capability = 'pos'"] })
  add('launch/نقطةُ البيع خارج الأساسيّة', post(L, { enabled: true, acknowledged: true }), { before: [...READY, `delete from subscription_addon_plans where plan_id = ${id.plan_basic}`] })
  add('launch/بلا إقرار', post(L, { enabled: 1 })); add('launch/بلا قيمة', post(L, {}))
  add('launch/يُفتح', post(L, { enabled: true, acknowledged: 'yes' }), { before: READY, ...W })
  add('launch/يُطفأ', post(L, { enabled: false }), { before: OPEN, ...W })
  add('launch/مفتوحٌ وتعديلٌ يُنقصه', put(`/subscriptions/addons/${id.addon_pos}`, { name: 'نقطة البيع', pricing: 'paid', unit: 'store', capability: 'pos', monthly_price: 9.9, yearly_price: 99, for_sale: false, for_new_merchants: true }), { before: OPEN })
  add('launch/مفتوحٌ وشمولٌ يُنقصه', put(`/subscriptions/addons/${id.addon_pos}/plans`, { plans: { [id.plan_basic]: 'included', [id.plan_pro]: 'included' } }), { before: OPEN })
  add('launch/مفتوحٌ وتعديلٌ سليم', put(`/subscriptions/addons/${id.addon_off}`, { ...paid, for_sale: true }), { before: OPEN, ...W })

  // ── الطلبات ──
  const order = (shop, addon, body = {}, more = {}) => add(`order/${shop} ${addon} ${JSON.stringify(body)}`, post(`/businesses/${id['shop_' + shop] ?? shop}/addon-orders`, { addon_id: id['addon_' + addon], cycle: 'monthly', ...body }), more)
  order('addons', 'gift_orders', { cycle: 'yearly' }, W); order('addons', 'extra_branch', { quantity: 3, cycle: 'semiannual' }, W); order('addons', 'usage', { quantity: '50' }, W); order('addons', 'free', {}, W)
  order('addons', 'gift_orders', { unit_price: 4 }); order('addons', 'gift_orders', { unit_price: 4.1235, note: 'خصمٌ متّفقٌ عليه' }, W); order('addons', 'gift_orders', { unit_price: 0, note: ' هديّةٌ للعميل ' }, W); order('addons', 'gift_orders', { unit_price: 4.9004 }, W); order('addons', 'free', { unit_price: 2, note: 'سببٌ وجيه' }, W)
  order('addons', 'pos'); order('addons', 'loyalty'); order('addons', 'off'); order('addons', 'instagram'); order('addons', 'whatsapp_own_number', {}); order('addons', 'whatsapp_own_number', { unit_price: 12 }, W); order('addons', 'api_integrations'); order('legacy', 'website'); order('strict', 'whatsapp_own_number'); order('strict', 'whatsapp_api'); order('strict', 'whatsapp_api', { unit_price: 15.5 }, W); order('strict', 'instagram', { unit_price: 3 })
  order('addons2', 'website'); order('addons2', 'whatsapp'); order('noplan', 'website'); order(999999, 'website'); order('addons', 'website', { cycle: 'x', quantity: 51, unit_price: -1 })
  add('order/ورقٌ إنجليزيّ', post(`/businesses/${id.shop_addons}/addon-orders`, { addon_id: id.addon_whatsapp, cycle: 'yearly' }), { before: ["insert into settings (business_id, key, value) values (null, 'signup_quote_language', 'en')", en], ...W })
  add('order/اتفاقيةٌ أصليّةٌ إنجليزيّة', post(`/businesses/${id.shop_addons}/addon-orders`, { addon_id: id.addon_gift_orders, cycle: 'yearly' }), { before: "update platform_documents set language = 'en' where kind = 'agreement'", ...W })
  add('order/شروطُ الخدمة غير معتمدة', post(`/businesses/${id.shop_addons}/addon-orders`, { addon_id: id.addon_gift_orders, cycle: 'yearly' }), { before: "update platform_document_templates set version = version + 1 where service_code = 'gift_orders'", ...W })
  add('order/التوقيعُ مطلوبٌ بلا اتفاقيةٍ أصليّة', post(`/businesses/${id.shop_addons2}/addon-orders`, { addon_id: id.addon_off, cycle: 'yearly' }), { before: [SIGN, 'update subscription_addons set for_sale = true'], ...W })
  add('order/خمسةٌ معًا', { parallel: Array.from({ length: 5 }, () => post(`/businesses/${id.shop_addons}/addon-orders`, { addon_id: id.addon_whatsapp, cycle: 'monthly' })) }, { anyOrder: true, ...W })
  const many = (name, items, more = {}) => add(`many/${name}`, post(`/businesses/${id.shop_addons}/addon-orders/many`, { items }), more)
  const it = (a, m = {}) => ({ addon_id: id['addon_' + a], cycle: 'monthly', ...m })
  many('ثلاثٌ بفاتورة', [it('gift_orders'), it('extra_branch', { quantity: 2, cycle: 'yearly' }), it('whatsapp')], W)
  many('دورةٌ واحدةٌ ومجّانيّةٌ معها', [it('free'), it('gift_orders'), it('usage', { quantity: 4, unit_price: 1, note: 'سعرٌ خاصّ' })], W)
  many('مجّانيّةٌ وحدها', [it('free')], W); many('واحدةٌ مرفوضةٌ تُسقط الكلّ', [it('gift_orders'), it('pos')]); many('سعرٌ بلا سبب', [it('gift_orders', { unit_price: 1 })]); many('حسب الطلب بلا سعر', [it('whatsapp_own_number')])
  many('مكرّرة', [it('free'), it('free')]); many('فارغة', []); many('طلبٌ قائم', [it('website')])
  add('many/بنودُ شروطٍ وملحق', post(`/businesses/${id.shop_addons}/addon-orders/many`, { items: [it('gift_orders'), it('extra_branch')] }), { before: DRAFTS, ...W })
  const approve = (o, body = {}, more = {}) => add(`approve/${o} ${JSON.stringify(body)}`, post(`/addon-orders/${id['order_' + o] ?? o}/approve`, body), more)
  approve('requested', {}, W); approve('requested', { unit_price: 17.4004 }, W); approve('requested', { unit_price: 10 }); approve('requested', { unit_price: '10.5', note: 'خصمٌ للعميل' }, W); approve('requested', { unit_price: 0, note: 'بلا مقابل' }, W)
  approve('free', {}, W); approve('free', { unit_price: 3, note: 'صارت مدفوعة' }, W); approve('quote', {}); approve('quote', { unit_price: 8.8 }, W); approve('invoiced'); approve('paid'); approve(999999); approve('requested', { unit_price: 'x' })
  add('approve/ثلاثةٌ معًا', { parallel: Array.from({ length: 3 }, () => post(`/addon-orders/${id.order_requested}/approve`)) }, { anyOrder: true, ...W })
  const cancel = (o, body = {}, more = {}) => add(`cancel/طلب ${o}`, post(`/addon-orders/${id['order_' + o] ?? o}/cancel`, body), more)
  cancel('requested', { note: ' لم يعد يريدها ' }, W); cancel('invoiced', {}, W); cancel('many', {}); cancel('paid', {}); cancel('consent', {}, W); cancel(999999)
  add('cancel/طلبٌ على فاتورة تسجيل', post(`/addon-orders/${id.order_invoiced}/cancel`), { before: SIGNUP_DOC })
  add('cancel/فاتورتُه سُدّدت', post(`/addon-orders/${id.order_invoiced}/cancel`), { before: `update invoices set status = 'مدفوعة' where id = ${id.inv_addon}` })

  // ── الاستحقاقات ──
  const ent = (verb, e, body, more = {}, method = 'POST') => add(`${verb}/${e} ${JSON.stringify(body)}`, { method, path: `/super-admin/business-addons/${id['ent_' + e] ?? e}/${verb}`, body, from: `/super-admin/businesses/${id.shop_addons2}` }, more)
  ent('renew', 'website', {}, W); ent('renew', 'grant', {}); ent('renew', 'cancelled', {}); ent('renew', 999999, {})
  add('renew/أوقف التاجر تجديدها', post(`/business-addons/${id.ent_website}/renew`), { before: 'update business_addons set renews = false' })
  add('renew/أُخذت مجّانًا', post(`/business-addons/${id.ent_website}/renew`), { before: 'update business_addons set cycle = null' })
  add('renew/صارت مشمولة', post(`/business-addons/${id.ent_website}/renew`), { before: `update subscription_addon_plans set mode = 'included' where subscription_addon_id = ${id.addon_website}` })
  add('renew/بلا ثمنٍ تُمدّ فورًا', post(`/business-addons/${id.ent_website}/renew`), { before: `update business_addons set unit_price = 0 where id = ${id.ent_website}`, ...W })
  add('renew/بلا ثمنٍ وقد انقضت', post(`/business-addons/${id.ent_website}/renew`), { before: `update business_addons set unit_price = 0, ends_at = '2026-01-31', starts_at = '2025-12-31' where id = ${id.ent_website}`, ...W })
  add('renew/ثمّ سدادٌ يمدّ من النهاية', [post(`/business-addons/${id.ent_website}/renew`), post(`/business-addons/${id.ent_website}/renew`)], W)
  add('renew/ثلاثةٌ معًا', { parallel: Array.from({ length: 3 }, () => post(`/business-addons/${id.ent_website}/renew`)) }, { anyOrder: true, ...W })
  ent('renews', 'website', { renews: false }, W, 'PUT'); ent('renews', 'website', { renews: true }, W, 'PUT'); ent('renews', 'cancelled', { renews: true }, {}, 'PUT'); ent('renews', 'website', {}, {}, 'PUT')
  ent('end', 'website', { reason: ' طلبُ العميل ' }, W); ent('end', 'cancelled', { reason: 'مرّةً أخرى' }); ent('end', 'grant', { reason: 'abc' }); ent('end', 999999, { reason: 'سببٌ كافٍ' })
  const grant = (shop, a, body, more = {}) => add(`grant/${shop} ${a} ${JSON.stringify(body)}`, post(`/businesses/${id['shop_' + shop] ?? shop}/addons`, { addon_id: id['addon_' + a], ends_at: '2027-06-30', reason: 'منحةُ تعويض', ...body }), more)
  grant('legacy', 'website', {}, W); grant('legacy', 'extra_branch', { quantity: 4, ends_at: '2027-02-28 13:00' }, W); grant('legacy', 'website', { quantity: 9 }, W); grant('addons2', 'website', {}); grant('addons2', 'usage', { quantity: 2 }, W); grant('legacy', 'website', { ends_at: '2026-01-01' }); grant('legacy', 'website', { ends_at: DAY(0) }, W); grant('legacy', 'website', { ends_at: 'today' }); grant('legacy', 'website', { reason: 'ab', ends_at: null }); grant(999999, 'website', {})
  add('addons/ضيفٌ وتاجر', [post(L, { enabled: false }), post(`/businesses/${id.shop_legacy}/addons`, {})], { as: 'admin_a' })
  add('addons/مبيعات', [post(L, { enabled: false }), post(`/addon-orders/${id.order_requested}/approve`, {}, { xhr: false })], { as: 'psales' })
  return S
}
