// C14 — مقاساتُ المنتج ووصفتُه وإضافاتُه وقطعُ البوتيك فيه
export default function ({ id, add, post, put, del, P, en, json }) {
  const at = (k) => `${P}/${id[k]}`, V = `${at('bouquet')}/variants`, R = `${at('bouquet')}/recipe`
  // ── المقاسات ──
  add('variant/إضافة', 'admin_a', post(V, { name: 'وسط', price: '7.5' }))
  add('variant/أوّلُ مقاس', 'admin_a', post(`${at('ribbon')}/variants`, { name: 'خاص', price: 0, name_en: 'Own', sku: 'V-1', barcode: '٩٩٨', active: false, sort_order: 7 }))
  add('variant/حالةٌ فارغة تُرفض من القاعدة', 'admin_a', post(V, { name: 'وسط', price: 1, active: null }), { statusOnly: true })
  add('variant/رمزٌ مكرّر', 'admin_a', post(V, { name: 'وسط', price: 1, sku: 'C14-V1', barcode: 'C14-VB1' }, json))
  add('variant/رمزُ مقاسٍ محذوف مباح', 'admin_a', post(V, { name: 'وسط', price: 1, sku: 'C14-VDEAD' }))
  add('variant/كلّ خطأ', 'admin_a', post(V, { name: 'x'.repeat(101), price: -1, active: 'x', sort_order: 'x', sku: 'x'.repeat(101) }), { before: en })
  add('variant/بلا سعر', 'admin_a', post(V, { name: 'وسط' }))
  add('variant/منتج الجار', 'admin_a', post(`${at('other')}/variants`, { name: 'x', price: 1 }))
  add('variant/منتج محذوف', 'admin_a', post(`${at('dead')}/variants`, { name: 'x', price: 1 }))
  add('variant/بلا صلاحيّة', 'p_none', post(V, { name: 'x', price: 1 }))
  add('variant/تعديل', 'admin_a', put(`${V}/${id.v1}`, { name: 'صغير جدًّا', price: '6.5', sku: 'C14-V1', active: 0, sort_order: 3 }))
  add('variant/صفرٌ على الموقوف لا يغيّر', 'admin_a', put(`${V}/${id.v2}`, { name: 'كبير', name_en: 'Large', price: 6.5, active: 0, sort_order: '2' }))
  add('variant/تعديل بلا تغيير', 'admin_a', put(`${V}/${id.v2}`, { name: 'كبير', name_en: 'Large', price: 6.5, active: false, sort_order: '2' }))
  add('variant/تعديل باسمٍ فارغ يُترجَم', 'admin_a', put(`${V}/${id.v2}`, { name: 'كبير', name_en: '', price: 6.5 }))
  add('variant/تعديلٌ برمز أخيه', 'admin_a', put(`${V}/${id.v2}`, { name: 'كبير', price: 6.5, sku: 'C14-V1' }))
  add('variant/مقاس منتجٍ آخر', 'admin_a', put(`${V}/${id.vother}`, { name: 'x', price: 1 }))
  add('variant/مقاسٌ محذوف', 'admin_a', put(`${V}/${id.vdead}`, { name: 'x', price: 1 }))
  add('variant/حذف', 'admin_a', del(`${V}/${id.v1}`))
  add('variant/حذف مقاس منتجٍ آخر', 'admin_a', del(`${V}/${id.vother}`))
  add('variant/معرّفٌ ليس رقمًا', 'admin_a', del(`${V}/abc`), { statusOnly: true })

  // ── الوصفة ──
  add('recipe/إضافة', 'admin_a', post(R, { component_product_id: id.empty, quantity: '1.25', wastage_percent: 10 }))
  add('recipe/إضافةٌ لمقاس', 'admin_a', post(R, { component_product_id: String(id.rose), quantity: 2, variant_id: id.v2 }))
  add('recipe/مكرّرٌ يُجمع', 'admin_a', post(R, { component_product_id: id.rose, quantity: '0.1' }))
  add('recipe/مكرّرٌ في مقاسه', 'admin_a', post(R, { component_product_id: id.ribbon, quantity: '0.005', variant_id: id.v1 }))
  add('recipe/أوّلُ مكوّن', 'admin_a', post(`${at('service')}/recipe`, { component_product_id: id.ribbon, quantity: 1 }))
  add('recipe/هالكٌ فارغ تردّه القاعدة', 'admin_a', post(R, { component_product_id: id.empty, quantity: 1, wastage_percent: '' }), { statusOnly: true })
  add('recipe/نفسُه', 'admin_a', post(R, { component_product_id: id.bouquet, quantity: 1 }))
  add('recipe/له وصفة', 'admin_a', post(`${at('rose')}/recipe`, { component_product_id: id.bouquet, quantity: 1 }), { before: en })
  add('recipe/صنف الجار', 'admin_a', post(R, { component_product_id: id.other, quantity: 1 }))
  add('recipe/صنفٌ محذوف ومقاس غيره', 'admin_a', post(R, { component_product_id: id.dead, quantity: 0, wastage_percent: 101, variant_id: id.vother }))
  add('recipe/بلا مكوّن', 'admin_a', post(R, { quantity: 1 }, json), { before: en })
  add('recipe/قطعة بوتيك', 'admin_a', post(R, { component_product_id: id.piece, quantity: 1 }))
  add('recipe/قطعة بوتيك مربوطةٌ من قبل', 'admin_a', post(R, { component_product_id: id.piece, quantity: 1 }), { before: `insert into recipe_items (business_id, product_id, component_product_id, quantity, wastage_percent, sort_order) values (1, ${id.bouquet}, ${id.piece}, 1, 0, 5)` })
  add('recipe/تعديل', 'admin_a', put(`${R}/${id.r1}`, { quantity: '4.0005', wastage_percent: 2.5 }))
  add('recipe/تعديلٌ يصفّر الهالك', 'admin_a', put(`${R}/${id.r1}`, { quantity: 3 }))
  add('recipe/تعديل بلا تغيير', 'admin_a', put(`${R}/${id.r1}`, { quantity: '3', wastage_percent: '5' }))
  add('recipe/تعديل بخطأ', 'admin_a', put(`${R}/${id.r1}`, { quantity: 0, wastage_percent: -1 }))
  add('recipe/سطرُ منتجٍ آخر', 'admin_a', put(`${at('rose')}/recipe/${id.r1}`, { quantity: 1 }))
  add('recipe/حذف', 'admin_a', del(`${R}/${id.r2}`))
  add('recipe/حذف سطر منتجٍ آخر', 'admin_a', del(`${at('rose')}/recipe/${id.r2}`))

  // ── إضافاتُ المنتج ──
  const S = `${at('bouquet')}/addons`
  add('sync/قائمة', 'admin_a', put(S, { addon_ids: [id.aown, String(id.asel), id.aown] }))
  add('sync/فارغة', 'admin_a', put(S, { addon_ids: [] }))
  add('sync/غائبة', 'admin_a', put(S, {}))
  add('sync/خاصّةُ غيره', 'admin_a', put(S, { addon_ids: [id.aall, id.arose, id.aother] }), { before: en })
  add('sync/منتج الجار', 'admin_a', put(`${at('other')}/addons`, { addon_ids: [] }))
  add('sync/حذف الخاصّة', 'admin_a', del(`${S}/${id.aown}`))
  add('sync/لا تُحذف العامّة', 'admin_a', del(`${S}/${id.aall}`))

  // ── قطعُ البوتيك ──
  const B = `${at('bouquet')}/boutique-parts`
  const open = ['update businesses set boutiques_enabled = true, boutique_components_enabled = true where id = 1', "delete from settings where business_id = 1 and key = 'vat_enabled'", "insert into settings (business_id, key, value) values (1, 'vat_enabled', '0')"]
  const taxed = [...open, "update settings set value = '1' where business_id = 1 and key = 'vat_enabled'"]
  const part = (o = {}) => ({ component_product_id: id.piece, mode: 'included', quantity: 2, ...o })
  add('part/لم يُفتح', 'admin_a', post(B, part(), json))
  add('part/في الوصفة', 'admin_a', [post(B, part()), post(B, part({ quantity: '3' }))], { before: open })
  add('part/اختياريّة', 'admin_a', post(B, part({ mode: 'optional' })), { before: open })
  add('part/اختياريّة بسعرها ومنفذيها', 'admin_a', post(B, part({ mode: 'optional', addon_price: '3.3335', pos_enabled: false, web_enabled: true, quantity: 3 })), { before: [...open, en] })
  add('part/اختياريّة بقيمٍ فارغة', 'admin_a', post(B, part({ mode: 'optional', addon_price: '', pos_enabled: null, web_enabled: '' })), { before: open })
  for (const [name, o, before] of [['بلا سعر', { component_product_id: id.piece2 }, open], ['لها مقاسات', { component_product_id: id.piecev }, [...open, en]], ['ليست لبوتيك', { component_product_id: id.rose }, open], ['متجرٌ بضريبة', {}, taxed], ['كلّ خطأ', { component_product_id: 'x', mode: 'x', quantity: 101, addon_price: -1, pos_enabled: 'x' }, open]]) add(`part/${name}`, 'admin_a', post(B, part(o), json), { before })
  add('part/في صنفِ بوتيك', 'admin_a', post(`${at('piece2')}/boutique-parts`, part(), json), { before: open })
  const rows = [...open, `insert into recipe_items (id, business_id, product_id, component_product_id, quantity, wastage_percent, sort_order) values (9001, 1, ${id.bouquet}, ${id.piece}, 1, 0, 5)`, `insert into addons (id, business_id, name, price, scope, inventory_product_id, inventory_quantity) values (9002, 1, 'قطعة', 2, 'selected', ${id.piece}, 1)`, `insert into product_addons (business_id, product_id, addon_id, sort_order) values (1, ${id.bouquet}, 9002, 0)`]
  add('part/حذف من الوصفة', 'admin_a', del(`${B}/included/9001`), { before: rows })
  add('part/حذف الاختياريّة', 'admin_a', del(`${B}/optional/9002`), { before: rows })
  add('part/لا يُحذف سطرٌ من مخزون المتجر', 'admin_a', del(`${B}/included/${id.r1}`, undefined, json), { before: rows })
  add('part/حذف الغائب', 'admin_a', del(`${B}/optional/999999`, undefined, json), { before: rows })
}
