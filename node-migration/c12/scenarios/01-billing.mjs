// C12 — الباقات والاشتراكات والفوترة
const PDF_ARCHIVE = ['platform_attachments'] // أصلُ الفاتورة PDF يُحفظ بعد السداد في Laravel؛ المحرّك غير منقول (دَين مُصرَّح به في PROGRESS §4)
export default function (id) {
  const S = [], add = (name, steps, more = {}) => S.push({ name, as: 'super', steps: [steps].flat(), ...more })
  const post = (path, body = {}, more) => ({ path: '/super-admin' + path, body, ...more }), put = (path, body, more) => ({ method: 'PUT', path: '/super-admin' + path, body, ...more }), del = (path, more) => ({ method: 'DELETE', path: '/super-admin' + path, ...more })
  const en = "update users set locale = 'en'", W = { writes: true }
  const plan = { name: ' باقة جديدة ', name_en: 'New', monthly_price: '12.5', yearly_price: 120, features: 'سطر\n\n  ثانٍ \n0\nx', is_popular: '1', capabilities: ['website', 'loyalty'], max_branches: '2', max_employees: null }

  add('plan/إضافة', post('/plans', plan), W)
  add('plan/إضافة بلا قدراتٍ ولا ألوان', post('/plans', { name: 'x', monthly_price: 0, yearly_price: 0 }), W)
  add('plan/إضافة وقدراتٌ فارغة', post('/plans', { name: 'x', monthly_price: 0, yearly_price: 0.0005, capabilities: [] }), W)
  add('plan/إضافة وقطاعان مفعّلان بلا اختيار', post('/plans', plan), { before: 'update sectors set active = true' })
  add('plan/إضافة وقطاعان مفعّلان باختيار', post('/plans', { ...plan, sector_id: id.sector2 }), { before: 'update sectors set active = true', ...W })
  add('plan/لا قطاعَ أصلًا يُنشأ', post('/plans', plan), { before: ['update plans set sector_id = null', 'update businesses set sector_id = null', 'delete from sectors'], ...W })
  add('plan/مرفوضةُ الحقول', post('/plans', { name: '', monthly_price: '-1', yearly_price: 'x', capabilities: ['nope'], max_branches: 0, sector_id: 999999 }))
  add('plan/مرفوضةُ الحقول بالإنجليزيّة', post('/plans', { monthly_price: 'a', max_products: 1.5 }), { before: en })
  add('plan/تعديل', put(`/plans/${id.plan_pro}`, { ...plan, name: 'المتقدّمة', color: null, is_popular: false }), W)
  add('plan/تعديل بلا سقوفٍ ولا قدرات لا يمسّها', put(`/plans/${id.plan_pro}`, { name: 'المتقدّمة', name_en: '', monthly_price: 25.555, yearly_price: '255.500', features: 'ميزة أولى\nميزة/ثانية', color: 'info' }), W)
  add('plan/تعديل بلا تغيير', put(`/plans/${id.plan_pro}`, { name: 'المتقدّمة', name_en: 'Pro', monthly_price: 25.555, yearly_price: 255.5, features: 'ميزة أولى\nميزة/ثانية', color: 'info' }), W)
  add('plan/تعديل باقةٍ غير موجودة', [put('/plans/999999', plan), put('/plans/abc', plan)])
  add('plan/تعديل مرفوض', put(`/plans/${id.plan_pro}`, { name: 'x'.repeat(101) }))
  add('plan/عميل JSON', [post('/plans', { name: '' }, { headers: { Accept: 'application/json' } }), put('/plans/999999', plan, { headers: { Accept: 'application/json' } })])
  add('plan/نموذج HTML', { path: '/super-admin/plans', form: { name: 'من نموذج', monthly_price: '٥٫٥', yearly_price: '55', is_popular: '1' }, xhr: false }, W)

  for (const [who, sub, body] of [
    ['دورةٌ قديمة لا تمسّ المتجر', 'sub_old', { plan_id: id.plan_pro, starts_at: '2025-01-01', ends_at: '2026-01-31', amount: '61.5', payment_status: 'مدفوع', status: 'منتهي' }],
    ['الأحدثُ يتبعها المتجر', 'sub_new', { plan_id: id.plan_enterprise, starts_at: '2026-12-01', ends_at: '2027-12-01', amount: 60, payment_status: 'مدفوع', status: 'نشط' }],
    ['تنزيلٌ يتجاوز الباقة', 'sub_new', { plan_id: id.plan_pro, starts_at: '2026-12-01', ends_at: '2027-12-01', amount: 60, payment_status: 'مدفوع', status: 'نشط' }],
    ['باقةُ قطاعٍ آخر', 'sub_new', { plan_id: id.plan_food, starts_at: '2026-12-01', ends_at: '2027-12-01', amount: 60, payment_status: 'مدفوع', status: 'نشط' }],
    ['بلا باقة', 'sub_new', { starts_at: '2026-12-01', ends_at: '2027-12-01', amount: 60, payment_status: 'مدفوع', status: 'معطل' }],
    ['مدةٌ أبعد بلا سبب', 'sub_addons', { plan_id: id.plan_pro, starts_at: '2026-12-01', ends_at: '2028-12-01', amount: 19.995, payment_status: 'مدفوع', status: 'نشط' }],
    ['مدةٌ أبعد بسبب', 'sub_addons', { plan_id: id.plan_pro, starts_at: '2026-12-01', ends_at: '2028-12-01', amount: 19.995, payment_status: 'مدفوع', status: 'نشط', grant_reason: 'تعويضٌ عن عطل' }],
    ['ترقيةٌ ومدّةٌ مضت بسبب', 'sub_addons', { plan_id: id.plan_enterprise, starts_at: '2025-12-01', ends_at: '2026-01-01', amount: 1, payment_status: 'مدفوع', status: 'نشط', grant_reason: 'سببٌ كافٍ' }],
    ['ترقيةٌ بلا سبب', 'sub_addons', { plan_id: id.plan_enterprise, starts_at: '2026-12-01', ends_at: '2027-01-05', amount: 1, payment_status: 'مدفوع', status: 'نشط' }],
    ['تصحيحٌ لا يفتح شيئًا', 'sub_addons', { plan_id: id.plan_pro, starts_at: '01/12/2026', ends_at: '2027-1-5', amount: '20', payment_status: 'غير مدفوع', status: 'نشط' }],
    ['متجرٌ بانتظار السداد', 'sub_awaiting', { plan_id: id.plan_pro, starts_at: '2026-12-01', ends_at: '2027-06-01', amount: 1, payment_status: 'مدفوع', status: 'نشط' }],
    ['متجرٌ بانتظار السداد يبقى كذلك', 'sub_awaiting', { plan_id: id.plan_pro, starts_at: '2026-12-01 10:00', ends_at: '1 June 2027', amount: 1, payment_status: 'مدفوع', status: 'نشط' }],
    ['معلّقةٌ لا تُعدَّل', 'sub_pending', { starts_at: '2026-12-01', ends_at: '2027-12-01', amount: 0, payment_status: 'مدفوع', status: 'نشط' }],
    ['ملغاةٌ لا تُعدَّل', 'sub_cancelled', {}],
    ['حقولٌ مرفوضة', 'sub_new', { plan_id: 99999, starts_at: 'x', ends_at: '2020-01-01', amount: -1, payment_status: 'y', status: 'z', grant_reason: 'ab' }],
  ]) add(`sub/تعديل: ${who}`, put(`/subscriptions/${id[sub]}`, body, { from: '/super-admin/subscriptions' }))
  add('sub/تعديل بالإنجليزيّة مرفوض', put(`/subscriptions/${id.sub_addons}`, { plan_id: id.plan_enterprise, starts_at: '2026-12-01', ends_at: '2029-12-01', amount: 1, payment_status: 'مدفوع', status: 'نشط' }), { before: en })
  add('sub/تعديل غير موجودة', put('/subscriptions/999999', {}))
  for (const s of ['sub_old', 'sub_new', 'sub_addons', 'sub_pending', 'sub_cancelled', 'sub_paid']) add(`sub/حذف ${s}`, del(`/subscriptions/${id[s]}`))
  add('sub/حذف غير موجودة', del('/subscriptions/999999'))

  const renew = (shop, cycle, more = W) => add(`renew/${shop} ${cycle}`, post(`/businesses/${id['shop_' + shop]}/renew`, { cycle }), more)
  for (const c of ['monthly', 'semiannual', 'yearly']) { renew('addons2', c); renew('strict', c); renew('agreed', c) }
  renew('legacy', 'monthly', {}); renew('unpriced', 'monthly', {}); renew('noplan', 'monthly', {}); renew('grace', 'yearly'); renew('addons2', 'weekly', {})
  add('renew/متجرٌ غير موجود', post('/businesses/999999/renew', { cycle: 'monthly' }))
  add('renew/ورقٌ إنجليزيّ وشاشةٌ إنجليزيّة', post(`/businesses/${id.shop_strict}/renew`, { cycle: 'yearly' }), { before: [en, "insert into settings (business_id, key, value) values (null, 'platform_invoice_language', 'en'), (null, 'platform_invoice_font_scale', 'كبير'), (null, 'platform_invoice_show_logo', '0'), (null, 'platform_vat_rate', '5'), (null, 'platform_invoice_show_vat_no', '0'), (null, 'platform_invoice_accent', '#12AbCd')"], ...W })
  add('renew/خمسةٌ معًا', { parallel: Array.from({ length: 5 }, () => post(`/businesses/${id.shop_strict}/renew`, { cycle: 'monthly' })) }, { anyOrder: true, ...W })

  const upgrade = (shop, plan, cycle, more = {}) => add(`upgrade/${shop} → ${plan} ${cycle}`, post(`/businesses/${id['shop_' + shop]}/upgrade`, { plan_id: id['plan_' + plan], cycle }), more)
  upgrade('strict', 'enterprise', 'yearly', W); upgrade('expired', 'enterprise', 'monthly'); upgrade('addons2', 'enterprise', 'semiannual', W); upgrade('addons2', 'basic', 'monthly'); upgrade('strict', 'pro', 'monthly'); upgrade('strict', 'food', 'monthly'); upgrade('big', 'pro', 'monthly')
  upgrade('noplan', 'basic', 'monthly', W); upgrade('agreed', 'basic', 'yearly', W); upgrade('unpriced', 'pro', 'yearly', W)
  add('upgrade/سعةُ الفروع بالإضافات', post(`/businesses/${id.shop_big}/upgrade`, { plan_id: id.plan_pro, cycle: 'monthly' }), { before: `insert into business_addons (business_id, subscription_addon_id, quantity, source, unit_price, starts_at) values (${id.shop_big}, ${id.addon_extra_branch}, 2, 'grant', 0, now() - interval '3 days')`, ...W })
  add('upgrade/يتجاوز بالإنجليزيّة', post(`/businesses/${id.shop_big}/upgrade`, { plan_id: id.plan_basic, cycle: 'monthly' }), { before: en })
  add('upgrade/التوقيعُ مطلوبٌ وملحقٌ يُجهَّز', post(`/businesses/${id.shop_strict}/upgrade`, { plan_id: id.plan_enterprise, cycle: 'yearly' }), { before: ["insert into settings (business_id, key, value) values (null, 'signup_agreement_required', '1')", 'update platform_document_templates set service_code = null where service_code not in (\'general\', \'website\', \'pos\')'], ...W })
  add('upgrade/حقولٌ مرفوضة', post(`/businesses/${id.shop_strict}/upgrade`, { plan_id: 'x' }))

  const pay = (inv, more = {}) => add(`pay/${inv}`, post(`/invoices/${id[inv]}/pay`), { without: PDF_ARCHIVE, ...more })
  for (const i of ['inv_renewal', 'inv_second', 'inv_upgrade', 'inv_upgrade_agreed', 'inv_leap', 'inv_legacy', 'inv_addon', 'inv_many', 'inv_consent', 'inv_pack']) pay(i, W)
  for (const i of ['inv_paid', 'inv_cancelled', 'inv_moved']) pay(i)
  add('pay/التوقيعُ مطلوبٌ ولم يُوقَّع', post(`/invoices/${id.inv_consent}/pay`), { before: "insert into settings (business_id, key, value) values (null, 'signup_agreement_required', '1')", without: PDF_ARCHIVE })
  add('pay/التوقيعُ مطلوبٌ وتجديدٌ لا يحتاجه', post(`/invoices/${id.inv_renewal}/pay`), { before: "insert into settings (business_id, key, value) values (null, 'signup_agreement_required', 'on')", without: PDF_ARCHIVE, ...W })
  add('pay/التوقيعُ مطلوبٌ وترقيةٌ بلا ملحق بالإنجليزيّة', post(`/invoices/${id.inv_upgrade}/pay`), { before: [en, "insert into settings (business_id, key, value) values (null, 'signup_agreement_required', 'true')"], without: PDF_ARCHIVE })
  add('pay/فاتورةٌ غير موجودة', post('/invoices/999999/pay'))
  add('pay/خمسةٌ معًا لا تمدّ إلّا مرّة', { parallel: Array.from({ length: 5 }, () => post(`/invoices/${id.inv_renewal}/pay`)) }, { anyOrder: true, archiveRace: true, without: PDF_ARCHIVE, probe: `select ends_at from businesses where id = ${id.shop_legacy}`, ...W })
  add('pay/إضافاتٌ معًا', { parallel: Array.from({ length: 4 }, () => post(`/invoices/${id.inv_many}/pay`)) }, { anyOrder: true, archiveRace: true, without: PDF_ARCHIVE, probe: `select count(*)::int n from business_addons where business_id = ${id.shop_addons2}`, ...W })
  add('pay/ثمّ تجديدٌ من نهاية الدورة', [post(`/invoices/${id.inv_leap}/pay`), post(`/businesses/${id.shop_leap}/renew`, { cycle: 'yearly' })], { without: PDF_ARCHIVE, ...W })

  for (const i of ['inv_renewal', 'inv_upgrade', 'inv_upgrade_agreed']) add(`cancel/${i}`, post(`/invoices/${id[i]}/cancel`), W)
  for (const i of ['inv_paid', 'inv_cancelled', 'inv_addon', 'inv_legacy']) add(`cancel/${i}`, post(`/invoices/${id[i]}/cancel`))
  add('cancel/غير موجودة', post('/invoices/0/cancel'))
  add('cancel/وسدادٌ معًا', { parallel: [post(`/invoices/${id.inv_renewal}/cancel`), post(`/invoices/${id.inv_renewal}/cancel`), post(`/invoices/${id.inv_renewal}/cancel`)] }, { anyOrder: true, ...W })

  const C = '/invoice-corrections', key = "insert into settings (business_id, key, value, updated_at) values (null, 'customer_invoice_corrections', '0', '2026-12-01')"
  add('corrections/إيقاف', post(C, { enabled: false }), W)
  add('corrections/تشغيلُ المشغَّل', post(C, { enabled: 1 }))
  add('corrections/تشغيلُ الموقوف', post(C, { enabled: true }), { before: key, ...W })
  add('corrections/إيقافُ الموقوف بالإنجليزيّة', post(C, { enabled: '0' }), { before: [key, en] })
  add('corrections/بلا قيمة', post(C, {}))

  for (const [who, code] of [['psales', 'مبيعات'], ['admin_a', 'تاجر']]) add(`guard/${code}`, [post('/plans', plan), post(`/invoices/${id.inv_renewal}/pay`), del(`/subscriptions/${id.sub_new}`, { headers: { Accept: 'application/json' } })], { as: who })
  add('guard/ضيف', [{ ...post('/plans', plan), as: null }], { as: null })
  add('guard/بلا رمز', [post('/plans', plan, { csrf: false }), post('/plans', plan, { csrf: false, headers: { Accept: 'application/json' } })])
  return S
}
