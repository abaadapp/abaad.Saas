// النماذجُ التي يجرّبها browser_forms.mjs. كلُّ سطرٍ ما يفعله التاجر بيده
export default async function ({ form, q, png, wait }) {
  const csv = (name, rows) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(rows.map((r) => r.join(',')).join('\n') + '\n') }), one = async (sql, p = []) => Object.values((await q(sql, p))[0] ?? {})[0]
  const good = await one('select p.id from products p join branch_stocks s on s.product_id = p.id where p.business_id = 1 and p.deleted_at is null and not exists (select 1 from product_variants v where v.product_id = p.id) group by p.id having sum(s.quantity) > 60 order by sum(s.quantity) desc limit 1'), pname = await one('select name from products where id = $1', [good])
  const F = []; const f = (name, act, o) => F.push([name, act, o])
  // العملاءُ والمورّدون
  f('عميل', async (h) => { await h.open('admin.customers.index'); await h.click('إضافة عميل'); await h.fill({ الاسم: `عميل ${h.s.who}` }); await h.click('العربية'); await h.save('حفظ العميل') })
  f('عميل: استيراد ملفّ', async (h) => { await h.open('admin.customers.index'); await h.click('المزيد'); await h.click('استيراد من ملف…'); await h.file(csv('c.csv', [['الاسم', 'الهاتف'], [`مستورد`, `9${h.s.who === 'Node' ? 2 : 3}445566`]])); await h.fill(); await h.save() })
  f('مورّد', async (h) => { await h.open('admin.suppliers.index'); await h.click('مورّد جديد'); await h.fill(); await h.save() })
  f('مورّد: تعديل', async (h) => { await h.open('admin.suppliers.index'); await h.click('إجراءات'); await h.click(/^تعديل/); await h.fill({ 'ملاحظ|العنوان': `ملاحظة ${Date.now()}` }); await h.save() })
  f('مورّد: استيراد ملفّ', async (h) => { await h.open('admin.suppliers.index'); await h.click('المزيد'); await h.click('استيراد من ملف…'); await h.file(csv('s.csv', [['الاسم', 'الهاتف'], [`مورّد مستورد ${h.s.who}`, '91112233']])); await h.save() })
  // المنتجات
  f('منتجٌ جديدٌ بصورة', async (h) => { await h.open('admin.products.create'); await h.fill({ 'اسم المنتج': `صنف ${Date.now()}` }, { all: true }); await h.click('التسعير'); await h.fill(); await h.click('المخزون'); await h.fill(); await h.click('صور المنتج'); await h.file(); await h.save() })
  f('منتج: تعديل', async (h) => { await h.open('admin.products.edit', good); await h.fill({ الوصف: `وصف ${Date.now()}` }); await h.save() })
  f('منتج: صورةٌ في المعرض', async (h) => { await h.open('admin.products.edit', good); await h.click('صور المنتج'); const n = h.s.sent.length; await h.file(); for (let i = 0; i < 40 && h.s.sent.length === n; i++) await wait(100); await wait(900) })
  f('منتجات: استيراد ملفّ', async (h) => { await h.open('admin.products.index'); await h.click('المزيد'); await h.click(/استيراد/); await h.file(csv('p.csv', [['الاسم', 'السعر', 'الكمية'], [`مستورد ${Date.now()}`, '2.500', '3']])).catch(() => {}); if (await h.page.getByRole('dialog').count()) await h.save() })
  f('موسم', async (h) => { await h.open('admin.seasons.index'); await h.click(/موسم جديد|إضافة موسم|إنشاء موسم/); await h.fill({}, { all: true }); await h.save(/إنشاء الموسم/) })
  // الماليّة
  f('مصروفٌ بمرفق', async (h) => { await h.open('admin.expenses.index'); await h.click('مصروف جديد'); await h.fill({ المبلغ: '1.250' }); await h.file('pdf'); await h.save('حفظ المصروف') })
  f('حسابٌ بنكيّ', async (h) => { await h.open('admin.finance.index'); await h.click('الحسابات البنكية').catch(() => {}); await h.click(/حساب جديد|إضافة حساب/); await h.fill({}, { all: true }); await h.save() })
  f('قيدٌ يدويّ', async (h) => { await h.open('admin.finance.journal'); await h.click(/قيد جديد|قيد يدوي|إضافة قيد/); await h.fill({}, { all: true }); await h.save() })
  f('أصلٌ ثابت', async (h) => { await h.open('admin.finance.assets'); await h.click(/أصل جديد|إضافة أصل/); await h.fill({}, { all: true }); await h.save() })
  // المشتريات
  f('أمرُ شراءٍ بمرفق', async (h) => { await h.open('admin.purchases.create'); await h.fill({}, { noSelect: false }); const p = h.page.getByPlaceholder(/ابحث|اختر/).filter({ visible: true }).last(); await p.click(); await p.fill(pname.slice(0, 12)); await wait(400); await h.page.getByRole('button', { name: new RegExp(pname.slice(0, 10).replace(/[.*+?^${}()|[\]\\]/g, '.')) }).filter({ visible: true }).first().click(); await h.fill({ الكمية: '2', السعر: '3.500' }); await h.file('pdf').catch(() => {}); await h.save('إصدار أمر الشراء') })
  f('أمرُ شراء: استلام', async (h) => { const id = await h.last("select id from purchase_orders where business_id = 1 and status not in ('مستلم', 'مسودة') order by id desc limit 1"); await h.open('admin.purchases.show', id); await h.click('تسجيل استلام'); await h.fill(); await h.save('تسجيل الاستلام') })
  f('استلام: اعتماد', async (h) => { await h.open('admin.inventory.receipts'); await h.save('اعتماد الاستلام'); if (await h.page.getByRole('dialog').count()) await h.save(/اعتماد|تأكيد/) })
  // البيعُ بالفواتير
  f('عرضُ سعر', async (h) => { await h.open('admin.quotations.create'); await h.fill({ السعر: '10.000' }, { all: true }); await h.save() })
  f('فاتورةُ عميل: إصدار', async (h) => { await h.open('admin.customerInvoices.create'); const c = h.page.getByPlaceholder(/عميل|هاتف/).filter({ visible: true }).first(); await c.click(); await c.fill('عميل'); await wait(900); await h.page.locator('main').getByRole('button', { name: /عميل (Laravel|Node)/ }).first().click(); await h.click(/منتج من الكتالوج/); await wait(600); const d = h.page.getByRole('dialog').last(); await d.locator('input').first().fill(pname.slice(0, 12)); await wait(900); await d.getByRole('button', { name: new RegExp(pname.slice(0, 10).replace(/[.*+?^${}()|[\]\\]/g, '.')) }).first().click(); await wait(300); await h.page.keyboard.press('Escape'); await h.save(/^إصدار/) })
  f('فاتورة: دفعة', async (h) => { const id = await h.last("select id from customer_invoices where business_id = 1 and status = 'صادرة' order by id desc limit 1"); await h.open('admin.customerInvoices.show', id); await h.click('تسجيل دفعة'); await h.fill({ المبلغ: '0.100' }); await h.save('حفظ التحصيل') })
  f('فاتورة: مرفق', async (h) => { const id = await h.last("select id from customer_invoices where business_id = 1 order by id desc limit 1"); await h.open('admin.customerInvoices.show', id); const n = h.s.sent.length; await h.file('pdf'); for (let i = 0; i < 40 && h.s.sent.length === n; i++) await wait(100); await wait(900) })
  // الناسُ والفروع
  f('موظّف', async (h) => { await h.open('admin.employees.create'); await h.fill({ البريد: `emp${Date.now()}@poc.test`, 'كلمة المرور': 'Zx9!' + 'abcdEF12' }, { all: true }); await h.save() })
  f('فرع', async (h) => { await h.open('admin.branches.index'); await h.click(/إضافة فرع/); await h.fill({}, { all: true }); await h.save(/حفظ الفرع|إضافة/) })
  f('ملفّي الشخصيّ بصورة', async (h) => { await h.open('profile.edit'); await h.file(); await h.save() })
  // المخزون
  f('تعديلُ مخزون', async (h) => { await h.open('admin.inventory.adjustments'); await h.click('تعديل جديد'); await h.fill(); const p = h.page.getByRole('dialog').getByPlaceholder(/ابحث|اختر/).first(); if (await p.count()) { await p.fill(pname.slice(0, 12)); await wait(400); await h.page.getByRole('dialog').getByRole('button', { name: new RegExp(pname.slice(0, 8)) }).first().click() } await h.save() })
  f('نقلٌ بين الفروع', async (h) => { await h.open('admin.inventory.transfers'); await h.click(/نقل جديد|تحويل جديد|إنشاء نقل/); await h.fill(); await h.save() })
  f('جردٌ كامل', async (h) => { await h.open('admin.inventory.stockCount'); await h.fill({}, { all: true }); await h.save(/ابدأ|بدء|جرد جديد|حفظ العدّ/) })
  // التسويقُ والإعدادات
  f('كوبون', async (h) => { await h.open('admin.marketing.coupons'); await h.click('كوبون جديد'); await h.fill({ 'الرمز|كود': 'C' + String(Date.now()).slice(-6) }, { all: true }); await h.save(/^إنشاء/) })
  f('الولاء', async (h) => { await h.open('admin.marketing.loyalty'); await h.save('حفظ') })
  f('الإعداداتُ العامّة', async (h) => { await h.open('admin.settings.index'); await h.fill({ 'العنوان|المدينة|وصف': `مسقط ${Date.now()}` }); await h.save('حفظ التغييرات') })
  f('شعارُ المتجر', async (h) => { await h.open('admin.settings.index'); const n = h.s.sent.length; await h.file(); for (let i = 0; i < 30 && h.s.sent.length === n; i++) await wait(100); if (h.s.sent.length === n) await h.save(/حفظ/) ; await wait(900) })
  // الدعم
  f('طلبُ دعمٍ بصورة', async (h) => { await h.open('admin.help.index'); await h.click(/طلب جديد|محادثة جديدة|تذكرة جديدة|رسالة جديدة/); await h.fill({}, { all: true }); await h.file().catch(() => {}); await h.save() })
  f('دعم: ردٌّ بصورة', async (h) => { const id = await h.last('select id from support_conversations where business_id = 1 order by id desc limit 1'); await h.open('admin.help.show', id); await h.fill({}, { all: true }); await h.file().catch(() => {}); await h.save() })
  // الموقع
  f('الموقع: السيو', async (h) => { await h.open('admin.website.seo'); await h.fill({ 'وصف': `وصف ${Date.now()}` }, { all: true }); await h.save(/^حفظ/) })
  f('الموقع: السياسات', async (h) => { await h.open('admin.website.legal'); await h.fill({}, { all: true }); await h.save(/حفظ المسودة|حفظ البيانات/) })
  // نقطةُ البيع
  f('صندوق: بيعٌ نقديّ', async (h) => { await h.open('pos.index'); await wait(1500); await h.page.getByRole('button', { name: new RegExp(pname.slice(0, 8)) }).filter({ visible: true }).first().click(); await wait(400); await h.page.getByRole('button', { name: /دفع|إتمام/ }).filter({ visible: true }).last().click(); await wait(500); await h.page.getByRole('button', { name: /نقد/ }).filter({ visible: true }).first().click().catch(() => {}); await h.page.getByRole('button', { name: /تأكيد|إتمام|دفع/ }).filter({ visible: true }).last().click(); await wait(2500) })
  for (const x of F) await form(...x)
}
