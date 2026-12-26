// C9 — حفظُ المتجر ونشرُه (admin_e: متجر Ribbon بمسودات · admin_b: متجرٌ بسيط بلا قالب)
const post = (path, body = {}, more = {}) => ({ method: 'POST', path, body, ...more })
export default (id) => {
  const out = [], add = (name, as, steps, more = {}) => out.push({ name: `store/${name}`, as, steps: [steps].flat(), ...more })
  const S = '/admin/marketing/store', save = (name, body, more = {}) => add(name, more.as ?? 'admin_e', post(S, body), more)
  const noDrafts = 'delete from store_sites where business_id = 5', J = JSON.stringify, week = (d) => Array.from({ length: 7 }, () => d)
  save('نصوصٌ في المسودة', { store_headline: ' عنوان ', store_about: 'نبذة', store_tagline_en: 'Tag', store_hero_title: 'بطل', store_picks_title: 'مختارات' })
  save('نصوصٌ بلا مسودات', { store_headline: ' عنوان ', store_about: 'نبذة', store_bank: 'بنك', store_show_prices: false }, { before: noDrafts })
  save('خليطٌ من المنشور والمسودة', { store_headline: 'ع', store_bank: 'بنك 2', store_pay_cod: false, store_hours: '٩-٥', store_max_days: '30' })
  save('بلا شيء', {}); save('بلا شيءٍ وبلا مسودات', {}, { before: noDrafts })
  save('متجرٌ بسيط ينشر', { site_slug: 'Shop B_2', store_on: true, store_theme: 'olive' }, { as: 'admin_b' })
  save('نشرٌ بلا عنوان', { store_on: true }, { as: 'admin_b' }); save('عنوانٌ محجوز', { site_slug: 'www' }, { as: 'admin_b' }); save('عنوانٌ لمتجرٍ آخر', { site_slug: 'taken-one' }, { as: 'admin_b', before: "update businesses set site_slug = 'taken-one' where id = 1" })
  save('عنوانٌ مثبَّتٌ لغيره', { site_slug: 'ribbon' }, { as: 'admin_b', before: "update businesses set site_slug = null where id = 5" }); save('العنوانُ يُمحى', { site_slug: null }); save('العنوانُ يُمحى ويُطفأ', { site_slug: '', store_on: false })
  save('إنستغرام رابطًا', { store_instagram: 'https://www.instagram.com/ribbon.om/?hl=ar' }); save('إنستغرام @', { store_instagram: '@Shop_1' }); save('إنستغرام فاسد', { store_instagram: 'اسم عربي' })
  save('لغير القالب مجموعات', { store_collections: '' }, { as: 'admin_b' }); save('لغير القالب مقاس', { store_catalog_fit: 'cover' }, { as: 'admin_b' }); save('لغير القالب اختيارات', { store_picks: '' }, { as: 'admin_b' }); save('لغيره وصل حديثًا', { store_new_arrivals_mode: 'auto' }, { as: 'admin_b' }); save('لغيره الرفّ', { store_shelf_order: '' }, { as: 'admin_b' }); save('لغيره الإضافات', { store_ribbon_upsells: '' }, { as: 'admin_b' })
  save('اختصاراتٌ لمتجرٍ بسيط', { store_shop_nav_categories: String(id.s_c0) }, { as: 'admin_b' })
  // الأجزاء
  const cols = [{ slug: 'new-one', title_ar: 'جديدة', products: [id.s_p0, id.s_p2] }]
  save('مجموعاتٌ وما يشير إليها', { store_collections: J(cols), store_custom_pages: J([{ slug: 'story', kind: 'mixed', title_ar: 'قصّتنا', blocks: [{ type: 'collection', slug: 'new-one' }, { type: 'button', label_ar: 'تسوّق', target: { type: 'page', value: 'story' } }] }]), store_menu: J([{ type: 'link', id: 'a', title_ar: 'رابط', target: { type: 'collection', value: 'new-one' } }]), store_visual_bar: J({ on: true, cards: [{ title_ar: 'ب', target: { type: 'page', value: 'story' } }] }), store_shop_row: 'col:new-one,all', store_footer: J({ columns: [{ key: 'shop', collections: ['new-one', 'gone'] }] }) })
  save('يشير إلى مجموعةٍ محفوظة', { store_menu: J([{ type: 'link', id: 'a', title_ar: 'رابط', target: { type: 'collection', value: 'roses' } }]) })
  save('يشير إلى مجموعةٍ أُزيلت معه', { store_collections: '', store_menu: J([{ type: 'link', id: 'a', title_ar: 'رابط', target: { type: 'collection', value: 'roses' } }]) })
  save('مجموعةٌ فاسدة', { store_collections: 'x' }); save('صورةٌ ليست للمتجر', { store_collections: J([{ slug: 'a', title_ar: 'ا', image: 'https://x.test/a.png' }]) })
  save('وصل حديثًا يدويّ', { store_new_arrivals_mode: 'manual', store_new_arrivals: `${id.s_p2},${id.s_p0}` }); save('وصل حديثًا يدويّ بلا أصناف', { store_new_arrivals_mode: 'manual' }); save('وصل حديثًا: صنفٌ مخفيّ', { store_new_arrivals: `${id.s_p5}` }); save('وصل حديثًا: طريقةٌ مجهولة', { store_new_arrivals_mode: 'x' }); save('وصل حديثًا: خمسة', { store_new_arrivals: '1,2,3,4,5' }); save('وصل حديثًا: فاسد', { store_new_arrivals: '1,x' })
  save('ترتيبُ الرفّ', { store_shelf_order: J({ all: [id.s_p2, id.s_p0], categories: { [id.s_c0]: [id.s_p1, id.s_p0, id.s_p2] } }) }); save('اختياراتٌ وإضافات', { store_picks: `${id.s_p0}`, store_ribbon_upsells: `${id.s_p3},${id.s_p4}` }); save('اختياراتٌ لصنفٍ موقوف', { store_picks: `${id.s_p6}` })
  save('مقاسات', { store_catalog_fit: 'contain', store_hero_image_fit: 'zoom' })
  // الطلبُ والتسليم
  save('جدولةٌ بلا فترات', { store_order_schedule_on: true }); save('جدولةٌ بفترة', { store_order_schedule_on: true, store_order_schedule: J({ week: week([{ from: '09:00', to: '21:00' }]) }) })
  save('رسالةُ إغلاقٍ ناقصة', { store_closed_message_on: true, store_closed_message: 'مغلق' }); save('رسالةُ إغلاقٍ بلا لغتين', { store_closed_message_on: true }); save('رسالةُ إغلاق', { store_closed_message_on: true, store_closed_message: 'نعود {next_open_date}\r\nأهلًا', store_closed_message_en: 'Back {next_open_time}' }); save('متغيّرٌ مجهول', { store_closed_message: '{when}' })
  save('شروطٌ محفوظة تُشترط', { store_terms_on: true }); save('شروطٌ تُمحى وهي مشترطة', { store_terms_on: true, store_terms: '' }); save('نسخةُ شروطٍ جديدة', { store_terms: 'نصٌّ جديد', store_terms_en: 'New' }); save('الشروطُ نفسُها لا نسخةَ لها', { store_terms: 'شروط المتجر\r\nسطرٌ ثانٍ' }); save('لغةٌ واحدة', { store_terms_en: 'Changed' })
  save('شروطٌ لمتجرٍ بلا نسخة', { store_terms_on: true }, { as: 'admin_b' }); save('شروطٌ فارغةٌ لمتجرٍ بلا نسخة', { store_terms: '', store_terms_en: ' ' }, { as: 'admin_b' })
  const slots = [{ from: '09:00', to: '12:00', id: 'slot1', ar: 'صباحًا' }]
  save('مواعيدُ التسليم', { store_delivery_schedule_on: true, store_delivery_schedule: J({ delivery: week(slots), lead: 60 }), store_delivery_unavailable: ' لا مواعيد\r\n' }); save('مواعيدُ بلا فترات', { store_delivery_schedule_on: true, store_delivery_schedule: J({ delivery: [] }) }); save('مواعيدُ للاستلام وحده', { store_delivery_schedule_on: true, store_fulfil: 'pickup', store_delivery_schedule: J({ delivery: [], pickup: week(slots) }) })
  save('مواعيدُ متداخلة', { store_delivery_schedule: J({ delivery: week([...slots, { from: '11:00', to: '13:00' }]) }) }, { before: "update users set locale = 'en' where email = 'admin_e@poc.test'" })
  save('الاستلامُ والتوصيل', { store_fulfil: ' delivery , x, pickup' }); save('بلا طريقة', { store_fulfil: 'x' }); save('توصيلٌ بلا عنوان', { store_fulfil: 'delivery', store_field_area: 'off', store_field_address: 'off' }); save('استلامٌ بلا عنوان', { store_fulfil: 'pickup', store_field_area: 'off', store_field_address: 'off' })
  save('كرتٌ بلا سعر', { store_gift_card: true }); save('كرتٌ بسعر', { store_gift_card: true, store_gift_card_price: '1.250' }); save('كرتٌ بصفر', { store_gift_card: true, store_gift_card_price: '0.0004' }); save('سعرُ الكرت يُمحى وهو مفعّل', { store_gift_card_price: '' }, { before: "insert into settings (business_id, key, value) values (5, 'store_gift_card', '1')" })
  save('فرعُ الموقع', { store_branch_id: id.s_b2, store_pickup_branch_choice: true }); save('فرعُ الجار', { store_branch_id: id.b1 })
  save('أخطاءٌ كثيرة', { store_headline: 'x'.repeat(81), store_delivery_fee: -1, store_hero_image: 'javascript:alert(1)', store_field_area: 'zzz', store_seo_title: 'x'.repeat(200) })
  // البحثُ والصلاحية
  save('البحثُ يُحفظ فورًا', { store_seo_title: 'عنوان البحث', store_seo_index: false }); save('البحثُ وبقايا المسودة', { store_seo_desc_en: 'd' }, { before: `update store_sites set draft = (draft::jsonb || '{"store_seo_title":"قديم"}')::json where business_id = 5` })
  save('موظّفٌ بلا ضبط: نصوص', { store_headline: 'x' }, { as: 'c9_web' }); save('موظّفٌ بلا ضبط: نشر', { store_on: true, site_slug: 'abc' }, { as: 'c9_web' }); save('موظّفٌ بلا ضبط: البحث', { store_seo_title: 'x' }, { as: 'c9_web' }); save('موظّفٌ بلا ضبط: القيمُ نفسُها', { store_on: false, store_seo_index: true, store_theme: 'rose', site_slug: null }, { as: 'c9_web' }); save('موظّفٌ بلا ضبط: الإيصال', { store_paid_receipt: true }, { as: 'c9_web' }); save('موظّفٌ بضبط', { store_paid_receipt: true, store_seo_title: 'x' }, { as: 'c9_ribbon' })
  save('بلا قسم', { store_headline: 'x' }, { as: 'cashier_a' })
  add('حفظان معًا', 'admin_e', { parallel: [post(S, { store_headline: 'أ' }), post(S, { store_headline: 'أ' })] }, { ignore: ['value'] })
  // النشر
  const P = '/admin/website/store'
  add('نشر', 'admin_e', [post(`${P}/publish`, { note: ' ملاحظة ' }), post(`${P}/publish`)]); add('نشرٌ بمراجعةٍ قديمة', 'admin_e', post(`${P}/publish`, { revision: 1 })); add('نشرٌ بالمراجعة', 'admin_e', post(`${P}/publish`, { revision: 2, note: 'ن'.repeat(300) }))
  add('تراجع', 'admin_e', [post(`${P}/discard`), post(`${P}/discard`)]); add('استرجاع', 'admin_e', post(`${P}/restore/${id.v1}`)); add('استرجاعُ نشرةٍ لغيره', 'admin_a', post(`${P}/restore/${id.v1}`)); add('نشرٌ لغير القالب', 'admin_b', [post(`${P}/publish`), post(`${P}/discard`)]); add('نشرٌ بلا مسودات', 'admin_e', post(`${P}/publish`), { before: noDrafts })
  add('نشرٌ بلا صلاحية', 'c9_web', post(`${P}/publish`)); add('نشران معًا', 'admin_e', { parallel: [post(`${P}/publish`), post(`${P}/publish`)] }, { lastSaid: [['الموقع محدّث', 'info'], ['نُشر متجرك — نشرة \\d+', 'success']] })
  return out
}
