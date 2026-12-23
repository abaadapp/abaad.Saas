// C12 — اتفاقُ الشركة، وملفُّ الاشتراك وروابطُه، والملاحق، والمرفقات، وتصميمُ الورق
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')
export default function (id) {
  const S = [], add = (name, steps, more = {}) => S.push({ name, as: 'super', steps: [steps].flat(), ...more })
  const post = (path, body = {}, more) => ({ path: '/super-admin' + path, body, ...more }), get = (path, more) => ({ method: 'GET', path: '/super-admin' + path, ...more }), J = { headers: { Accept: 'application/json' } }
  const en = "update users set locale = 'en'", W = { writes: true }, SIGN = "insert into settings (business_id, key, value) values (null, 'signup_agreement_required', '1')"
  const B = (shop) => `/businesses/${id['shop_' + shop] ?? shop}`

  // ── محرّرُ الاتفاق ──
  const edit = (name, shop, body, more = {}) => {
    add(`agreement/معاينة ${name}`, post(`${B(shop)}/agreement/preview`, body, J), more)
    add(`agreement/حفظ ${name}`, { ...post(`${B(shop)}/agreement`, { reason: ' تعديلٌ تجريبيّ ', version: ['strict', 'agreed'].includes(shop) ? 1 : 0, ...body }, J), method: 'PUT' }, more)
  }
  edit('ميزاتٌ وحدود', 'legacy', { features: { website: 'on', loyalty: 'off', pos: 'plan' }, limits: { branches: { mode: 'custom', value: 4 }, employees: { mode: 'unlimited' }, products: { mode: 'plan' } }, renewal_price: '7.7777' })
  edit('مختومٌ يُخصَّص ثمّ يعود للباقة', 'strict', { features: { website: 'plan', reports_advanced: 'off', whatsapp: 'on' }, limits: { branches: { mode: 'custom', value: '0' }, products: { mode: 'custom', value: 9 } } })
  edit('مختومٌ وباقتُه تبدّلت', 'strict', { features: { enterprise_alerts: 'on' }, limits: { employees: { mode: 'plan' } } }, { before: `update businesses set plan_id = ${id.plan_enterprise} where id = ${id.shop_strict}` })
  edit('مختومٌ يعود إلى الباقة بعد تخصيص', 'strict', { features: { website: 'plan', loyalty: 'plan' }, limits: { branches: { mode: 'plan' }, employees: { mode: 'plan' }, products: { mode: 'plan' } } }, { before: `update subscription_agreements set features = '{"website":false,"loyalty":false}', limits = '{"branches":{"mode":"custom","value":1},"employees":{"mode":"unlimited"}}', terms = '{"frozen":true,"mode":"paid","quote":{"a":1}}' where business_id = ${id.shop_strict}` })
  edit('سعرُ تجديدٍ قائم يُمحى', 'agreed', { renewal_price: null }); edit('سعرُ تجديدٍ كما هو', 'agreed', { renewal_price: 111.111 }); edit('سعرٌ وفاتورةٌ معلّقة', 'legacy', { renewal_price: 5 })
  edit('يُعاد إلى الباقة', 'agreed', { features: { website: 'plan' }, limits: { branches: { mode: 'plan' } } })
  edit('مدفوعٌ لا يُسحب', 'addons2', { features: { website: 'off', instagram: 'on' }, limits: { branches: { mode: 'custom', value: 1 } } }); edit('مدفوعٌ لا يُسحب ٢', 'addons2', { features: { website: 'off', loyalty: 'off' } })
  edit('أنقصُ من المستعمَل', 'big', { limits: { branches: { mode: 'custom', value: 2 } } }); edit('مؤسّساتٌ وفرعٌ واحد', 'big', { limits: { branches: { mode: 'custom', value: 1 } }, features: { enterprise_transfers: 'on' } })
  edit('بلا تغيير', 'legacy', { features: { website: 'plan' }, limits: {} }); edit('ميزةٌ وحدٌّ مجهولان', 'legacy', { features: { nope: 'on', website: 'maybe' }, limits: { cars: { mode: 'plan' }, branches: { mode: 'custom' }, products: {} }, renewal_price: -1 })
  edit('مجهولان بقيمٍ سليمة', 'legacy', { features: { nope: 'on' }, limits: { cars: { mode: 'plan' }, branches: { mode: 'custom', value: null } } }); edit('بلا باقة', 'noplan', { features: { website: 'off' }, renewal_price: 3 }); edit('بلا سعرِ سياسة', 'unpriced', { renewal_price: 3 }); edit('شركةٌ غير موجودة', 999999, {})
  edit('بالإنجليزيّة', 'addons2', { features: { website: 'off' }, limits: { branches: { mode: 'custom', value: 0 } }, renewal_price: 1 }, { before: en })
  add('agreement/نسخةٌ قديمة', { ...post(`${B('strict')}/agreement`, { features: { website: 'off' }, reason: 'سببٌ كافٍ', version: 7 }, J), method: 'PUT' })
  add('agreement/بلا سبب', { ...post(`${B('strict')}/agreement`, { features: { website: 'off' } }, J), method: 'PUT' })
  add('agreement/تعديلان متتاليان', [{ ...post(`${B('legacy')}/agreement`, { features: { website: 'on' }, reason: 'الأوّل هنا', version: 0 }, J), method: 'PUT' }, { ...post(`${B('legacy')}/agreement`, { features: { website: 'off' }, reason: 'الثاني هنا', version: 1 }, J), method: 'PUT' }], W)
  add('agreement/ثلاثةٌ معًا', { parallel: Array.from({ length: 3 }, () => ({ ...post(`${B('strict')}/agreement`, { features: { website: 'off' }, reason: 'سببٌ كافٍ', version: 1 }, J), method: 'PUT' })) }, { anyOrder: true, ...W })

  // ── ملفُّ الاشتراك وروابطُه ──
  for (const s of ['legacy', 'expired', 'addons', 'addons2', 'noplan', 'big', 'agreed']) add(`file/حال ${s}`, get(`${B(s)}/send-documents`, J))
  add('file/فاتورةٌ بعينها', [get(`${B('addons')}/send-documents?invoice=${id.inv_consent}`, J), get(`${B('addons2')}/send-documents?invoice=${id.inv_many}`, J), get(`${B('addons2')}/send-documents?invoice=${id.inv_paid}`, J), get(`${B('self')}/send-documents?invoice=abc`, J)])
  add('file/بالإنجليزيّة', [get(`${B('expired')}/send-documents`, J), get(`${B('addons')}/send-documents?invoice=${id.inv_upgrade_agreed}`, J)], { before: en })
  add('file/رقمٌ غير صالح', get(`${B('expired')}/send-documents`, J), { before: 'update businesses set phone = null' })
  add('file/رابطٌ انتهى', get(`${B('expired')}/send-documents`, J), { before: `update invoices set share_token_hash = 'x', share_token_enc = 'y', share_expires_at = '2026-12-20 23:59:59' where id = ${id.inv_paid}` })
  add('file/ملحقٌ قديمٌ يُلغى عند القراءة', get(`${B('addons')}/send-documents?invoice=${id.inv_consent}`, J), { before: `update addon_orders set amount = 1 where id = ${id.order_consent}`, ...W })
  add('file/التوقيعُ مطلوبٌ وقوالبُ ناقصة', get(`${B('addons')}/send-documents?invoice=${id.inv_upgrade_agreed}`, J), { before: [SIGN, `update platform_documents set status = 'cancelled' where kind = 'addendum'`] })
  const sends = (name, shop, body, more = {}) => add(`send/${name}`, post(`${B(shop)}/send-documents`, body, J), more)
  sends('كلُّ الأنواع', 'expired', { kinds: ['invoice', 'contract', 'file', 'link', 'invoice'] }); sends('أربعةٌ بإنجليزيّة', 'expired', { kinds: ['invoice', 'link', 'contract'], language: 'en' }, W); sends('غيرُ مدفوعة', 'legacy', { kinds: ['invoice', 'file'] }, W)
  sends('قبل لحظات', 'expired', { kinds: ['invoice'] }, { ago: 25, before: `insert into platform_invoice_sends (business_id, invoice_id, kind, language, phone, status, created_at, updated_at) values (${id.shop_expired}, ${id.inv_paid}, 'invoice', 'ar', '96890000000', 'sent', (now() at time zone 'Asia/Muscat') - interval '20 seconds', '2026-12-01')` })
  sends('بلا فاتورة', 'noplan', { kinds: ['invoice'] }); sends('نوعٌ مجهول', 'expired', { kinds: ['x'], language: 'fr' }); sends('فاتورةُ غيره', 'expired', { kinds: ['invoice'], invoice: id.inv_many })
  const link = (verb, shop, inv, body = {}, more = {}) => add(`link/${verb} ${inv} ${JSON.stringify(body)}`, post(`${B(shop)}/invoices/${id[inv] ?? inv}/link/${verb}`, body, J), more)
  link('revoke', 'expired', 'inv_paid', {}, W); link('revoke', 'legacy', 'inv_renewal', {}, W); link('reissue', 'expired', 'inv_paid', { days: 5 }, W); link('reissue', 'expired', 'inv_paid', {}, W); link('reissue', 'legacy', 'inv_renewal'); link('reissue', 'agreed', 'inv_cancelled'); link('reissue', 'expired', 'inv_paid', { days: 366 }); link('reissue', 'expired', 'inv_many'); link('revoke', 'expired', 999999)
  add('link/إلغاءٌ ثمّ إصدار', [post(`${B('expired')}/invoices/${id.inv_paid}/link/reissue`, {}, J), post(`${B('expired')}/invoices/${id.inv_paid}/link/revoke`, {}, J), get(`${B('expired')}/send-documents`, J), post(`${B('expired')}/invoices/${id.inv_paid}/link/reissue`, { days: 1 }, J)], W)
  add('link/أيّامُ الإعداد', post(`${B('expired')}/invoices/${id.inv_paid}/link/reissue`, {}, J), { before: "insert into settings (business_id, key, value) values (null, 'platform_invoice_link_days', '900')", ...W })

  // ── الملاحق ──
  const adden = (shop, inv, more = {}) => add(`addendum/فاتورة ${inv}`, post(`${B(shop)}/invoices/${id[inv]}/addendum`, {}, J), more)
  adden('addons', 'inv_consent', W); adden('self', 'inv_upgrade'); adden('expired', 'inv_paid'); adden('addons2', 'inv_addon', W); adden('addons2', 'inv_many', W); adden('agreed', 'inv_cancelled'); adden('addons', 'inv_upgrade_agreed')
  add('addendum/ترقيةٌ اعتُمدت شروطُها', post(`${B('self')}/invoices/${id.inv_upgrade}/addendum`, {}, J), { before: "delete from platform_document_templates where service_code is not null and service_code not in ('general', 'website', 'pos', 'gift_orders')", ...W })
  add('addendum/ثانيةٌ تعيد الأولى برابطٍ جديد', [post(`${B('addons2')}/invoices/${id.inv_addon}/addendum`, {}, J), post(`${B('addons2')}/invoices/${id.inv_addon}/addendum`, {}, J)], W)
  add('addendum/سعرٌ تغيّر عن الدورة السابقة', post(`${B('expired')}/invoices/${id.inv_second}/addendum`, {}, J), { before: `update subscriptions set cycle = 'semiannual' where id = ${id.sub_paid}`, ...W })
  const byOrders = (name, shop, ids, more = {}, step = J) => add(`addendum/${name}`, post(`${B(shop)}/addendum`, ids === null ? {} : { order_ids: ids }, step), more)
  byOrders('كلُّ طلبات الشركة', 'addons2', null); byOrders('طلبان', 'addons2', [id.order_invoiced, id.order_requested], W, {}); byOrders('طلبٌ بلا شروطٍ معتمدة', 'strict', [id.order_quote]); byOrders('طلبٌ في ملحقٍ قائم', 'addons', [id.order_consent]); byOrders('لا طلبات', 'legacy', null, {}, {}); byOrders('طلبُ غيره', 'legacy', [id.order_quote]); byOrders('حقلٌ مرفوض', 'legacy', ['x'])
  add('addendum/بعضُها في ملحقٍ قائم', [post(`${B('addons2')}/addendum`, { order_ids: [id.order_invoiced] }, J), post(`${B('addons2')}/addendum`, { order_ids: [id.order_invoiced, id.order_requested] }, J)], W)
  add('addendum/ثلاثةٌ معًا', { parallel: Array.from({ length: 3 }, () => post(`${B('addons2')}/addendum`, { order_ids: [id.order_invoiced] }, J)) }, { anyOrder: true, ...W })
  const relink = (doc, more = {}) => add(`relink/${doc}`, post(`/agreements/${id[doc] ?? doc}/link`, {}, { from: '/super-admin/documents' }), more)
  relink('doc_addendum', W); relink('doc_parent'); relink(999999)
  add('relink/ملحقٌ أُلغيت فاتورتُه', post(`/agreements/${id.doc_addendum}/link`), { before: `update invoices set status = 'ملغاة' where id = ${id.inv_consent}`, ...W })
  add('relink/مستندٌ بلا نوع', post(`/agreements/${id.doc_parent}/link`), { before: 'update platform_documents set kind = null' })

  // ── المرفقات ──
  const up = (name, multipart, more = {}, step = {}) => add(`attach/${name}`, { path: '/super-admin' + B('legacy') + '/attachments', multipart, ...step }, { files: true, ...more })
  up('صورة', { file: { bytes: PNG, name: 'صورة العقد.PNG', type: 'image/png' }, note: ' ملاحظة ' }, W); up('ملفُّ PDF', { file: { bytes: PDF, name: 'a/b\\c.pdf', type: 'application/pdf' } }, W)
  up('امتدادٌ كاذب', { file: { bytes: PNG, name: 'x.pdf', type: 'application/pdf' } }, W); up('نصّ', { file: { bytes: Buffer.from('hello'), name: 'x.txt', type: 'text/plain' } }); up('بلا ملفّ', { note: 'x' }); up('ملفٌّ نصٌّ لا رفع', { file: 'x' }); up('ملاحظةٌ طويلة', { file: { bytes: PNG, name: 'x.png', type: 'image/png' }, note: 'x'.repeat(256) })
  const ATT = (kind) => `insert into platform_attachments (id, business_id, name, path, size, kind, created_at, updated_at) values (900, ${id.shop_legacy}, 'ملفّ "مهمّ".pdf', 'c12/none.pdf', 3, ${kind}, '2026-12-01 10:00', '2026-12-01 10:00')`
  add('attach/تنزيلٌ وملفُّه غائب', [get('/platform-attachments/900', { xhr: false }), get('/platform-attachments/901', { xhr: false })], { before: ATT('null') })
  add('attach/حذف', { method: 'DELETE', path: '/super-admin/platform-attachments/900' }, { before: ATT('null'), ...W })
  add('attach/أصلٌ محفوظٌ لا يُحذف', { method: 'DELETE', path: '/super-admin/platform-attachments/900' }, { before: ATT("'final_invoice'") })
  add('attach/حذفُ غير موجود', { method: 'DELETE', path: '/super-admin/platform-attachments/900' })

  // ── تصميمُ الورق ──
  const D = '/platform-invoice-design', design = { display_name: ' أبعاد ', language: 'en', primary: '#AABBCC', accent: '#123456', header: 'x', footer: null, font_scale: 'كبير', show_logo: false, show_vat_no: '0', show_cr: false, show_bank: 1, payment_instructions: 'ادفع' }
  add('design/قراءة', [get(D, J)]); add('design/حفظٌ بجواب JSON', post(D, design, J), W); add('design/حفظٌ من Inertia', post(D, { primary: null, show_notes: true }), W)
  add('design/ضريبةٌ تُلزم رقمَها', post(D, { show_vat_no: false, show_cr: true }, J), { before: "insert into settings (business_id, key, value) values (null, 'platform_vat_rate', '5'), (null, 'platform_invoice_show_bank', 'no')", ...W })
  add('design/حقولٌ مرفوضة', [post(D, { language: 'fr', primary: 'red', font_scale: 'x', show_logo: 'maybe', header: 'x'.repeat(201) }, J), post(D, { primary: '#fff' })])
  add('files/مبيعات', [get(D, J), post(`${B('legacy')}/agreement/preview`, {}, J), get('/platform-attachments/1', { xhr: false })], { as: 'psales' })
  return S
}
