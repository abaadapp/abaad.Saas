// C7 — الحركاتُ الماليّة والشيكاتُ والائتمان
const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Muscat' }) // يومُ التشغيل لا يومُ الكتابة
const chq = (ref) => `select id from customer_payments where external_reference = 'CH-${ref}'`
const v = {
  c60: chq('60'), c50: chq('50'), c105: chq('10.500'), c7: chq('7'), cleared: chq('11'), bounced: chq('30'), notCheque: `select id from customer_payments where method = 'نقدي' order by id limit 1`,
  b2: `select id from bank_accounts where bank_name = 'NBO'`, bx: `select id from bank_accounts where business_id = 2`, ufuq: `select id from customers where name = 'شركة الأفق'`, sara: `select id from customers where name = 'سارة'`,
  gone: `select id from customers where name = 'عميل محذوف'`, other: `select id from customers where business_id = 2 limit 1`,
}
const step = (method, path, body, o = {}) => ({ method, path, body, referer: '/admin/finance/cheques', ...o })
const S = (name, ...steps) => ({ name: 'receivables/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` })
const T = '/admin/finance/transactions', C = '/admin/finance/cheques', R = '/admin/finance/receivables'
const move = (b, o) => step('POST', T, b, { referer: T, ...o })
const clear = (c, b = {}) => step('POST', `${C}/{{${c}}}/clear`, b), unclear = (c, b = { reason: 'أعاده البنك' }, o) => step('POST', `${C}/{{${c}}}/unclear`, b, o), cancel = (c, b = { reason: 'خطأ' }) => step('POST', `/admin/customer-payments/{{${c}}}/cancel`, b, { referer: R }), bounce = (c, b = { reason: 'بلا رصيد' }) => step('POST', `${C}/{{${c}}}/bounce`, b)
const credit = (c, b) => step('PUT', `${R}/{{${c}}}/credit`, b, { referer: R })
const exp = { kind: 'expense', amount: '12.345', side: 'cash', expense_type: 'إيجار', description: 'إيجار مخزن', occurred_at: '2026-12-15', client_uuid: 'c7-uuid-1' }
// مفتاحٌ كُتب به مصروفٌ ولا تجده الحركات: الفهرسُ الفريد يردّ الكتابة، فيُجاب بما سبق إن بقيت حركتُه وإلّا فالخطأ
const now = `'2026-12-15 10:00:00'`
const earlier = (trashed, key = null) => `insert into transactions (id, business_id, reference, kind, type, method, amount, occurred_at, deleted_at, client_uuid, created_at, updated_at) values (980, 1, 'TRX-000900', 'expense', 'مصروف', 'نقدي', 12.345, ${now}, ${trashed ? now : 'null'}, ${key}, ${now}, ${now})`
const spent = (trx, print = 'null') => `insert into expenses (business_id, type, description, amount, spent_at, transaction_id, request_key, request_fingerprint, created_at, updated_at) values (1, 'إيجار', 'إيجار مخزن', 12.345, '2026-12-15', ${trx}, 'c7-uuid-1', ${print}, ${now}, ${now})`
export default [
  ...[['حركتُه-باقية', [earlier(false), spent(980)]], ['حركتُه-باقيةٌ-ببصمةٍ-أخرى', [earlier(false), spent(980, `'x'`)]], ['حركتُه-محذوفة', [earlier(true), spent(980)]], ['بلا-حركة', [spent('null')]], ['والحركةُ-وحدها-محذوفة', [earlier(true, `'c7-uuid-1'`)]]].map(([n, prep]) => ({ ...S(`حركة/مفتاحُ-مصروفٍ-سابق-${n}`, move(exp)), prep })),
  { ...S('ائتمان/يُنسي-مراجعةَ-الهواتف', credit('sara', { allow_credit_sales: true })), prep: [`insert into cache (key, value, expiration) select regexp_replace(key, 'live-stamp.*$', '') || 'customer-phone-review-ids:1', 'a:0:{}', 2147483647 from cache where key like '%live-stamp%' limit 1`], invariant: `select count(*) as left_over from cache where key like '%customer-phone-review-ids:1'` },
  ...['expense', 'other_income', 'owner_deposit', 'owner_withdrawal'].flatMap((kind) => ['cash', 'bank'].map((side) => S(`حركة/${kind}-${side}`, move({ kind, amount: '10.005', side, occurred_at: '2026-12-10', expense_type: 'صيانة' })))),
  S('حركة/إيداع-بنك', move({ kind: 'cash_to_bank', amount: '5', occurred_at: '2026-12-10 13:45' })),
  S('حركة/سحب-بنك-بلا-تاريخ', move({ kind: 'bank_to_cash', amount: 7.25, side: 'cash' })),
  S('حركة/مصروف-بلا-نوع', move({ kind: 'expense', amount: '1.0005', side: 'cash', description: '  ' })),
  S('حركة/مصروف-نوع-غريب-ووصف-صفر', move({ kind: 'expense', amount: '3', side: 'cash', description: '0', expense_type: 'شيء' })),
  S('حركة/بلا-جهة', move({ kind: 'expense', amount: '3' })),
  S('حركة/سيّئة', move({ kind: 'sale', amount: '0', side: 'x', occurred_at: 'y' }), move({})),
  S('حركة/دون-البيسة', move({ kind: 'owner_deposit', amount: '0.0004', side: 'cash' })),
  S('حركة/مفتاح-يُعاد-للمصروف', move(exp), move(exp)),
  S('حركة/مفتاح-بتفاصيل-أخرى', move(exp), move({ ...exp, amount: '12.346' })),
  S('حركة/مفتاح-مصروفٍ-لنوعٍ-آخر', move({ ...exp, kind: 'other_income' }), move(exp)),
  S('حركة/مفتاح-يُعاد-لغير-المصروف', move({ ...exp, kind: 'other_income' }), move({ ...exp, kind: 'other_income' })),
  S('حركة/تزامن-مفتاحٍ-واحد', { parallel: [1, 2, 3, 4].map(() => move(exp)) }),
  S('حركة/تزامن-حركات', { parallel: [1, 2, 3, 4, 5].map((i) => move({ kind: i % 2 ? 'owner_deposit' : 'cash_to_bank', amount: `${i}.001`, side: 'cash', occurred_at: '2026-12-10' })) }),
  as('accountant_a', S('حركة/دخل', move({ kind: 'other_income', amount: '10', side: 'cash' }))),
  as('cashier_a', S('حركة/دخل', move({ kind: 'other_income', amount: '10', side: 'cash' }))),

  S('شيك/تحصيل', clear('c60', { cleared_on: '2026-12-20' })),
  S('شيك/تحصيل-اليوم-وبنكٍ-مسمّى', clear('c50', { bank_account_id: '{{b2}}' })),
  S('شيك/تحصيل-اليومَ-بتاريخه', clear('c105', { cleared_on: TODAY })),
  S('شيك/تحصيل-اليومَ-بساعته', clear('c105', { cleared_on: TODAY + ' 03:15:00' })),
  // ساعةُ الحركة نفسُها: منتصفُ ليل اليوم يصير «الآن»، والساعةُ المكتوبة تبقى (المقارنةُ العامّة تسوّي ما قارب الآن)
  ...[['منتصف-ليله', '', `<> '00:00:00'`], ['ساعته', ' 03:15:00', `= '03:15:00'`]].map(([n, h, is]) => ({ ...S(`شيك/تحصيل-اليومَ-وساعةُ-الحركة-${n}`, clear('c105', { cleared_on: TODAY + h })), invariant: `select t.occurred_at::time ${is} as held from transactions t join customer_payments p on p.id = t.customer_payment_id where p.external_reference = 'CH-10.500'` })),
  S('شيك/تحصيل-بلا-فاتورة', clear('c7')),
  S('شيك/تحصيل-بنك-متجر-آخر', clear('c50', { bank_account_id: '{{bx}}' })),
  S('شيك/تحصيل-محصَّل', clear('cleared')),
  S('شيك/تحصيل-مرتجع', clear('bounced')),
  S('شيك/تحصيل-ما-ليس-شيكًا', clear('notCheque')),
  S('شيك/تحصيل-سيّئ', clear('c60', { cleared_on: 'لا', bank_account_id: 'x' })),
  S('شيك/تحصيل-غير-موجود', step('POST', `${C}/999999/clear`, {})),
  S('شيك/تحصيل-تزامن', { parallel: [1, 2, 3].map(() => clear('c60', { cleared_on: '2026-12-20' })) }),
  // ── الإعادةُ إلى التحصيل: يخرج من البنك، ثمّ يُلغى أو يُصرف من جديد أو يرتدّ
  S('شيك/إعادة', unclear('cleared')), S('شيك/صرفٌ-ثمّ-إعادة', clear('c60', { cleared_on: '2026-12-20' }), unclear('c60', { reason: '  سجّلته خطأً ' })), S('شيك/إعادةٌ-ثمّ-ثانية', unclear('cleared'), unclear('cleared')),
  S('شيك/إعادةٌ-ثمّ-صرفٌ-إلى-بنكٍ-آخر', clear('c60', { cleared_on: '2026-12-20' }), unclear('c60'), clear('c60', { cleared_on: '2026-12-22', bank_account_id: '{{b2}}' })), S('شيك/إعادةٌ-ثمّ-صرفُ-اليوم-ثمّ-إعادة', clear('c50'), unclear('c50'), clear('c50', { cleared_on: TODAY }), unclear('c50', { reason: 'ثانيةً' })),
  S('شيك/إعادةٌ-ثمّ-ارتداد', clear('c50', { bank_account_id: '{{b2}}' }), unclear('c50'), bounce('c50')), S('شيك/إعادةٌ-ثمّ-إلغاء', clear('c105', { cleared_on: '2026-12-20' }), cancel('c105'), unclear('c105'), cancel('c105')), S('شيك/إلغاءُ-محصَّل', cancel('cleared')), S('شيك/إلغاءُ-ما-تحت-التحصيل', cancel('c60')), S('شيك/إلغاءُ-مرتجع', cancel('bounced')),
  S('شيك/إعادةُ-ما-تحت-التحصيل', unclear('c60')), S('شيك/إعادةُ-مرتجع', unclear('bounced')), S('شيك/إعادةُ-ما-ليس-شيكًا', unclear('notCheque')), S('شيك/إعادةٌ-غيرُ-موجود', step('POST', `${C}/999999/unclear`, { reason: 'x' })), S('شيك/إعادةٌ-بلا-صفٍّ-في-الحركة', clear('c7'), unclear('c7'), clear('c7')),
  S('شيك/إعادةٌ-بلا-سبب', unclear('cleared', {}), unclear('cleared', { reason: '   ' }), unclear('cleared', { reason: 'س'.repeat(201) }), unclear('cleared', { reason: ['x'] })), S('شيك/إعادةٌ-JSON', unclear('c60', { reason: 'x' }, { headers: { Accept: 'application/json' }, xhr: false })),
  S('شيك/إعادةٌ-تزامن', { parallel: [1, 2, 3].map(() => unclear('cleared')) }), S('شيك/إعادةٌ-وإلغاءٌ-معًا', { parallel: [unclear('cleared')], }, cancel('cleared')), as('sales_a', S('شيك/إعادة', unclear('cleared'))), as('cashier_a', S('شيك/إعادة', unclear('cleared'))), as('admin_b', S('شيك/إعادةُ-الجار', unclear('cleared'))),
  { ...S('شيك/إعادةٌ-بلا-قيد', unclear('cleared')), prep: ["update journal_entries set source = 'x' where source = 'تحصيل شيك'"] }, { ...S('شيك/إعادةٌ-واليومُ-مقفل', unclear('cleared')), prep: ["delete from settings where business_id = 1 and key = 'books_closed_through'", "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2099-01-01')"] },
  { ...S('شيك/إعادةٌ-إنجليزيّة', unclear('cleared'), unclear('cleared')), prep: ["update users set locale = 'en' where business_id = 1"] },
  S('شيك/ارتداد', bounce('c60')),
  S('شيك/ارتداد-ثمّ-ثانية', bounce('c50', { reason: ' سببٌ طويل ' }), bounce('c50')),
  S('شيك/ارتداد-بلا-سبب', bounce('c50', {}), bounce('c50', { reason: 'س'.repeat(201) })),
  S('شيك/ارتداد-محصَّل', bounce('cleared')),
  S('شيك/تحصيلٌ-وارتدادٌ-معًا', { parallel: [clear('c60', { cleared_on: '2026-12-20' }), clear('c60', { cleared_on: '2026-12-20' })] }),
  as('accountant_a', S('شيك/تحصيل', clear('c60', { cleared_on: '2026-12-20' }))),
  as('accountant_a', S('شيك/ارتداد', bounce('c60'))),
  as('manager_a', S('شيك/ارتداد', bounce('c60'))),
  as('manager_a', S('شيك/تحصيل', clear('c60'))),
  as('admin_b', S('شيك/تحصيل', clear('c60'))),

  S('ائتمان/تعديل', credit('sara', { allow_credit_sales: true, monthly_billing: false, credit_limit: '250.750', payment_terms_days: 15 })),
  S('ائتمان/إيقاف', credit('ufuq', { allow_credit_sales: false, credit_limit: null })),
  S('ائتمان/نصوص', credit('ufuq', { allow_credit_sales: '1', monthly_billing: '0', credit_limit: 100, payment_terms_days: '30' })),
  S('ائتمان/سيّئ', credit('ufuq', { credit_limit: '-1', payment_terms_days: 400 })),
  S('ائتمان/محذوف', credit('gone', { allow_credit_sales: true })),
  S('ائتمان/متجر-آخر', credit('other', { allow_credit_sales: true })),
  as('accountant_a', S('ائتمان/تعديل', credit('sara', { allow_credit_sales: true }))),
  as('manager_a', S('ائتمان/تعديل', credit('sara', { allow_credit_sales: true }))),
]
