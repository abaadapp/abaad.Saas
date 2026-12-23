// C7 — حالاتٌ لا يبلغها مسارٌ من البذور، تُجهَّز على الجانبين: شجرةٌ ناقصة أو غائبة، وبنكٌ من قبل الشجرة، ومبلغٌ يفيض عن عموده
const step = (method, path, body, o = {}) => ({ method, path, body, referer: '/admin/finance', ...o }), get = (path) => step('GET', path)
const v = { manual: `select id from journal_entries where description = 'قيد يدويّ 6'`, cash: `select id from accounts where business_id = 1 and system_key = 'cash'`, hosp: `select id from accounts where business_id = 1 and code = '5910'`, bank: `select coalesce(max(id), 0) + 1 as v from bank_accounts` }
const E = (name, prep, ...steps) => ({ name: 'edges/' + name, actor: 'admin_a', prep, vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor })
// قد تكون خطواتٌ سابقةٌ كتبت على الحسابات قيودًا: يُنزع مفتاحُ النظام ولا يُحذف الصفّ، والمتجرُ العاري تُحذف قيودُه أوّلًا
const missing = [`update accounts set system_key = null, code = 'x' || code where business_id = 1 and system_key in ('marketing', 'goods_received_not_invoiced')`]
const bare = [`delete from journal_lines where account_id in (select id from accounts where business_id = 5)`, ...['journal_entries', 'expenses', 'transactions'].map((t) => `delete from ${t} where business_id = 5`), `update bank_accounts set account_id = null where business_id = 5`, `delete from accounts where business_id = 5`]
const old = (balance, on) => [`insert into bank_accounts (id, business_id, label, opening_balance, opening_date, active, is_primary, created_at, updated_at) select max(id) + 1, 1, 'من قبل الشجرة', ${balance}, ${on}, true, false, '2026-12-02 10:00:00', now() from bank_accounts`]
const hiddenAs = (value) => [`delete from settings where business_id = 1 and key = 'asset_categories_hidden'`, `insert into settings (business_id, key, value, created_at, updated_at) values (1, 'asset_categories_hidden', '${value}', now(), now())`]
const assets = [['أ', 'خاصّ'], ['ب', 'خاصّ'], ['ج', '0'], ['د', ' '], ['هـ', 'آخر'], ['و', '']].map(([name, category], i) => `insert into fixed_assets (id, business_id, name, category, purchased_at, cost, life_months, created_at, updated_at) values (${900 + i}, 1, '${name}', '${category}', '2026-12-0${1 + (i % 2)}', 10, 10, now(), now())`)
const PAGES = ['/admin/finance', '/admin/finance/chart', '/admin/finance/journal', '/admin/finance/assets', '/admin/finance/summary', '/admin/finance/balance-sheet', '/admin/payroll', '/admin/payroll/payments', '/admin/payroll/advances', '/admin/payroll/end-of-service']
export default [
  ...PAGES.map((p) => E('شجرةٌ-ناقصة' + p, missing, get(p))),
  ...['/admin/finance', '/admin/finance/chart'].map((p) => as('admin_e', E('بلا-شجرة' + p, bare, get(p)))),
  as('admin_e', E('بلا-شجرة/حركة', bare, step('POST', '/admin/finance/transactions', { kind: 'owner_deposit', amount: '5', side: 'cash', occurred_at: '2026-12-10' }))),
  as('admin_e', E('بلا-شجرة/مصروف', bare, step('POST', '/admin/finance/transactions', { kind: 'expense', expense_type: 'إيجار', amount: '5', side: 'cash', occurred_at: '2026-12-10' }))),
  E('بنكٌ-من-قبل-الشجرة/يُربط', old('12.5', `'2026-12-01'`), get('/admin/finance'), get('/admin/finance')), E('بنكٌ-من-قبل-الشجرة/بلا-تاريخ', old('-3', 'null'), get('/admin/finance')),
  E('بنكٌ-من-قبل-الشجرة/في-فترةٍ-مقفلة', [...old('12.5', `'2026-11-01'`), `insert into settings (business_id, key, value, created_at, updated_at) values (1, 'books_closed_through', '2026-11-30', now(), now())`], get('/admin/finance')),
  E('بنكٌ-من-قبل-الشجرة/يُعدَّل', old('12.5', `'2026-12-01'`), step('PUT', '/admin/finance/banks/{{bank}}', { label: 'مُعدَّل', opening_balance: '13', opening_date: '2026-12-01' })),
  E('إقرارُ-الضريبة-يقفل', [`insert into settings (business_id, key, value, created_at, updated_at) values (1, 'vat_filed_through', '2026-11-30', now(), now())`], step('POST', '/admin/finance/journal', { entry_date: '2026-11-30', description: 'x', lines: [{ account_id: '{{hosp}}', debit: '1' }, { account_id: '{{cash}}', credit: '1' }] })),
  // ج٧-٢: خطأُ القاعدة يُلتقط رفضًا — الحقلُ نفسه ورمزُ الخطأ نفسه، ولا يُكتب شيء
  E('مبلغٌ-يفيض/قيد', [], step('POST', '/admin/finance/journal', { entry_date: '2026-12-10', description: 'x', lines: [{ account_id: '{{hosp}}', debit: '999999999999' }, { account_id: '{{cash}}', credit: '999999999999' }] })),
  E('مبلغٌ-يفيض/حركة', [], step('POST', '/admin/finance/transactions', { kind: 'owner_deposit', amount: '99999999999', side: 'cash' })),
  E('كاتبُ-القيد-حُذف', [`update users set deleted_at = now() where email = 'removed_a@poc.test'`, `update journal_entries set created_by = (select id from users where email = 'removed_a@poc.test') where business_id = 1 and id % 2 = 0`], get('/admin/finance/journal')),
  E('عكسُ-قيدٍ-طويلِ-البيان', [`update journal_entries set description = repeat('ب', 250), source = repeat('م', 30) where description = 'قيد يدويّ 6'`], step('POST', '/admin/finance/journal/{{manual}}/reverse', { reason: 'س'.repeat(40) })),
  E('عكسُ-قيدٍ-بلا-سطور', [`insert into journal_entries (id, business_id, number, entry_date, description, posted, source, created_at, updated_at) select 9901, business_id, 'W-0', entry_date, 'بلا سطور', true, source, now(), now() from journal_entries where description = 'قيد يدويّ 6'`], step('POST', '/admin/finance/journal/9901/reverse', {})),
  // البنوك
  { ...E('بنكٌ-عليه-سطورُ-كشف/حذف', [`insert into bank_statement_lines (business_id, bank_account_id, date, amount, created_at, updated_at) values (1, 3, '2026-12-01', 5, now(), now())`], step('DELETE', '/admin/finance/banks/3')) },
  E('بنكٌ-من-قبل-الشجرة/حذف', old('0', 'null'), step('DELETE', '/admin/finance/banks/{{bank}}')),
  as('admin_e', E('بنكٌ-وحيد/حذف', [], step('POST', '/admin/finance/banks', { label: 'وحيد' }), step('DELETE', '/admin/finance/banks/{{bank}}'))),
  { ...as('admin_e', E('بنكٌ-من-قبل-الشجرة/ورقتُه-مغلقة', [`update accounts set active = false where business_id = 5 and system_key = 'bank'`, `insert into bank_accounts (id, business_id, label, opening_balance, opening_date, active, is_primary, created_at, updated_at) select max(id) + 1, 5, 'قديم', 5, '2026-12-01', true, true, now(), now() from bank_accounts`], get('/admin/finance'))), crash: true },
  as('admin_e', E('بنكٌ-لا-وجودَ-له/كشفُه', [], get('/admin/finance/statement'), get('/admin/finance/statement/1'), get('/admin/finance'))),
  // تصنيفاتُ الأصول المحفوظة بأشكالها
  ...['null', '"أثاث"', '5', '{"a":" أثاث ","b":"","c":"0"}', '[]', 'تالف'].map((value, i) => E(`شجرةٌ-تامّة/تصنيفٌ-محفوظ-${i + 1}`, [...hiddenAs(value), ...assets], get('/admin/finance/assets'), step('DELETE', '/admin/finance/assets/categories', { category: 'معدات' }), get('/admin/finance/assets'))),
  E('شجرةٌ-تامّة/تصنيفٌ-يُرفع-أوّلَ-مرّة', [hiddenAs('')[0]], step('DELETE', '/admin/finance/assets/categories', { category: 'معدات' }), get('/admin/finance/assets')),
  E('بنكٌ-بتاريخٍ-لا-تقرؤه-القاعدة', [], step('POST', '/admin/finance/banks', { label: 'ب', opening_balance: '3', opening_date: 'last day of november 2026' }), step('PUT', '/admin/finance/banks/{{bank}}', { label: 'ب', opening_balance: '3', opening_date: 'first day of december 2026' })),
  E('شجرةٌ-تامّة/استبعادُ-ما-ليس-موجودًا', [], step('POST', '/admin/finance/assets/999999/dispose', {})),
]
