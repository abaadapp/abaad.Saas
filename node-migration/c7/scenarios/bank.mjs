// C7 — كشفُ البنك: الاستيرادُ (CSV وXLSX) والمطابقةُ والحذف
import { deflateRawSync, crc32 } from 'node:zlib'
const v = { b1: `select id from bank_accounts where label = 'بنك مسقط — جارٍ'`, b2: `select id from bank_accounts where bank_name = 'NBO'`, bx: `select id from bank_accounts where business_id = 2` }
const S = (name, ...steps) => ({ name: 'bank/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` })
const file = (text, name = 'k.csv') => ({ statement: { name, base64: (Buffer.isBuffer(text) ? text : Buffer.from(text)).toString('base64') } })
const up = (text, body = {}, name) => ({ method: 'POST', path: '/admin/bank/import', body, files: file(text, name), referer: '/admin/finance/statement' })
const post = (path, body = {}) => ({ method: 'POST', path, body, referer: '/admin/finance/statement' })
const H = 'التاريخ,البيان,المرجع,المبلغ\n'
/** مصنّفُ XLSX أدنى: سلاسلُ مشتركة وتاريخٌ رقمٌ ومعادلةٌ بقيمةٍ محفوظة */
function xlsx(rows) {
  const strings = [], cell = (x, r, c) => { const at = 'ABCDEFG'[c] + (r + 1); if (x === null) return ''; if (typeof x === 'number') return `<c r="${at}"><v>${x}</v></c>`; if (typeof x === 'object') return `<c r="${at}"><f>${x.f}</f><v>${x.v}</v></c>`; strings.push(x); return `<c r="${at}" t="s"><v>${strings.length - 1}</v></c>` }
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((x, c) => cell(x, i, c)).join('')}</row>`).join('')}</sheetData></worksheet>`
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg = 'http://schemas.openxmlformats.org/package/2006/'
  const parts = {
    '[Content_Types].xml': `<?xml version="1.0"?><Types xmlns="${pkg}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0"?><Relationships xmlns="${pkg}relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets><sheet name="s" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0"?><Relationships xmlns="${pkg}relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': sheet,
    'xl/sharedStrings.xml': `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${strings.map((s) => `<si><t xml:space="preserve">${s}</t></si>`).join('')}</sst>`,
  }
  const out = [], dir = []; let at = 0
  for (const [name, text] of Object.entries(parts)) {
    const raw = Buffer.from(text), z = deflateRawSync(raw), n = Buffer.from(name), h = Buffer.alloc(26)
    h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(8, 4); h.writeUInt32LE(crc32(raw), 10); h.writeUInt32LE(z.length, 14); h.writeUInt32LE(raw.length, 18); h.writeUInt16LE(n.length, 22)
    out.push(Buffer.from('504b0304', 'hex'), h, n, z)
    const o = Buffer.alloc(14); o.writeUInt32LE(at, 10); dir.push(Buffer.from('504b01021400', 'hex'), h, o, n); at += 30 + n.length + z.length
  }
  const d = Buffer.concat(dir), end = Buffer.alloc(18); end.writeUInt16LE(Object.keys(parts).length, 4); end.writeUInt16LE(Object.keys(parts).length, 6); end.writeUInt32LE(d.length, 8); end.writeUInt32LE(at, 12)
  return Buffer.concat([...out, d, Buffer.from('504b0506', 'hex'), end])
}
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
  M('حركةٌ-بلا-تاريخ', [`update bank_accounts set opening_date = null where id = 1`], trx([931, IN, 71, null]), lines([931, '2026-12-10', 71])),
  ...[['مدينٌ-وحده', 'التاريخ,مدين\n2026-12-05,3\n'], ['دائنٌ-وحده', 'التاريخ,دائن\n2026-12-05,3\n'], ['تاريخٌ-وحده', 'التاريخ,البيان\n2026-12-05,3\n'], ['مبلغٌ-بلا-تاريخ', 'البيان,المبلغ\nx,3\n']].map(([n, t]) => S('استيراد/أعمدة-' + n, up(t))),
  S('استيراد/مطابقة-وتكرار', up(H + '2026-10-06,إيداع المالك,R1,650.500\n2026-12-02,سحب آخر,N1,-150.005\n2026-12-02,سحب آخر,N1,-150.005\n2026-11-16,تحويل,N2,"400.000"\n', { bank_account_id: '{{b1}}' })),
  S('استيراد/مدين-ودائن', up('Date;Details;Reference;Debit;Credit\n2026-10-05;x;1;;650.5\n2026-11-03;y;2;120;\n2026-11-04;z;3;;\nلا;w;4;1;\n;w;5;1;\n', { bank_account_id: '{{b1}}' })),
  S('استيراد/ترميز-1256', up(cp1256(H + '2026-12-05,رسوم خدمة,Z,-1.500\r\n'))),
  S('استيراد/إكسل', up(xlsx([['التاريخ', 'البيان', 'المرجع', 'المبلغ'], [46301, 'رقم تاريخ', 'X1', -7.25], ['2026-12-06', 'نصّ', 'X2', { f: '1+2', v: 3 }], ['2026-12-07', 'بلا مبلغ', null, null]]), { bank_account_id: '{{b2}}' }, 'k.xlsx')),
  S('استيراد/حساب-متجر-آخر-يعود-للرئيسيّ', up(H + '2026-12-05,a,b,1\n', { bank_account_id: '{{bx}}' })),
  S('استيراد/بلا-أعمدة', up('a,b\n1,2\n')), S('استيراد/بلا-صفوف', up(H)),
  S('استيراد/امتداد-مرفوض', up(H + '2026-12-05,a,b,1\n', {}, 'k.txt')), S('استيراد/بلا-ملفّ', post('/admin/bank/import')),
  as('admin_e', S('استيراد/بلا-حساب', up(H + '2026-12-05,a,b,1\n'))),
  as('sales_a', S('استيراد/بلا-إذن', up(H + '2026-12-05,a,b,1\n'))),
  as('accountant_a', S('استيراد/محاسب', up(H + '2026-12-05,a,b,1\n'))),
  S('مطابقة', post('/admin/bank/rematch', { bank_account_id: '{{b1}}' })), S('مطابقة/حسابٌ-ثانٍ', post('/admin/bank/rematch', { bank_account_id: '{{b2}}' })),
  as('admin_e', S('مطابقة/بلا-حساب', post('/admin/bank/rematch'))), as('sales_a', S('مطابقة/بلا-إذن', post('/admin/bank/rematch'))),
  S('حذف', { ...post('/admin/bank/clear', { bank_account_id: '{{b1}}' }), method: 'DELETE' }), S('حذف/حسابٌ-ثانٍ', { ...post('/admin/bank/clear', { bank_account_id: '{{b2}}' }), method: 'DELETE' }),
  as('admin_e', S('حذف/بلا-حساب', { ...post('/admin/bank/clear'), method: 'DELETE' })), as('sales_a', S('حذف/بلا-إذن', { ...post('/admin/bank/clear'), method: 'DELETE' })),
]
