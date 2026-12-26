// C14 — الاستيراد: رفعٌ ومعاينةٌ وإعادةُ مطابقةٍ وتطبيقٌ وتراجع
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT } from '../lib.mjs'
import { xlsx, zip } from '../../c11/samples.mjs'
import { ods, xls, xml2003 } from '../../c11/samples_formats.mjs'
import { book as sheets } from '../../c11/samples_limits.mjs'

export default function ({ id, add, get, post, P, en }) {
  const I = `${P}/import`
  const file = (text, name = 'منتجات.csv') => ({ bytes: Buffer.isBuffer(text) ? text : Buffer.from(text), type: 'text/csv', name })
  const upload = (text, more = {}, name) => ({ method: 'POST', path: I, multipart: { file: file(text, name), ...more } })
  const preview = get(`${I}/preview`), confirm = post(`${I}/confirm`), undo = post(`${I}/undo`)
  const HEAD = 'الاسم,القسم,SKU,الباركود,السعر,التكلفة,الكمية,حد التنبيه,الضريبة %,الخصم %,الحالة,مرتبط بالمخزون,نقطة البيع,المتجر الإلكتروني'
  const FULL = [HEAD,
    'صنف جديد,هدايا,N-1,111222,4.5,1.25,10,3,5,2.5,مفعّل,نعم,نعم,لا',
    'صنف بقسمٍ جديد,قسم من الملفّ,N-2,,"1,250.75",٠,٧,,,,معطّل,نعم,لا,نعم',
    'خدمة,قسم من الملفّ,N-3,,3,9,50,,,,,لا,,',
    `وردة محدَّثة,,C14-rose,,6,2.5,15,,,,,,,`,
    'شريط,,,,0.4,,,,,,,,,', // يُعرف باسمه
    'x,,,C14B-bouquet,,,,,,,,,,', // سعرٌ فارغ
    ',,,,1,,,,,,,,,', 'سالب,,,,-1,,,,,,,,,', 'مكرّر,,N-1,,1,,,,,,,,,', 'مكرّر باركود,,,111222,1,,,,,,,,,', 'نصّ,,,,مجّانًا,,,,,,,,,'].join('\n')
  add('import/كامل', 'admin_a', [upload(FULL), preview, confirm])
  add('import/كامل ثمّ تراجع', 'admin_a', [upload(FULL), confirm, undo, undo])
  add('import/معاينةٌ بالإنجليزيّة', 'admin_a', [upload(FULL, { prices_include_tax: '1' }), preview], { before: [en, "insert into settings (business_id, key, value) values (1, 'vat_rate', '10')"] })
  add('import/بلا تكلفةٍ لا قيد', 'admin_a', [upload('name,price,qty\na,1,5\nb,2,0\n'), confirm])
  add('import/بلا ترويسة', 'admin_a', [upload('وردة بيضاء,هدايا,W-1,,5,1,3\nوردة حمراء,,C14-rose,,5,2,12\n'), preview, confirm])
  add('import/كمّيّةٌ بلا صلاحيّة', 'p_noadjust', [upload('name,sku,price,qty\nوردة,C14-rose,5,99\n'), preview, confirm])
  add('import/كمّيّةٌ لا تتغيّر بلا صلاحيّة', 'p_noadjust', [upload('name,sku,price,qty\nوردة,C14-rose,5,12\nجديد,Z-1,1,3\n'), confirm])
  add('import/فوق رصيد الفرع', 'admin_a', [upload('name,sku,price,qty\nوردة,C14-rose,5,2\n'), confirm])
  add('import/في فرعٍ مختار', 'admin_a', [upload('name,sku,price,qty\nوردة,C14-rose,5,10\nجديد,Z-1,1,3\n', { branch_id: String(id.b2) }), preview, confirm, undo])
  add('import/فرعُ الجار يُهمل', 'admin_a', [upload('name,price,qty\nجديد,1,3\n', { branch_id: '3' }), preview])
  add('import/صنفٌ لم يُوزَّع', 'admin_a', [upload('name,price,qty,cost\nصنف لم يُوزَّع,5,12,2\n'), confirm, undo])
  add('import/خدمةٌ لا كمّيّةَ لها', 'admin_a', [upload('name,price,qty\nخدمة تغليف,9,12\n'), confirm, undo])
  add('import/قطعةُ بوتيك', 'admin_a', [upload('name,sku,price,qty\nقطعة,C14-piece,9.999,4\n'), confirm, undo])
  const branches = `name,sku,price,cost,فرع الرئيسي — متجر أ (تجريبي),فرع الثاني — متجر أ (تجريبي)\nوردة,C14-rose,5,2,9,1\nجديد,Z-9,3,1.5,4,\n`
  add('import/أعمدةُ الفروع', 'admin_a', [upload(branches, { branch_mode: 'columns' }), preview, confirm, undo])
  add('import/أعمدةُ الفروع تُصحّح المجموع', 'admin_a', [upload('sku,name,price,فرع الرئيسي — متجر أ (تجريبي)\nC14-rose,وردة حمراء,5,9\n', { branch_mode: 'columns' }), confirm, undo])
  add('import/كمّيّةٌ لما لا يُعدّ', 'admin_a', [upload(branches.replace('C14-rose', 'C14-service'), { branch_mode: 'columns' }), confirm, undo])
  add('import/أعمدةُ الفروع مطفأة', 'admin_a', [upload(branches, { branch_mode: 'single' }), preview])
  add('import/شاملُ الضريبة', 'admin_a', [upload('name,price,tax\nأ,10.5,5\nب,11,\n', { prices_include_tax: '1' }), preview, confirm])
  add('import/دفاترُ مقفلة', 'admin_a', [upload('name,price,qty,cost\nجديد,1,3,1\n'), confirm], { before: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2030-01-01')" })
  add('import/فوق حدّ الباقة', 'admin_a', [upload('name,price\nجديد,1\n'), confirm], { before: ['update plans set max_products = 5', en] })
  add('import/بلا ملفٍّ في الجلسة', 'admin_a', [preview, confirm, post(`${I}/remap`, { mapping: { name: 0 } })])
  add('import/ملفٌّ لغيره', 'admin_a', [preview], { session: { product_import: { business_id: 2, user_id: 3, all: [['x']] } } })
  add('import/إلغاء', 'admin_a', [upload('name,price\nجديد,1\n'), post(`${I}/cancel`), preview])
  const remap = (o) => post(`${I}/remap`, o)
  add('import/إعادةُ مطابقة', 'admin_a', [upload('أ;ب;ج\nوردة;٣٫٥;S-7\n'), preview, remap({ mapping: { name: 0, price: '1', sku: 2, cost: 9, quantity: -1, tax: '' }, prices_include_tax: 1, branch_mode: 'columns' }), preview, confirm])
  add('import/إعادةٌ تبدّل الترويسة', 'admin_a', [upload('name,price\nجديد,1\n'), remap({ mapping: { name: 1, price: 0 }, has_header: false }), preview])
  add('import/إعادةٌ بخطأ', 'admin_a', [upload('name,price\nجديد,1\n'), remap({ mapping: 'x', branch_mode: 'y', has_header: 'z' })])
  add('import/بلا عمود سعر', 'admin_a', [upload('name,sku\nجديد,1\n'), preview, confirm])
  add('import/امتدادٌ مرفوض', 'admin_a', upload('name,price\n', {}, 'x.txt'))
  add('import/فارغ', 'admin_a', upload(' , \n,,\n'), { before: en })
  add('import/تالف', 'admin_a', upload(Buffer.from([0, 1, 2, 3, 4, 5]), {}, 'x.xlsx'))
  add('import/بلا ملفّ', 'admin_a', post(I, {}))
  add('import/ترويسةٌ فيها رقم', 'admin_a', [upload('name,price,5\nأ,6,1\n'), preview, confirm])
  add('import/بلوغُ حدّ الباقة تمامًا', 'admin_a', [upload('name,price\nجديد,1\n'), confirm], { before: 'update plans set max_products = (select count(*) from products where business_id = 1 and deleted_at is null)' })
  add('import/بلا ملفٍّ بالإنجليزيّة', 'admin_a', post(I, { branch_id: 'x', branch_mode: 'x', prices_include_tax: 'x' }), { before: en })
  add('import/بلا صلاحيّة', 'p_none', upload('name,price\nجديد,1\n'))
  add('import/أرقامٌ طويلة وصيغٌ مختلطة', 'admin_a', [upload('name,barcode,price\nأ,9999999999999999,1e2\nب,00123,"٢٬٥"\nج,6281234567890,.5\nد,TRUE,1.10\n'), preview, confirm])
  add('import/ملفٌّ طويل يُقصّ', 'admin_a', [upload('name,price\n' + Array.from({ length: 2005 }, (_, i) => `ص${i},1\n`).join('')), preview])
  const book = resolve(OUT, 'sheets/02507.xlsx')
  add('import/مصنّفٌ بأوراق', 'admin_a', [upload(existsSync(book) ? readFileSync(book) : 'x', {}, 'Book.XLSX'), preview])
  // ── حدودُ القراءة والصيغ (‎#476‎) ──
  const f = (formula, v, t = '') => ({ raw: `<c r="@"${t}><f>${formula}</f>${v === null ? '' : `<v>${v}</v>`}</c>` })
  add('import/صيغٌ في CSV نصوصُها', 'admin_a', [upload('name,sku,price\n=1+2,"=HYPERLINK(""http://x.test"",""y"")",1\n=cmd|x!A1,F-2,=2*3\n'), preview, confirm])
  add('import/صيغٌ في XLSX', 'admin_a', [upload(xlsx([['name', 'sku', 'price'], ['محفوظة', 'F-1', f('1+1', 7.5)], ['بلا نتيجة', 'F-2', f('A1*2', null)], [f('UPPER(&quot;a&quot;)', 'AB', ' t="str"'), 'F-3', 4], [f('B2&amp;&quot;x&quot;', null), 'F-4', 5]]), {}, 'صيغ.xlsx'), preview, confirm])
  add('import/صيغٌ في XLS', 'admin_a', [upload(xls([[['name', 'sku', 'price'], ['محفوظة', 'F-1', { f: '1+1', v: 7.5 }], [{ f: 'x', v: 'نصٌّ' }, 'F-2', 3]]]), {}, 'صيغ.xls'), preview, confirm])
  const long = (n) => Buffer.from('name,price\n' + 'x,1\n'.repeat(n)), across = (n) => Buffer.from(Array.from({ length: n }, (_, i) => (i ? `c${i}` : 'name')).join(',') + '\nx,1\n')
  for (const [name, before] of [['', []], [' بالإنجليزيّة', en]]) {
    add(`import/فوق ٥٠ ألف صفّ${name}`, 'admin_a', [upload(long(50000)), preview], { before })
    add(`import/فوق مئة عمود${name}`, 'admin_a', [upload(across(101)), preview], { before })
    add(`import/أرشيفٌ يتمدّد${name}`, 'admin_a', [upload(zip([['xl/a.xml', Buffer.alloc(201 * 1024 * 1024)]]), {}, 'x.xlsx'), preview], { before })
  }
  add('import/خمسون ألف صفٍّ تمامًا', 'admin_a', [upload(long(49999)), preview])
  add('import/مئةُ عمودٍ تمامًا', 'admin_a', [upload(across(100)), preview])
  add('import/صفٌّ بعيد في ورقةٍ أخرى', 'admin_a', upload(sheets(['<row><c r="A1"><v>1</v></c></row>', '<row r="50001"><c r="A50001"><v>1</v></c></row>']), {}, 'x.xlsx'))
  const width = (cols) => zip([['_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'], ['xl/workbook.xml', '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="S" sheetId="1" r:id="a"/></sheets></workbook>'], ['xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="a" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${cols}</cols><sheetData>${Array.from({ length: 21 }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}" t="inlineStr"><is><t>${i ? 'ص' + i : 'name'}</t></is></c></row>`).join('')}</sheetData></worksheet>`]])
  add('import/عرضُ أعمدةٍ بعد المئة يردّ الملفّ', 'admin_a', upload(width('<col min="1" max="150" width="12"/>'), {}, 'x.xlsx'))
  add('import/عرضُ الأعمدة إلى آخرها', 'admin_a', [upload(width('<col min="3" max="16384" width="12"/>'), {}, 'x.xlsx'), preview])
  add('import/أوبن أوفيس باسم xlsx', 'admin_a', [upload(ods(['<table:table-row><table:table-cell office:value-type="string"><text:p>name</text:p></table:table-cell></table:table-row>']), {}, 'x.xlsx'), preview])
  add('import/XML 2003 باسم xls', 'admin_a', [upload(xml2003('<Row><Cell><Data ss:Type="String">name</Data></Cell><Cell><Data ss:Type="String">price</Data></Cell></Row><Row><Cell><Data ss:Type="String">أ</Data></Cell><Cell><Data ss:Type="Number">2.5</Data></Cell></Row>'), {}, 'x.xls'), preview])
  add('import/HTML باسم xls يُقرأ نصًّا', 'admin_a', upload('<html><body><table><tr><td>name</td></tr></table></body></html>', {}, 'x.xls'))
  add('import/SYLK باسم xls يُردّ', 'admin_a', upload('ID;PWXL;N;E\nC;Y1;X1;K"name"\nE\n', {}, 'x.xls'))
  // ── التراجع ──
  const old = (payload, extra = '') => `insert into import_batches (business_id, user_id, file, added, updated, payload, undone_at) values (1, 3, 'قديم.csv', 1, 1, '${JSON.stringify(payload)}', ${extra || 'null'})`
  add('undo/تراجعان متزامنان', 'admin_a', [upload(branches, { branch_mode: 'columns' }), confirm, { parallel: [undo, undo] }], { anyOrder: true })
  add('undo/صار خدمةً بعده', 'admin_a', [upload(branches, { branch_mode: 'columns' }), confirm, { ...undo, sql: "update products set tracks_stock = false where sku in ('C14-rose', 'Z-9')" }])
  add('undo/لا شيء', 'admin_a', undo)
  add('undo/أُلغي من قبل', 'admin_a', undo, { before: [old({}, 'now()'), en] })
  add('undo/كمّيّةٌ بلا صلاحيّة', 'p_noadjust', undo, { before: old({ updated: [{ id: id.rose, before: { name: 'x' }, moved: 2, deltas: {} }] }) })
  add('undo/دفعةٌ قديمة بلا حركاتها', 'admin_a', undo, { before: old({ updated: [{ id: id.rose, before: { name: 'x' }, moved: 2, deltas: { [id.b1]: 2 } }] }) })
  add('undo/دفعةٌ قديمة بلا كمّيّات', 'admin_a', undo, { before: old({ updated: [{ id: id.rose, before: { name: 'اسمٌ سابق', price: '1.000', active: false, quantity: 3 }, moved: 0, deltas: [] }, { id: 999999, before: {} }], created: [id.other, id.empty], created_categories: [id.c3, id.c1] }) })
  add('undo/ما بيع يبقى', 'admin_a', [upload(FULL), confirm, undo], { before: "create function c14_sell() returns trigger language plpgsql as $$ begin if new.sku in ('N-1', 'N-2') then insert into order_items (order_id, product_id, name, price, quantity, total) values (7100, new.id, 'x', 1, 1, 1); end if; return null; end $$; create trigger c14_sell after insert on products for each row execute function c14_sell(); insert into orders (id, business_id, number, total, subtotal, status) values (7100, 1, 'C14-X', 1, 1, 'مكتمل')", after: 'drop trigger c14_sell on products; drop function c14_sell()' })
  add('undo/ما تحرّك بعده يبقى', 'admin_a', [upload('name,sku,price,qty,cost\nجديد,Z-1,1,3,1\n'), confirm, { ...undo, sql: "insert into inventory_movements (business_id, product_id, product_name, type, quantity) select 1, id, 'x', 'بيع', '-1' from products where sku = 'Z-1'" }], { before: en })
  add('undo/دفاترُ أُقفلت بعده', 'admin_a', [upload('name,sku,price,qty,cost\nجديد,Z-1,1,3,1\n'), confirm, { ...undo, sql: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2030-01-01')" }])
}
