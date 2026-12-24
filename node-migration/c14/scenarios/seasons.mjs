// C14 — المواسم: إنشاءٌ وتعديلٌ وحذف، ودوراتٌ تُصحَّح، وأصنافٌ وتذكيرات
export const seasons = (id) => [
  `insert into seasons (id, business_id, name, name_en, starts_at, ends_at, repeats, calendar, created_at, updated_at) values
     (8001, 1, 'عيد الأم', 'Mother day', '2026-03-10', '2026-03-22', false, 'gregorian', '2026-02-03', '2026-02-03'),
     (8002, 1, 'رمضان', null, '2025-03-01', '2025-03-30', true, 'hijri', '2026-02-03', '2026-02-03'),
     (8003, 1, 'رأس السنة', 'New year', '2024-12-20', '2025-01-05', true, 'gregorian', '2026-02-03', '2026-02-03'),
     (8004, 1, 'اليوم الأخير من فبراير', '', '2024-02-29', '2024-02-29', true, 'gregorian', '2026-02-03', '2026-02-03'),
     (8005, 1, 'مطفأ', null, '2026-01-01', '2030-01-01', false, 'gregorian', '2026-02-03', '2026-02-03'),
     (8006, 2, 'موسم الجار', null, '2026-01-01', '2030-01-01', false, 'gregorian', '2026-02-03', '2026-02-03'),
     (8007, 1, 'قريب', null, current_date + 5, current_date + 9, false, 'gregorian', '2026-02-03', '2026-02-03'),
     (8008, 1, 'قائم', null, current_date - 5, current_date + 9, false, 'gregorian', '2026-02-03', '2026-02-03')`,
  `update seasons set active = false where id = 8005`,
  `update seasons set cycle_overrides = '{"2025":{"starts_at":"2025-12-15","ends_at":"2026-01-10"},"2023":{"starts_at":"2024-01-09","ends_at":"2023-12-01"}}' where id = 8003`,
  `insert into season_product (season_id, product_id, created_at, updated_at) select s, p, '2026-02-03', '2026-02-03' from unnest(array[8001, 8003, 8008]) s, unnest(array[${id.rose}, ${id.ribbon}, ${id.dead}]) p`,
  `insert into season_reminders (id, business_id, season_id, type, days_before, remind_at, message, active, acknowledged_for, created_at, updated_at) values
     (8101, 1, 8007, 'relative', 14, null, 'جهّز الورد', true, null, '2026-02-03', '2026-02-03'),
     (8102, 1, 8007, 'relative', 2, null, 'قبل يومين', true, null, '2026-02-03', '2026-02-03'),
     (8103, 1, 8007, 'fixed', null, date_trunc('day', now()) - interval '3 days', 'تاريخٌ مضى', true, current_date + 5, '2026-02-03', '2026-02-03'),
     (8104, 1, 8008, 'fixed', null, '2026-02-04 10:20:30', 'ثابت', true, null, '2026-02-03', '2026-02-03'),
     (8105, 1, 8008, 'relative', 30, null, 'مطفأ', false, null, '2026-02-03', '2026-02-03'),
     (8106, 1, 8003, 'relative', 60, null, 'سنويّ', true, '2024-12-20', '2026-02-03', '2026-02-03'),
     (8107, 1, 8002, 'relative', 365, null, 'هجريّ', true, null, '2026-02-03', '2026-02-03'),
     (8108, 1, 8005, 'relative', 1, null, 'موسمٌ مطفأ', true, null, '2026-02-03', '2026-02-03'),
     (8109, 1, 8001, 'fixed', null, null, 'بلا تاريخ', true, null, '2026-02-03', '2026-02-03')`,
]
/** مبيعاتٌ منسوبة: بلقطة كلفةٍ وبلا لقطة، وبإضافاتٍ، ومن قناتين، ومعلَّقٌ وملغى لا يُحسبان */
export const sales = (id) => [
  `insert into orders (id, business_id, number, total, subtotal, status, is_held, channel, ordered_at) values
     (8201, 1, 'S-1', 1, 1, 'مكتمل', false, 'pos', '2026-03-12 10:00:00'), (8202, 1, 'S-2', 1, 1, 'مكتمل', false, 'website', '2025-12-25 23:59:59'),
     (8203, 1, 'S-3', 1, 1, 'مكتمل', false, null, '2024-12-25 00:00:00'), (8204, 1, 'S-4', 1, 1, 'مكتمل', true, 'pos', '2026-03-12'),
     (8205, 1, 'S-5', 1, 1, 'ملغي', false, 'pos', '2026-03-12'), (8206, 1, 'S-6', 1, 1, 'مكتمل', false, 'pos', now())`,
  `insert into order_items (id, order_id, product_id, season_id, name, price, cost, quantity, total, addons_total) values
     (8301, 8201, ${id.rose}, 8001, 'وردة', 5, 2.1255, 3, 14.9995, 1.5), (8302, 8201, ${id.ribbon}, 8001, 'شريط', 1, 0, 7, 2.485, 0), (8303, 8202, ${id.rose}, 8003, 'وردة', 5, 0, 2, 10, 0.75),
     (8304, 8203, ${id.rose}, 8003, 'وردة قديمة', 5, 1, 1, 5, 0), (8305, 8204, ${id.rose}, 8001, 'وردة', 5, 1, 9, 99, 0), (8306, 8205, ${id.rose}, 8001, 'وردة', 5, 1, 9, 99, 0),
     (8307, 8206, ${id.rose}, null, 'وردة', 5, 1, 4, 20, 0), (8308, 8206, null, 8008, 'صنفٌ حرّ', 5, 0, 1, 4, 0), (8309, 8201, ${id.ribbon}, null, 'شريط', 1, 0, 2, 2, 0)`,
  `insert into order_item_addons (order_item_id, name, unit_price, cost, quantity, total) values (8301, 'بطاقة', 1, 0.333, 3, 3), (8303, 'بطاقة', 1, null, 2, 2), (8304, 'x', 1, 0.5, 1, 1)`,
]
export default function ({ id, add, post, put, patch, del, P, en, json }) {
  const S = `${P}/seasons`, before = seasons(id), at = (n) => `${S}/${n}`
  const run = (name, step, more = {}, as = 'admin_a') => add(`season/${name}`, as, step, { ...more, before: [...before, ...[more.before ?? []].flat()] })
  const base = (o = {}) => ({ name: 'موسم', starts_at: '2027-01-01', ends_at: '2027-01-10', ...o })
  run('إنشاء', post(S, base()))
  run('إنشاءٌ بكلّ الحقول', post(S, base({ name_en: 'S', active: false, show_in_pos: 0, show_on_website: 'false', repeats: true, calendar: 'hijri', starts_at: '1 March 2027', ends_at: '2027-03-05T10:00:00' })))
  run('إنشاءٌ بقيمٍ فارغة تردّه القاعدة', post(S, base({ active: '' })), { statusOnly: true })
  run('هجريٌّ بلا تكرار يبقى كما كُتب', post(S, base({ calendar: 'hijri' })))
  run('إنشاءٌ بخطأ', post(S, { starts_at: '2027-02-01', ends_at: '2027-01-01', calendar: 'x', repeats: 'x', name: 'x'.repeat(121) }))
  run('إنشاءٌ بخطأ بالإنجليزيّة', post(S, { starts_at: 'x' }, json), { before: en })
  run('بلا صلاحيّة', post(S, base()), {}, 'p_none')
  run('تعديل', put(at(8001), base({ active: true })))
  run('تعديل بلا تغيير', put(at(8001), { name: 'عيد الأم', name_en: 'Mother day', starts_at: '2026-03-10', ends_at: '2026-03-22' }))
  run('تعديل موسم الجار', put(at(8006), base()))
  run('حذف', del(at(8002)))
  run('حذفٌ وله مبيعات', del(at(8001)), { before: sales(id) })
  run('حذفٌ ومبيعُه ملغًى', del(at(8001)), { before: [...sales(id), 'delete from order_items where id in (8301, 8302)', en] })
  run('حذف موسم الجار', del(at(8006)))
  run('إضافة أصناف', post(`${at(8001)}/products`, { product_ids: [id.rose, String(id.bouquet), id.other, id.dead, id.service] }))
  run('إضافة ما فيه', post(`${at(8001)}/products`, { product_ids: [id.rose] }))
  run('إضافةٌ بخطأ', post(`${at(8001)}/products`, { product_ids: ['x'] }))
  run('إضافةٌ بلا أصناف', post(`${at(8001)}/products`, {}), { before: en })
  run('إزالة صنف', del(`${at(8001)}/products/${id.rose}`))
  run('إزالة غائب', del(`${at(8001)}/products/999`))
  run('تذكيرٌ نسبيّ', post(`${at(8001)}/reminders`, { type: 'relative', days_before: '7', remind_at: '2027-01-01', message: 'ر' }))
  run('تذكيرٌ بتاريخ', post(`${at(8001)}/reminders`, { type: 'fixed', days_before: 3, remind_at: '2027-01-01T09:30', message: 'ر' }))
  run('تذكيرٌ بلا أيّام', post(`${at(8001)}/reminders`, { type: 'relative', message: 'ر' }))
  run('تذكيرٌ بلا تاريخ', post(`${at(8001)}/reminders`, { type: 'fixed' }), { before: en })
  run('تذكيرٌ مجهول', post(`${at(8001)}/reminders`, { type: 'x', days_before: 366, message: 'x'.repeat(501) }))
  run('تذكيرٌ فوق الحدّ', post(`${at(8001)}/reminders`, { type: 'relative', days_before: 1, message: 'ر' }), { before: `insert into season_reminders (business_id, season_id, type, days_before, message) select 1, 8001, 'relative', 1, 'x' from generate_series(1, 19)` })
  run('إيقاف تذكير', patch(`${at(8007)}/reminders/8101`, { active: false }))
  run('نصُّ تذكير', patch(`${at(8007)}/reminders/8101`, { message: 'جديد' }))
  run('تذكيرٌ يتبدّل نوعُه', patch(`${at(8007)}/reminders/8103`, { type: 'relative', days_before: '' }))
  run('تذكيرٌ يصير بتاريخ', patch(`${at(8007)}/reminders/8101`, { type: 'fixed', remind_at: '2027-02-03 04:05' }))
  run('تعديلُ تذكيرٍ بلا شيء', patch(`${at(8007)}/reminders/8101`, {}))
  run('تعديلُ تذكيرٍ بخطأ', patch(`${at(8007)}/reminders/8101`, { message: null, active: 'x', type: 'y' }))
  run('تذكيرُ موسمٍ آخر', patch(`${at(8001)}/reminders/8101`, { active: false }))
  run('قراءة تذكير', post(`${at(8007)}/reminders/8101/read`))
  run('قراءة تذكيرٍ سنويّ', post(`${at(8003)}/reminders/8106/read`))
  run('حذف تذكير', del(`${at(8007)}/reminders/8101`))
  run('تصحيح دورة', put(`${at(8003)}/cycle`, { cycle: '2026', starts_at: '2026-12-18', ends_at: '2027-01-02' }))
  run('تصحيحٌ أوّل', put(`${at(8002)}/cycle`, { cycle: '1448', starts_at: '2027-02-08', ends_at: '10 March 2027' }))
  run('إعادة دورة', put(`${at(8003)}/cycle`, { cycle: '2025', reset: true }))
  run('إعادة آخر دورة', [put(`${at(8003)}/cycle`, { cycle: '2025', reset: 1 }), put(`${at(8003)}/cycle`, { cycle: 2023, reset: 1 }), put(`${at(8003)}/cycle`, { cycle: '2023', reset: 1 })], { before: en })
  run('دورةٌ لموسمٍ لا يتكرّر', put(`${at(8001)}/cycle`, { cycle: '2026', reset: true }))
  run('دورةٌ بخطأ', put(`${at(8003)}/cycle`, { starts_at: '2027-01-02', ends_at: '2027-01-01' }))
  run('دورةٌ بلا تاريخ', put(`${at(8003)}/cycle`, { cycle: '12345678901' }), { before: en })
}
