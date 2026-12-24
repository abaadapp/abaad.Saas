// C7 — الفترةُ المقفلة: `c7/run-scenarios.mjs --closed 2026-11-30` يقفل الدفاتر في اللقطة نفسها قبل التشغيل، فكلُّ قيدٍ بتاريخٍ فيها يُردّ على الجانبين
import ledger from './ledger.mjs'
import payroll from './payroll.mjs'
const step = (method, path, body, o = {}) => ({ method, path, body, referer: '/admin/finance', ...o })
const v = { cash: `select id from accounts where business_id = 1 and system_key = 'cash'`, hosp: `select id from accounts where business_id = 1 and code = '5910'`, old: `select id from journal_entries where description = 'قيد يدويّ 8'`, manual: `select id from journal_entries where description = 'قيد يدويّ 6'`, car: `select id from fixed_assets where name = 'سيّارة توصيل'` }
const S = (name, ...steps) => ({ name: 'closed/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const lines = [{ account_id: '{{hosp}}', debit: '1' }, { account_id: '{{cash}}', credit: '1' }]
const again = (...names) => [...ledger, ...payroll].filter((s) => names.includes(s.name)).map((s) => ({ ...s, name: 'closed/' + s.name }))
export default [
  S('قيد-آخر-يوم-مقفل', step('POST', '/admin/finance/journal', { entry_date: '2026-11-30', description: 'x', lines })),
  S('قيد-أوّل-يوم-مفتوح', step('POST', '/admin/finance/journal', { entry_date: '2026-12-01', description: 'x', lines })),
  S('عكس-قيد-مقفل', step('POST', '/admin/finance/journal/{{old}}/reverse', {})),
  S('عكس-قيد-مقفل-JSON', step('POST', '/admin/finance/journal/{{old}}/reverse', {}, { xhr: false, headers: { Accept: 'application/json' } })),
  S('عكس-قيد-مفتوح', step('POST', '/admin/finance/journal/{{manual}}/reverse', {})),
  S('أصل-بتاريخ-مقفل', step('POST', '/admin/finance/assets', { name: 'x', purchased_at: '2026-11-01', cost: '5', life_months: 2, paid_from: 'cash' })),
  S('أصل-بتاريخ-مقفل-بلا-قيد', step('POST', '/admin/finance/assets', { name: 'x', purchased_at: '2026-11-01', cost: '5', life_months: 2 })),
  S('إهلاك-شهر-مقفل', step('POST', '/admin/finance/assets/depreciate', { month: '2026-11' })),
  S('استبعاد-في-مقفل', step('POST', '/admin/finance/assets/{{car}}/dispose', { disposed_at: '2026-11-15' })),
  S('بنك-برصيد-في-مقفل', step('POST', '/admin/finance/banks', { label: 'x', opening_balance: '5', opening_date: '2026-11-01' })),
  S('مسوّدةُ-تحويلٍ-في-مقفل', step('POST', '/admin/finance/paymob-settlements/drafts', { fee: '1', net: '9', settled_on: '2026-11-15' }, { xhr: false, headers: { Accept: 'application/json' } })),
  ...again('ledger/banks/تعديل-الرصيد', 'ledger/banks/تعديل-الاسم-وحده', 'payroll/اعتماد-أكتوبر-جديدة', 'payroll/صرف-الباقي-نقدًا', 'payroll/صرف-بتاريخ-مقفل', 'payroll/فتح-شهر-سابق'),
]
