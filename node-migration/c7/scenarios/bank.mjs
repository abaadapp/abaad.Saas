// C7 — كشفُ البنك: الاستيرادُ (CSV وXLSX) والمطابقةُ والحذف
import { xlsx } from '../xlsx.mjs'
const v = { b1: `select id from bank_accounts where label = 'بنك مسقط — جارٍ'`, b2: `select id from bank_accounts where bank_name = 'NBO'`, bx: `select id from bank_accounts where business_id = 2` }
const S = (name, ...steps) => ({ name: 'bank/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` })
const file = (text, name = 'k.csv') => ({ statement: { name, base64: (Buffer.isBuffer(text) ? text : Buffer.from(text)).toString('base64') } })
const up = (text, body = {}, name) => ({ method: 'POST', path: '/admin/bank/import', body, files: file(text, name), referer: '/admin/finance/statement' })
const post = (path, body = {}) => ({ method: 'POST', path, body, referer: '/admin/finance/statement' })
const H = 'التاريخ,البيان,المرجع,المبلغ\n'
const cp1256 = (s) => { const d = new TextDecoder('windows-1256'), m = new Map(Array.from({ length: 256 }, (_, i) => [d.decode(Uint8Array.of(i)), i])); return Buffer.from([...s].map((c) => m.get(c) ?? 63)) }
const at = `'2026-12-01 10:00:00'`, IN = 'دخل', OUT = 'مصروف'
const trx = (...rows) => rows.map(([id, type, amount, on, bank = 1]) => `insert into transactions (id, business_id, reference, method, type, amount, occurred_at, bank_account_id, created_at, updated_at) values (${id}, 1, 'M-${id}', 'بطاقة', '${type}', ${amount}, ${on === null ? 'null' : `'${on}'`}, ${bank}, ${at}, ${at})`)
const lines = (...rows) => rows.map(([id, date, amount, bank = 1, t = null]) => `insert into bank_statement_lines (id, business_id, bank_account_id, date, amount, transaction_id, match_status, created_at, updated_at) values (${id}, 1, ${bank}, '${date}', ${amount}, ${t}, '${t ? 'مطابق' : 'غير مطابق'}', ${at}, ${at})`)
const M = (name, ...prep) => ({ ...S('مطابقة/' + name, post('/admin/bank/rematch', { bank_account_id: '{{b1}}' })), prep: [`update bank_accounts set opening_date = '2026-10-01' where id = 1`, ...prep.flat()] })
export default [
  M('الجهة', trx([931, IN, 71, '2026-12-10 09:00:00'], [932, OUT, 71, '2026-12-11 09:00:00'], [933, OUT, 0, '2026-12-10 09:00:00'], [934, IN, 0, '2026-12-10 09:00:00']), lines([931, '2026-12-10', -71], [932, '2026-12-10', 0])),
  M('سماحُ-المبلغ', trx([931, IN, 0.005, '2026-12-10 09:00:00'], [932, IN, 80.006, '2026-12-10 09:00:00']), lines([931, '2026-12-10', 0], [932, '2026-12-10', 80])),
  M('سماحُ-الأيّام', trx([931, IN, 71, '2026-12-13 23:00:00'], [932, IN, 72, '2026-12-14 00:00:00'], [933, IN, 73, '2026-12-07 01:00:00']), lines([931, '2026-12-10', 71], [932, '2026-12-10', 72], [933, '2026-12-10', 73])),
  M('الأقربُ-أوّلًا', trx([935, IN, 73, '2026-12-11 09:00:00'], [934, IN, 73, '2026-12-11 08:00:00'], [936, IN, 73, '2026-12-14 08:00:00']), lines([941, '2026-12-12', 73], [942, '2026-12-10', 73], [943, '2026-12-14', 73], [944, '2026-12-12', 73])),
  M('حركةٌ-أمسكها-حسابٌ-آخر', trx([931, IN, 71, '2026-12-10 09:00:00', null]), lines([931, '2026-12-10', 71, 2, 931], [932, '2026-12-10', 71])),
  M('قبل-الافتتاح-وعندَه', trx([931, IN, 71, '2026-09-30 23:59:59'], [932, IN, 72, '2026-10-01 00:00:00']), lines([931, '2026-10-01', 71], [932, '2026-10-01', 72])), M('لحسابٍ-آخر', trx([931, IN, 71, '2026-12-10 09:00:00', 2]), lines([931, '2026-12-10', 71])),
  M('حركةٌ-محذوفة', trx([931, IN, 71, '2026-12-10 09:00:00']), [`update transactions set deleted_at = now() where id = 931`], lines([931, '2026-12-10', 71])),
  { ...S('مطابقة/افتتاحُ-الثاني-لا-الرئيسيّ', post('/admin/bank/rematch', { bank_account_id: '{{b2}}' })), prep: [`update bank_accounts set opening_date = '2026-10-01' where id = 1`, `update bank_accounts set opening_date = '2026-10-15' where id = 2`, ...trx([931, IN, 71, '2026-10-10 09:00:00', 2], [932, IN, 72, '2026-10-20 09:00:00', 2]), ...lines([931, '2026-10-10', 71, 2], [932, '2026-10-20', 72, 2])] },
  M('حركةٌ-بلا-تاريخ', [`update bank_accounts set opening_date = null where id = 1`], trx([931, IN, 71, null]), lines([931, '2026-12-10', 71])),
  ...[['مدينٌ-وحده', 'التاريخ,مدين\n2026-12-05,3\n'], ['دائنٌ-وحده', 'التاريخ,دائن\n2026-12-05,3\n'], ['تاريخٌ-وحده', 'التاريخ,البيان\n2026-12-05,3\n'], ['مبلغٌ-بلا-تاريخ', 'البيان,المبلغ\nx,3\n']].map(([n, t]) => S('استيراد/أعمدة-' + n, up(t))),
  S('استيراد/مطابقة-وتكرار', up(H + '2026-10-06,إيداع المالك,R1,650.500\n2026-12-02,سحب آخر,N1,-150.005\n2026-12-02,سحب آخر,N1,-150.005\n2026-11-16,تحويل,N2,"400.000"\n', { bank_account_id: '{{b1}}' })),
  S('استيراد/مدين-ودائن', up('Date;Details;Reference;Debit;Credit\n2026-10-05;x;1;;650.5\n2026-11-03;y;2;120;\n2026-11-04;z;3;;\nلا;w;4;1;\n;w;5;1;\n', { bank_account_id: '{{b1}}' })),
  S('استيراد/ترميز-1256', up(cp1256(H + '2026-12-05,رسوم خدمة,Z,-1.500\r\n'))),
  S('استيراد/إكسل', up(xlsx([['التاريخ', 'البيان', 'المرجع', 'المبلغ'], [46301, 'رقم تاريخ', 'X1', -7.25], ['2026-12-06', 'نصّ', 'X2', { f: '1+2', v: 3 }], ['2026-12-07', 'بلا مبلغ', null, null]]), { bank_account_id: '{{b2}}' }, 'k.xlsx')),
  S('استيراد/حساب-متجر-آخر-يعود-للرئيسيّ', up(H + '2026-12-05,a,b,1\n', { bank_account_id: '{{bx}}' })),
  S('استيراد/بلا-أعمدة', up('a,b\n1,2\n')), S('استيراد/بلا-صفوف', up(H)),
  { ...S('استيراد/ليس-جدولًا', up(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'))), crash: true },
  S('استيراد/امتداد-مرفوض', up(H + '2026-12-05,a,b,1\n', {}, 'k.txt')), S('استيراد/بلا-ملفّ', post('/admin/bank/import')),
  as('admin_e', S('استيراد/بلا-حساب', up(H + '2026-12-05,a,b,1\n'))),
  as('sales_a', S('استيراد/بلا-إذن', up(H + '2026-12-05,a,b,1\n'))),
  as('accountant_a', S('استيراد/محاسب', up(H + '2026-12-05,a,b,1\n'))),
  S('مطابقة', post('/admin/bank/rematch', { bank_account_id: '{{b1}}' })), S('مطابقة/حسابٌ-ثانٍ', post('/admin/bank/rematch', { bank_account_id: '{{b2}}' })),
  as('admin_e', S('مطابقة/بلا-حساب', post('/admin/bank/rematch'))), as('sales_a', S('مطابقة/بلا-إذن', post('/admin/bank/rematch'))),
  S('حذف', { ...post('/admin/bank/clear', { bank_account_id: '{{b1}}' }), method: 'DELETE' }), S('حذف/حسابٌ-ثانٍ', { ...post('/admin/bank/clear', { bank_account_id: '{{b2}}' }), method: 'DELETE' }),
  as('admin_e', S('حذف/بلا-حساب', { ...post('/admin/bank/clear'), method: 'DELETE' })), as('sales_a', S('حذف/بلا-إذن', { ...post('/admin/bank/clear'), method: 'DELETE' })),
]
