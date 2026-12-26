// C14 — المنتجُ نفسه: إنشاءٌ بتركيبه وقيده الافتتاحيّ، وتعديلٌ بتسوية كمّيّته، ونسخٌ، وإجراءٌ جماعيّ، ووضعُه في الموقع، وتعطيلٌ وحذف
export default function ({ id, add, post, put, patch, del, P, en, json }) {
  const at = (k) => `${P}/${id[k]}`
  const closed = `insert into settings (business_id, key, value) values (1, 'books_closed_through', '2030-01-01')`
  const vatClosed = `insert into settings (business_id, key, value) values (1, 'vat_filed_through', '2030-01-01')`
  const base = (o = {}) => ({ name: 'منتج جديد', price: '4.500', cost: '1.255', quantity: 7, ...o })

  // ── الإنشاء ──
  add('store/بقيدٍ افتتاحيّ', 'admin_a', post(P, base()))
  add('store/الاسم والسعر وحدهما', 'p_noadjust', post(P, { name: 'بسيط', price: 0 }))
  add('store/بكلّ الحقول', 'admin_a', post(P, base({ name_en: 'New', description: 'وصف\nسطر', description_en: 'd', description_pos_enabled: 1, description_web_enabled: '0', website_sold_out: true, category_id: id.c2, sku: 'MY-1', barcode: '٦٢٨١', alert_qty: 0, tax: 0, discount: '12.5', active: 'false', published: 'on', pos_enabled: 'no', tracks_stock: true })))
  add('store/غير مرتبطٍ بالمخزون', 'admin_a', post(P, base({ tracks_stock: false })))
  add('store/بلا تكلفة لا قيد', 'admin_a', post(P, base({ cost: null })))
  add('store/قيمٌ فارغة', 'admin_a', post(P, base({ quantity: '', alert_qty: '', tax: '', discount: '', sku: '', barcode: '', active: '', tracks_stock: '' })))
  add('store/في الفرع المختار', 'admin_a', post(P, base()), { session: { current_branch: id.b2 } })
  add('store/الفرع المختار ليس له', 'admin_a', post(P, base()), { session: { current_branch: 3 } })
  add('store/شجرةُ حساباتٍ ناقصة تُكمَل', 'admin_a', post(P, base()), { before: "delete from accounts where business_id = 1 and system_key = 'capital' and id not in (select account_id from journal_lines)" })
  add('store/بلا شجرة حسابات', 'admin_a', post(P, base()), { before: ['delete from journal_lines where account_id in (select id from accounts where business_id = 1)', 'update bank_accounts set account_id = null where business_id = 1', 'delete from accounts where business_id = 1 and parent_id is not null', 'delete from accounts where business_id = 1'] })
  add('store/بادئةُ الرمز من اسم المتجر', 'admin_b', post(P, base()), { before: ["update products set sku = 'رمز' where business_id = 2", "update businesses set name_en = 'Al Noor flowers of Muscat' where id = 2"] })
  add('store/بادئةُ الرمز من كلمةٍ واحدة', 'admin_b', post(P, base()), { before: ["update products set sku = null where business_id = 2", "update businesses set name_en = 'zahra' where id = 2"] })
  add('store/بلا بادئة', 'admin_b', post(P, base()), { before: ['update products set sku = null where business_id = 2', "update businesses set name_en = null, name = 'متجر' where id = 2"] })
  add('store/بادئةُ الأكثر', 'admin_b', post(P, base()), { before: ["update products set sku = 'ab-' || id where business_id = 2", "update products set sku = 'cd-1' where id = (select max(id) from products where business_id = 2)"] })
  add('store/رمزٌ وباركودٌ مكرّران', 'admin_a', post(P, base({ sku: 'C14-rose', barcode: 'C14B-rose' })))
  add('store/رمزُ المحذوف مباح', 'admin_a', post(P, base({ sku: 'C14-dead' })))
  add('store/كلّ خطأ', 'admin_a', post(P, { name: 'x'.repeat(256), price: -1, cost: -1, quantity: 1.5, alert_qty: -1, tax: 101, discount: -1, tracks_stock: 'x', category_id: id.cother, boutique_id: 999, description: 5, website_sold_out: 'x', image: 'x', images: 'x' }))
  add('store/كلّ خطأ بالإنجليزيّة', 'admin_a', post(P, { category_id: 'x', quantity: -1, tax: 'x', images: ['x'] }), { before: en })
  add('store/عميل JSON', 'admin_a', post(P, {}, json))
  add('store/فوق حدّ الباقة', 'admin_a', post(P, base()), { before: 'update plans set max_products = 5' })
  add('store/فوق حدّ الباقة بالإنجليزيّة', 'admin_a', post(P, base()), { before: ['update plans set max_products = 5', en] })
  add('store/دفاترُ مقفلة', 'admin_a', post(P, base()), { before: closed })
  add('store/إقرارُ ضريبةٍ مقدَّم', 'admin_a', post(P, base(), json), { before: [vatClosed, en] })
  add('store/بلا صلاحيّة القسم', 'p_none', post(P, base()))
  add('store/بوتيك', 'p_adjust', post(P, base({ boutique_id: id.bq1 })))
  add('store/بوتيك بلا صلاحيّته', 'p_noadjust', post(P, base({ boutique_id: id.bq1 })))
  add('store/بوتيك موقوف', 'admin_a', post(P, base({ boutique_id: id.bqoff })))
  // مسوّدةُ التركيب
  const draft = (o) => base({ composition: { variants: [], recipe: [], addon_ids: [], new_addons: [], ...o } })
  add('draft/كاملة', 'admin_a', post(P, draft({
    variants: [{ name: 'صغير', name_en: '', sku: '', price: 1 }, { name: 'كبير جدًّا', name_en: 'XL', sku: 'S-2', price: '2.5' }],
    recipe: [{ component_product_id: id.ribbon, quantity: '1.5', wastage_percent: '', variant_index: null }, { component_product_id: id.ribbon, quantity: 1, variant_index: 1 }, { component_product_id: String(id.ribbon), quantity: '0.25' }, { component_product_id: id.bouquet, quantity: 1 }, { component_product_id: id.rose, quantity: 1, variant_index: 9 }],
    addon_ids: [id.asel, String(id.aall)],
    new_addons: [{ name: 'جديدة', price: '1.5', private: false, inventory_product_id: id.ribbon, inventory_quantity: 2 }, { name: 'بطاقة', price: 9, private: 0 }, { name: 'ثالثة', name_en: ' Third ', price: 0, private: false }],
  })))
  add('draft/فارغة', 'admin_a', post(P, base({ composition: null })))
  add('draft/بلا مفتاح الرمز', 'admin_a', post(P, draft({ variants: [{ name: 'صغير', price: 1 }] })), { statusOnly: true })
  add('draft/إضافةٌ خاصّة', 'admin_a', post(P, draft({ new_addons: [{ name: 'خاصّة', price: 1, private: true }] })))
  add('draft/إضافةٌ لم تُذكر خصوصيّتها', 'admin_a', post(P, draft({ variants: [{ name: 'م', sku: null, price: 1 }], new_addons: [{ name: 'خاصّة', price: 1 }] })))
  add('draft/كلّ خطأ', 'admin_a', post(P, draft({ variants: [{ price: 'x' }], recipe: [{ component_product_id: id.other, quantity: 0, wastage_percent: 101, variant_index: -1 }, {}], addon_ids: [id.aown], new_addons: [{ inventory_product_id: id.piece, inventory_quantity: 0, price: 'x' }] })))
  add('draft/كلّ خطأ بالإنجليزيّة', 'admin_a', post(P, draft({ variants: [{}], recipe: [{ quantity: 'x' }], new_addons: [{ private: 'x' }] }), json), { before: en })

  // ── التعديل ──
  const same = (o = {}) => ({ name: 'وردة حمراء', name_en: 'Red rose', price: '5', cost: '2.125', quantity: 12, tax: 5, discount: 10, alert_qty: 10, category_id: id.c1, sku: 'C14-rose', barcode: 'C14B-rose', description: 'وصف', ...o })
  add('update/بلا تغيير', 'p_noadjust', put(at('rose'), same()))
  add('update/حقولٌ لا كمّيّة', 'p_noadjust', put(at('rose'), same({ name: 'وردة', name_en: null, price: '6.1255', active: false, published: 'false', pos_enabled: 0, description_pos_enabled: true, description_web_enabled: false, tax: '', website_sold_out: true })))
  add('update/زيادة', 'admin_a', put(at('rose'), same({ quantity: 15 })))
  add('update/نقص', 'p_adjust', put(at('rose'), same({ quantity: 8, cost: '3.3335' })))
  add('update/نقصٌ من الفرع الثاني', 'admin_a', put(at('rose'), same({ quantity: 10 })), { session: { current_branch: id.b2 } })
  add('update/فوق رصيد الفرع', 'admin_a', put(at('rose'), same({ quantity: 1 })))
  add('update/فوق رصيد الفرع بالإنجليزيّة', 'admin_a', put(at('rose'), same({ quantity: 1 })), { before: en })
  add('update/بلا صلاحيّة التسوية', 'p_noadjust', put(at('rose'), same({ quantity: 13 })))
  add('update/صنفٌ لم يُوزَّع', 'admin_a', put(at('loose'), { name: 'صنف', price: 5, cost: 2.125, quantity: 11 }))
  add('update/صنفٌ لم يُوزَّع في فرعٍ آخر', 'admin_a', put(at('loose'), { name: 'صنف', price: 5, quantity: 11 }), { session: { current_branch: id.b2 } })
  add('update/بلا كمّيّةٍ تصير صفرًا', 'admin_a', put(at('loose'), { name: 'صنف', price: 5 }))
  add('update/فكّ الارتباط بالمخزون', 'admin_a', put(at('rose'), same({ tracks_stock: false, quantity: 99 })))
  add('update/ربط الخدمة بالمخزون', 'admin_a', put(at('service'), { name: 'خدمة', price: 5, tracks_stock: true, quantity: 5, cost: 1 }))
  add('update/خدمةٌ تبقى كمّيّتها', 'admin_a', put(at('service'), { name: 'خدمة', price: 5, quantity: 50 }))
  add('update/رمزُ غيره', 'admin_a', put(at('rose'), same({ sku: 'C14-ribbon' })))
  add('update/كلّ خطأ', 'admin_a', put(at('rose'), { price: '', quantity: 'x', category_id: id.cother }), { before: en })
  add('update/صنف الجار', 'admin_a', put(at('other'), same()))
  add('update/صنفٌ محذوف', 'admin_a', put(at('dead'), same()))
  add('update/دفاترُ مقفلة', 'admin_a', put(at('rose'), same({ quantity: 13 })), { before: closed })
  add('update/بيعٌ سبق التعديل', 'admin_a', [patch(`${at('rose')}/quick`, { quantity: 10 }), put(at('rose'), same({ quantity: 12 }))])
  const piece = (o) => ({ name: 'قطعة بوتيك', price: '9.999', quantity: 6, boutique_id: id.bq1, ...o })
  add('update/فقدُ قطعةٍ على المتجر', 'admin_a', put(at('piece'), piece({ quantity: 4, cost: 5 })))
  add('update/زيادةُ قطعة بوتيك', 'admin_a', put(at('piece'), piece({ quantity: 8, cost: 5 })))
  add('update/فقدُ قطعةٍ ليس على المتجر', 'admin_a', put(at('piece2'), piece({ boutique_id: id.bq2, quantity: 4 })))
  add('update/فكّ البوتيك بلا صلاحيّة', 'p_noadjust', put(at('piece'), piece({ boutique_id: null })))
  add('update/نقلٌ إلى بوتيكٍ آخر', 'p_adjust', put(at('piece'), piece({ boutique_id: id.bq2 })))
  add('update/إلى بوتيكٍ موقوف', 'admin_a', put(at('piece'), piece({ boutique_id: id.bqoff })), { before: en })
  add('update/بوتيكُه الموقوف يبقى', 'admin_a', put(at('piece'), piece()), { before: `update boutiques set active = false where id = ${id.bq1}` })
  add('update/لا يذكر البوتيك', 'p_noadjust', put(at('piece'), { name: 'قطعة', price: 1, quantity: 6 }))

  // ── السريع ──
  const Q = `${at('rose')}/quick`
  add('quick/السعر', 'p_noadjust', patch(Q, { price: '7.7775' }))
  add('quick/الكمّيّة', 'admin_a', patch(Q, { quantity: 9 }))
  add('quick/معًا', 'admin_a', patch(Q, { price: 1, quantity: '14' }))
  add('quick/بلا تغيير', 'p_noadjust', patch(Q, { price: 5, quantity: 12 }))
  add('quick/فارغ', 'admin_a', patch(Q, { price: '', quantity: null }))
  add('quick/بلا صلاحيّة التسوية', 'p_noadjust', patch(Q, { price: 9, quantity: 1 }))
  add('quick/فوق رصيد الفرع', 'admin_a', patch(Q, { quantity: 0 }))
  add('quick/خدمة', 'admin_a', patch(`${at('service')}/quick`, { price: 2, quantity: 9 }))
  add('quick/قطعة بوتيك بسعرها الجديد', 'admin_a', patch(`${at('piece')}/quick`, { price: 20, quantity: 5 }))
  add('quick/خطأ', 'admin_a', patch(Q, { price: -1, quantity: 'x' }))
  add('quick/صنف الجار', 'admin_a', patch(`${at('other')}/quick`, { price: 1 }))
  add('quick/دفاترُ مقفلة', 'admin_a', patch(Q, { quantity: 13 }), { before: closed })
  add('quick/متزامنان على صنفٍ واحد', 'admin_a', { parallel: [patch(Q, { quantity: 20 }), patch(Q, { price: 8 }), patch(Q, { price: 8 })] }, { anyOrder: true })
  // تعديلُ الصنف وبيعُه معًا: السعرُ لا يردّ كمّيّةً قرأها قبل البيع، والرفُّ والإجماليُّ والحركاتُ تتّفق أيًّا كان السابق
  const sale = (qty) => ({ method: 'POST', path: '/pos/checkout', body: { items: [{ id: id.rose, name: 'وردة حمراء', qty }], payment_method: 'نقدي', client_uuid: `c14-${qty}` } })
  const even = `select p.quantity = (select sum(quantity) from branch_stocks where product_id = p.id) as shelves, p.quantity - 12 = (select sum(quantity::int) from inventory_movements where product_id = p.id) as movements, (select count(*) from orders where client_uuid like 'c14-%') as sales, (select sum(debit) = sum(credit) from journal_lines) as balanced from products p where p.id = ${id.rose}`
  const bare = ['delete from product_addons', 'delete from addons', `delete from product_variants where product_id = ${id.rose}`]
  add('quick/تعديلُ السعر مع بيعين', 'admin_a', { parallel: [sale(2), patch(Q, { price: 8, name: 'وردة' }), sale(1), patch(Q, { cost: 2 })] }, { anyOrder: true, before: bare, probeOnly: true, probe: even })
  // كلُّ كمّيّةٍ هنا تكفي البيعين على رفّ الفرع أيًّا كان السابق؛ وإلّا رُفض البيعُ بحقّ متى سبقه التعديل
  add('quick/تعديلُ الكمّيّة مع بيعين', 'admin_a', [...[20, 15, 30].map((quantity) => ({ parallel: [patch(Q, { quantity }), patch(Q, { price: quantity })] })), { parallel: [sale(2), patch(Q, { quantity: 25 }), sale(3), patch(Q, { quantity: 19 })] }], { anyOrder: true, before: bare, probeOnly: true, probe: even })

  // ── النسخ ──
  add('duplicate/بتركيبه', 'admin_a', post(`${at('bouquet')}/duplicate`))
  add('duplicate/بالإنجليزيّة', 'admin_a', post(`${at('rose')}/duplicate`), { before: en })
  add('duplicate/بطاقة هدايا', 'admin_a', post(`${at('rose')}/duplicate`), { before: `update products set is_gift_card = true where id = ${id.rose}` })
  add('duplicate/قطعة بوتيك', 'admin_a', post(`${at('piecev')}/duplicate`))
  add('duplicate/وصفةُ مقاسٍ محذوف', 'admin_a', post(`${at('bouquet')}/duplicate`), { before: `update product_variants set deleted_at = now() where id = ${id.v1}` })
  add('duplicate/صورةٌ خارجيّة', 'admin_a', post(`${at('rose')}/duplicate`), { before: `update products set image = 'https://example.test/a.jpg' where id = ${id.rose}` })
  add('duplicate/صورةٌ لا ملفَّ لها', 'admin_a', post(`${at('rose')}/duplicate`), { before: `update products set image = 'products/none.webp' where id = ${id.rose}` })
  add('duplicate/فوق حدّ الباقة', 'admin_a', post(`${at('rose')}/duplicate`), { before: 'update plans set max_products = 5' })
  add('duplicate/صنف الجار', 'admin_a', post(`${at('other')}/duplicate`))

  // ── الجماعيّ ──
  const B = `${P}/bulk`, some = [id.rose, id.ribbon, id.other, id.dead]
  add('bulk/تفعيل', 'admin_a', post(B, { action: 'activate', ids: [id.empty, id.rose] }))
  add('bulk/تعطيل', 'admin_a', post(B, { action: 'deactivate', ids: some }))
  add('bulk/قسم', 'admin_a', post(B, { action: 'category', ids: some.map(String), category_id: id.c2 }))
  add('bulk/بلا قسم', 'admin_a', post(B, { action: 'category', ids: some }))
  add('bulk/سعر', 'admin_a', post(B, { action: 'price', ids: some, percent: '12.5' }))
  add('bulk/سعرٌ يهبط', 'admin_a', post(B, { action: 'price', ids: [id.bouquet, id.ribbon], percent: -33.33 }))
  add('bulk/سعرٌ بلا نسبة', 'admin_a', post(B, { action: 'price', ids: some }))
  add('bulk/حذفٌ وفيها بضاعة', 'admin_a', post(B, { action: 'delete', ids: [id.rose, id.empty, id.ribbon, id.bouquet, id.loose] }))
  add('bulk/حذفٌ وفيها بضاعة بالإنجليزيّة', 'admin_a', post(B, { action: 'delete', ids: [id.rose] }), { before: en })
  add('bulk/حذفٌ مؤكَّد', 'admin_a', post(B, { action: 'delete', ids: [id.rose, id.empty], ack_stock: 1 }))
  add('bulk/كلّ خطأ', 'admin_a', post(B, { action: 'x', ids: ['x', null], category_id: id.cother, boutique_id: id.bqoff, percent: 901 }))
  add('bulk/بلا أصناف', 'admin_a', post(B, { action: 'delete', ids: [] }), { before: en })
  add('bulk/بلا صلاحيّة', 'p_none', post(B, { action: 'delete', ids: [id.rose] }))

  // ── الموقع والحالة والحذف ──
  const W = `${at('five')}/website-status`
  for (const status of ['sold_out', 'hidden', 'available']) add(`website/${status}`, 'admin_e', patch(W, { status }))
  add('website/من نفد إلى متوفّر', 'admin_e', [patch(`${at('five2')}/website-status`, { status: 'hidden' }), patch(`${at('five2')}/website-status`, { status: 'available' })])
  add('website/قيمةٌ مجهولة', 'admin_e', patch(W, { status: 'x' }, json))
  add('website/متجرٌ لم يُفتح له', 'admin_a', patch(`${at('rose')}/website-status`, { status: 'hidden' }, json))
  add('website/صنف غيره', 'admin_e', patch(`${at('rose')}/website-status`, { status: 'hidden' }, json))
  add('website/نفد من نموذج المنتج', 'admin_e', [post(P, base({ website_sold_out: 1 })), put(at('five'), { name: 'الخامس', price: 1, quantity: 5, website_sold_out: true })])
  add('gift/كرتٌ جديد', 'admin_e', post(P, base({ name: 'كرت هدية', tracks_stock: true })))
  const card = `update products set is_gift_card = true, tracks_stock = false, quantity = 0, name = 'كرت هدية' where id = ${id.five}`
  add('gift/كرتٌ ثانٍ', 'admin_e', post(P, base({ name: 'كرت هدية' })), { before: card })
  add('gift/صنفٌ يصير كرتًا', 'admin_e', put(at('five2'), { name: 'كرت هدية', price: 1, tracks_stock: false }))
  add('gift/صنفٌ بمخزون لا يصير كرتًا', 'admin_e', put(at('five2'), { name: 'كرت هدية', price: 1 }))
  add('gift/الكرتُ لا يُربط بالمخزون', 'admin_e', put(at('five'), { name: 'كرت', price: 1, tracks_stock: true }), { before: [card, en] })
  add('gift/تعديل الكرت', 'admin_e', put(at('five'), { name: 'كرت', price: 2 }), { before: card })
  add('gift/الاسمُ في متجرٍ آخر لا يعني شيئًا', 'admin_a', post(P, base({ name: 'كرت هدية' })))
  add('toggle/تعطيلٌ ثمّ تفعيل', 'admin_a', [post(`${at('rose')}/toggle`), post(`${at('rose')}/toggle`)])
  add('toggle/بالإنجليزيّة', 'admin_a', post(`${at('empty')}/toggle`), { before: en })
  add('toggle/صنف الجار', 'admin_a', post(`${at('other')}/toggle`))
  add('destroy/فيه بضاعة', 'admin_a', del(at('rose')))
  add('destroy/فيه بضاعة ومؤكَّد', 'admin_a', del(at('rose'), { ack_stock: true }))
  add('destroy/بلا رصيد', 'admin_a', del(at('empty')), { before: en })
  add('destroy/رصيدٌ سالب', 'admin_a', del(at('empty')), { before: `update products set quantity = -2 where id = ${id.empty}` })
  add('destroy/صنف الجار', 'admin_a', del(at('other'), { ack_stock: 1 }))
  add('destroy/بلا صلاحيّة', 'p_none', del(at('empty')))
  // ── معرّفاتٌ على حدّ العدد وفوقه، وبأصفارٍ بادئة ──
  for (const [n, name] of [['9223372036854775807', 'أكبرُ عدد'], ['9223372036854775808', 'فوق أكبر عدد'], ['1000000000000000000', 'تسعَ عشرةَ خانة'], ['007', 'بأصفارٍ بادئة']]) {
    const open = n === '9223372036854775808' ? { statusOnly: true } : {}, on = { before: 'update businesses set boutiques_enabled = true', ...open }, no = (method, path) => ({ method, path: P + path, ...(method === 'GET' ? {} : { body: {} }), ...json })
    add(`id/المنتج ${name}`, 'admin_a', [no('GET', `/${n}`), no('GET', `/${n}/edit`), no('PATCH', `/${n}/quick`), no('POST', `/${n}/toggle`), no('DELETE', `/${n}`), no('POST', `/${n}/duplicate`), no('DELETE', `/${n}/image`), no('DELETE', `/${id.rose}/images/${n}`)], on)
    add(`id/ما حوله ${name}`, 'admin_a', [no('POST', `/${n}/restore`), no('DELETE', `/${n}/purge`), no('POST', `/${n}/variants`), no('PATCH', `/categories/${n}`), no('PUT', `/addons/${n}`), no('GET', `/seasons/${n}`), no('GET', `/boutiques/${n}`), no('PUT', `/boutiques/${n}`), no('GET', `/boutiques/sales/orders/${n}`), no('POST', `/boutiques/${id.bq1}/settlements/${n}/pay`)], on)
  }
}
