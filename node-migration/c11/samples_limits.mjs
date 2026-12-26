// C11 — حدودُ الاستيراد وصيغُه بعد إصلاح ‎#476‎: خلايا خارج 50,000 صفٍّ و100 عمود، وأرشيفٌ يتمدّد، وصيغٌ تعود قيمتَها المحفوظة أو نصَّها
import { deflateRawSync } from 'node:zlib'
import { xlsx, zip } from './samples.mjs'
import { ods, xls, xml2003 } from './samples_formats.mjs'
const b8 = (...v) => Buffer.from(v), u16 = (...v) => { const b = Buffer.alloc(2 * v.length); v.forEach((x, i) => b.writeUInt16LE(x & 0xffff, 2 * i)); return b }, f64 = (n) => { const b = Buffer.alloc(8); b.writeDoubleLE(n); return b }
const name = (n) => (n > 26 ? name(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26)), times = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org'
/** مصنّفٌ بأوراقه كما تُكتب: نصُّ sheetData لكلّ ورقة */
export const book = (sheets, before = '') => zip([['[Content_Types].xml', `${X}<Types xmlns="${M}/package/2006/content-types"/>`], ['_rels/.rels', `${X}<Relationships xmlns="${M}/package/2006/relationships"><Relationship Id="r1" Type="${M}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ['xl/workbook.xml', `${X}<workbook xmlns="${M}/spreadsheetml/2006/main" xmlns:r="${M}/officeDocument/2006/relationships"><sheets>${sheets.map((_, i) => `<sheet name="S${i}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${M}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${M}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`],
  ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, `${X}<worksheet xmlns="${M}/spreadsheetml/2006/main">${before}<sheetData>${s}</sheetData></worksheet>`])])
const c = (r, v, extra = '') => `<c r="${r}"${extra}>${v === null ? '' : `<v>${v}</v>`}</c>`, row = (...cells) => `<row>${cells.join('')}</row>`
/** خلايا بعيدة: `n` منها من عنوانٍ يبدأ به */
const far = (n, v, at = (i) => 'A' + (50001 + i)) => row(...times(n, (i) => c(at(i), v)))

export function limits() {
  const one = row(c('A1', 1)), str = (r, t) => `<c r="${r}" t="inlineStr"><is><t xml:space="preserve">${t}</t></is></c>`, wide = (n) => times(n, (i) => 'c' + i).join(',')
  const oc = (v, extra = '') => `<table:table-cell office:value-type="string"${extra}><text:p>${v}</text:p></table:table-cell>`, or = (inner, extra = '') => `<table:table-row${extra}>${inner}</table:table-row>`, blank = (n) => `<table:table-cell table:number-columns-repeated="${n}"/>`
  const xc = (v, extra = '') => `<Cell${extra}><Data ss:Type="String">${v}</Data></Cell>`
  return [
    // ما بعد الألف لا يُحمَّل فلا يُقرأ خطؤه، وصيغةٌ كُتب فوقها، وعناوينُ خارج الورقة، وقيمةٌ فارغة
    // خليّةُ خطأٍ بلا نصّ، وبنصٍّ، وعددٌ من 15 خانةً نصفُه تامّ (كتابتُه بدقّة 14)
    book([row('<c r="A1" t="e"/>', '<c r="B1" t="e"><v></v></c>', '<c r="C1" t="e"><v>#N/A</v></c>', c('D1', '100000000000125.0'), c('E1', '100000000000115.0'), c('F1', '-123456789012345.0'), c('G1', '100000000000000.0'), c('H1', '-1e14'), c('I1', '99999999999999.0'))]),
    ...['e', 'str', 'b', 'n', 'x', 'd'].map((t) => book([row(c('A1', 'قبل', ' t="str"'), `<c r="B1" t="${t}"/>`, c('C1', 'بعد', ' t="str"'))])),
    ...['x', 'd', 'f', 'null', 'E', 'N', 'STR'].flatMap((t) => ['1', '2026-12-20', '2026-12-20T10:30:00', '1900-02-01', 'نصّ', ...(t === 'd' ? [] : ['']), null].map((v) => book([row(c('A1', 'قبل', ' t="str"'), c('B1', v, ` t="${t}"`))]))), ...['x', 'd', 'e', 'str'].map((t) => book([row(c('A1', 1), `<c r="B1" t="${t}"><f>1+1</f></c>`)])),
    book([far(1001, null) + row(c('A60000', 'zz', ' t="n"'))]), book([far(999, null) + row(c('A60000', 'zz', ' t="n"'))]), ods([or(oc('a') + blank(1300) + '<table:table-cell office:value-type="nope"><text:p>x</text:p></table:table-cell>')]),
    book([row(c('A1', 1)), row('<c r="B3"><f>1+1</f><v>2</v></c>') + row(c('B3', 5))]), book([row(c('A1', 1)), row('<c r="B3"><f>1+1</f><v>2</v></c>', '<c r="C3"><f>1+1</f></c>') + row(c('B3', 5))]),
    ...['A1048576', 'A1048577', 'XFD1', 'XFE1', 'A0'].flatMap((r) => [book([row(c(r, 1))]), book([row(c('A1', 1), c(r, null))])]), ...['', ' t="n"', ' t="str"'].map((t) => book([row(c('A1', '', t), c('B1', 5))])),
    // وصفُ الأعمدة: كلُّ مصنّفٍ عاديٍّ يحمله، ويمدّ عرضَ الجدول ويُسأل عنه المرشّح
    ...['min="1" max="4" width="15" customWidth="1"', 'min="1" max="4"', 'min="3" max="3" hidden="1"', 'min="3" max="3" hidden="0"', 'min="5" max="5" collapsed="1"', ...['true', 'TRUE', 'True', 'on', 'no', '2', '0.0', ''].map((v) => `min="3" max="3" hidden="${v}"`), 'min="4" max="4" outlineLevel="1"', 'min="4" max="4" outlineLevel="0"', 'min="2" max="16384" width="9"', 'min="1" max="16384"', 'min="4" max="100" width="9"', 'min="4" max="101" width="9"', 'min="101" max="1100" width="9"', 'min="101" max="1101" width="9"', 'min="101" max="1102" width="9"', 'min="90" max="16383" width="9"', 'min="3" max="3" style="1"', 'min="1" max="1" width="9"/><col min="6" max="7" width="9"'].flatMap((x) => [[row(c('A1', 1), c('B1', 2))], [row(c('A1', 1)) + row(c('A2', 2)) + row(c('A3', 2))], [''], [row(c('A1', 1)), row(c('A1', 'q', ' t="str"'))]].map((b) => book(b, `<cols><col ${x}/></cols>`))), book([row(c('A1', 1))], '<cols/>'),
    ...[1, 50000, 50001].map((r) => book([`<row r="${r}">${c('A' + r, 1)}</row>`], '<cols><col min="95" max="104" width="9"/></cols>')), book([row(c('A60000', 1)) + `<row r="60001">${c('A60001', 1)}</row>`], '<cols><col min="95" max="104" width="9"/></cols>'),
    // عند الحدّ نفسه: عددُ ما يُسأل عنه المرشّح ألفٌ أو يزيد واحدًا، والصفُّ 50,000 وما بعده، وصفوفٌ بلا أرقام
    ...[[999, 1], [1000, 1], [1001, 1]].flatMap(([n]) => [[50000], [50001], [50001, null], [50000, null], [1, 50001], [2, null]].map((rows) => book([rows.map((r) => `<row${r === null ? '' : ` r="${r}"`}/>`).join('')], `<cols><col min="1" max="${n}"/></cols>`))), ...[499, 500, 501].flatMap((n) => [[1, null], [50001, null], [60000, 60000], [50001, 1]].flatMap((rows) => [[1, n], [101, 100 + n]].map(([x, y]) => book([rows.map((r) => `<row${r === null ? '' : ` r="${r}"`}/>`).join('')], `<cols><col min="${x}" max="${y}"/></cols>`)))),
    ...[[100, 1099], [100, 1100], [100, 1101], [101, 1100], [101, 1101], [15384, 16383], [15383, 16383], [16380, 16385], [16380, 16384], [16385, 16385], [16385, 16390], [15000, 16385]].flatMap(([x, y]) => ['', ' width="9"'].map((w) => book([row(c('A1', 1))], `<cols><col min="${x}" max="${y}"${w}/></cols>`))),
    ...[15, 16, 17].map((n) => book(['<row r="50000"/>' + '<row/>'.repeat(n)], '<cols><col min="1" max="60"/></cols>')),
    // صيغةٌ بعنوانٍ يبدأ صفُّه بصفر تنشّط ورقتَها، وما كُتب فوقها يمحوها
    ...[['<c r="B01"><f>1+1</f><v>2</v></c>'], ['<c r="B01"><f>1+1</f><v>2</v></c>', '<c r="B01"><v>3</v></c>'], ['<c r="B01"><f>1+1</f><v>2</v></c>', '<c r="B001"><v>3</v></c>'], ['<c r="B1"><f>1+1</f><v>2</v></c>', '<c r="B01"><v>3</v></c>'], ['<c r="B01"><f>1+1</f><v>2</v></c>', '<c r="B1"><v>3</v></c>'], ['<c r="B01"><v>3</v></c>'], ['<c r="B01"><v>3</v></c>', '<c r="B1"><f>1+1</f><v>2</v></c>'], ['<c r="A0"><f>1+1</f><v>2</v></c>'], ['<c r="A0" t="str"><v></v></c>'], ['<c r="C2"><v>4</v></c>', '<c r="C02"><f>1</f><v>3</v></c>', '<c r="C2"><f>1</f><v>3</v></c>', '<c r="C02"><v>3</v></c>'], ['<c r="C2"><f>1</f><v>4</v></c>', '<c r="C02"><v>3</v></c>', '<c r="C2"><v>4</v></c>']].map((x) => book([row(c('A1', 1)), row(c('A1', 'ثانية', ' t="str"'), ...x)])),
    // عناوينُ لا يكتبها إكسل ويقبلها القارئ أو يتخطّاها (رصدها C14 في قارئ الأصناف)
    ...['B01', 'B001', '$B1', 'B$1', '$B$1', 'b1', 'A0', 'B0', 'B$0', 'B$01', 'D01', 'B01000', 'AAAA1', 'B12345678', '0', '1', 'B', ''].flatMap((r) => ['<v>7</v>', '<f>1+1</f><v>7</v>', '<f>1+1</f>', '<f>1+1</f><v></v>'].flatMap((x) => [book([row(c('A1', 1), `<c r="${r}">${x}</c>`)]), book([row(c('A1', 1), c('B1', 5), `<c r="${r}">${x}</c>`, c('C1', 6))]), book([row(c('A1', 1), `<c r="${r}">${x}</c>`, c('B1', 5))])])),
    ...[[50000, 1001], [50001, 1000], [50001, 1001], [50002, 1000]].map(([from, n]) => xml2003(times(n, (i) => `<Row ss:Index="${from + i}"><Cell/></Row>`).join(''))), ...[1099, 1100, 1101].map((n) => xml2003(`<Row>${'<Cell/>'.repeat(n)}</Row>`)),

    // XML 2003 وODS: نصُّ الصيغة حيث لا نتيجة، وآخرُ صفٍّ في الورقة، ودمجٌ بلا قيمة
    ...['of:=[.A1]&amp;&quot;[.x]:.y&quot;&amp;[.B1:.C2]', '=RC[-1]&amp;&quot;RC[1]&quot;', 'of:=1', '=R1C1:R[2]C', '=SUM(R[-9]C)', 'x', '=r2c3'].map((v) => xml2003(`<Row><Cell ss:Index="3" ss:Formula="${v}"><Data ss:Type="String"></Data></Cell></Row>`)),
    ...[1048575, 1048576, 1048577].map((n) => xml2003(`<Row><Cell><Data ss:Type="String">أ</Data></Cell></Row><Row ss:Index="${n}"><Cell><Data ss:Type="String">ب</Data></Cell></Row>`)),
    ...['<Cell ss:MergeAcross="1"/>', '<Cell ss:Index="5" ss:MergeDown="1"/>', '<Cell ss:Index="5"/>', '<Cell ss:Index="100" ss:MergeAcross="1"/>', '<Cell ss:Index="101" ss:MergeAcross="1"/>'].map((x) => xml2003(`<Row>${x}</Row>`)),
    ...["of:=['a.b'.A1]&amp;&quot;x;[.y]&quot;", "of:=['a.b'.A1:.B2];[.C1]", 'of:=[$Sheet1.A1]+[.$B$2]', "of:='a.b'&amp;[.A1]", "of:=1.5*[.A1]", 'oooc:=[.A1:.B2]', '=1;2', "of:=['it''s.x'.A1]", 'of:=IF([.A1]&gt;1;&quot;(;&quot;;{1;2|3;4});5', 'of:={1;&quot;{;&quot;;2|3};(1;2', 'of:=FLOOR([.A1];2)+COM.MICROSOFT.FLOOR(1;2)+ceiling (1)+XFLOOR(1)', '=a);b(c;d', 'of:={1;2};3|4', 'of:=com.microsoft.concat($$name;1)'].map((v) => ods([`<table:table-row><table:table-cell table:formula="${v}"/><table:table-cell table:formula="${v}" office:value-type="string"><text:p>م</text:p></table:table-cell></table:table-row>`])),

    // CSV: الصفُّ الأخير وما بعده، والأسطرُ الفارغةُ بعده تُعدّ
    ...[49999, 50000, 50001].map((n) => Buffer.from('a\n'.repeat(n))), ...[999, 1000, 1001].map((n) => Buffer.from('a\n'.repeat(50000) + '\n'.repeat(n))), Buffer.from('a\n'.repeat(50000) + '\n\n " "\n'), Buffer.from('a\n'.repeat(50000) + ' \n'), Buffer.from('a\n'.repeat(50000) + ',\n,b\n'), Buffer.from('a\n'.repeat(50000) + ',,,,\n'.repeat(1500)), Buffer.from('a\n'.repeat(50000) + 'FALSE\n'),
    ...[99, 100, 101, 1100, 1101].map((n) => Buffer.from(wide(n) + '\n1,2\n')), Buffer.from(','.repeat(100) + 'x\n'), Buffer.from(','.repeat(100) + ' \n'), Buffer.from(','.repeat(5000) + '\n'), Buffer.from('x' + ',FALSE'.repeat(1100) + '\n'),
    // XLSX: الفارغةُ تُعدّ، والمملوءةُ تردّ، ولو كانت في ورقةٍ أخرى
    book([one + far(1, 5)]), book([one + far(1, null)]), ...[1000, 1001].map((n) => book([one + far(n, null)])), book([one + row(str('A50001', ' '))]), book([one + row(str('CV1', 'x'))]), book([one + row(str('CW1', 'x'))]), book([one + row(c('CW1', null))]), book([one, far(1, 5)]), book([one, far(1001, null)]), book([one, far(600, null), far(600, null)]), book([one, row(c('CW2', 0, ' t="b"'))]), book([one, row(c('CW2', 1, ' t="b"'))]), book([one + row(c('CW1', '1x', ' t="n"'))]), book([one, '<row><c r="A1" t="s"><v>5</v></c></row>']), book([one + `<row><c r="CW1"><f>1+1</f></c></row>`]),
    // ODS: ما يكرّره LibreOffice في آخر كلّ صفّ
    ods([or(oc('a') + blank(16383))]), ods([or(oc('a') + blank(99))]), ods([or(oc('a') + blank(100))]), ...[1, 2, 3].map((n) => ods([or(oc('a') + blank(500)).repeat(n)])), ods([or(oc('a')) + or(blank(16384), ' table:number-rows-repeated="1048575"')]), ods([or(oc('a')) + or(blank(1), ' table:number-rows-repeated="60000"') + or(oc('b'))]), ods([or(oc('a')) + or(blank(1), ' table:number-rows-repeated="60000"') + or(blank(1))]), ods([or(oc('a', ' table:number-columns-repeated="101"'))]), ods([or(blank(100) + oc('a'))]), ods([or(blank(100) + '<table:table-cell/>' + oc('a'))]), ods([or(oc('a')), or(blank(100) + oc('b'))]), ods([or(blank(100) + '<table:table-cell office:value-type="nope"><text:p>x</text:p></table:table-cell>')]), ods([or(oc('a'), ' table:number-rows-repeated="50001"')]),
    // XML 2003
    xml2003(`<Row>${xc('a')}</Row><Row ss:Index="50001">${xc('b')}</Row>`), xml2003(`<Row>${xc('a')}${xc('b', ' ss:Index="101"')}</Row>`), xml2003(`<Row>${xc('a')}<Cell ss:Index="101"/></Row>`), xml2003(`<Row>${xc('a')}</Row>`, `<Worksheet ss:Name="B"><Table><Row ss:Index="50001">${xc('b')}</Row></Table></Worksheet>`), ...[1000, 1001].map((n) => xml2003(`<Row>${xc('a')}</Row><Row ss:Index="50001">${'<Cell/>'.repeat(n)}</Row>`)), xml2003(`<Row>${xc('a')}</Row>`, `<Worksheet ss:Name="B"><Table><Row><Cell><Data ss:Type="DateTime">x y z</Data></Cell></Row></Table></Worksheet>`), xml2003(`<Row>${xc('a')}<Cell ss:Index="101" ss:MergeAcross="3"/>${xc('b')}</Row>`),
    // XLS
    ...[49999, 50000].map((r) => xls([[['a']]], { extra: [[0x203, ...u16(r, 0, 0), ...f64(5)]] })), xls([[['a']]], { extra: [[0x203, ...u16(0, 99, 0), ...f64(5)]] }), xls([[['a']]], { extra: [[0x203, ...u16(0, 100, 0), ...f64(5)]] }), xls([[['a']], times(3, () => [...times(100, () => null), 'x'])]), ...[1000, 1001].map((n) => xls([[['a']]], { extra: times(n, (i) => [0x201, ...u16(50000 + i, 0, 0)]) })), xls([[['a']]], { extra: [[0x205, ...u16(50000, 0, 0), 0, 0]] }), xls([[['a']]], { extra: [[0x205, ...u16(50000, 0, 0), 1, 0]] }),
    // أرشيفٌ يعلن أكثر من 200 ميجابايت
    ...[200 * 1024 * 1024, 200 * 1024 * 1024 - 3000, 210 * 1024 * 1024].map((n) => bomb(n)), xlsx([['a', 'b']]),
  ]
}
/** ملفٌّ زائدٌ يعلن الفهرسُ حجمَه `size` ومحتواه صغير */
function bomb(size) {
  const file = Buffer.from(zip([['big.bin', 'x'.repeat(50)], ...[['a.txt', 'y']]])), at = file.indexOf(Buffer.from('PK\x01\x02', 'latin1')), b = Buffer.from(file)
  b.writeUInt32LE(size, at + 24)
  return b
}
void deflateRawSync

/** صيغُ XLSX بنتائجها وبلاها، ومنها المشتركة */
export function xlsxFormulas(r) {
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)]
  const f = (r, body, v, t = '', attrs = '') => `<c r="${r}"${t && ` t="${t}"`}><f${attrs}>${body}</f>${v === undefined ? '' : `<v>${v}</v>`}</c>`
  return [
    ...[['1+1', '2'], ['1+1'], ['1+1', ''], ['A2&amp;"x"', 'نصّ', 'str'], ['IF(A2="","",A2)', '', 'str'], ['IF(A2="","",A2)', undefined, 'str'], ['NA()', '#N/A', 'e'], ['NA()', undefined, 'e'], ['TRUE', '1', 'b'], ['TRUE', '0', 'b'], ['TRUE', undefined, 'b'], ['TRUE', 'true', 'b'], ['1', 'abc'], ['1', '1.50'], ['1', '0'], ['1', ' '], ['1', '0', 'str'], ['_xlfn.CONCAT(A1,_xlws.SORT(B1))'], ['x!A:A'], ['A1&amp;A1'], ['cmd|\'/c calc\'!A1'], ['1', '9'.repeat(20)], ['1', 'x\r\ny', 'str'], ['"&lt;b&gt;"'], ['1+1', '2', 'inlineStr'], ['1+1', '2', 'n'], ['1+1', '2', 'd'], ['', '5'], [' ']].map(([body, v, t]) => book([row(f('A1', body, v, t))])),
    book([row(f('A1', '1', '0', 's'))]), book([`<row><c r="A1" t="e" vm="1"><f>A2</f><v>#VALUE!</v></c><c r="B1" t="e" vm="1"><f>A2</f><v>#N/A</v></c><c r="C1" t="e"><f>A2</f><v>#VALUE!</v></c></row>`]),
    // المشتركة: أوّلُها يحمل النصّ، والباقي ينقله إلى خليّته
    ...['A1+$B$2&amp;"A1"', 'A1:B2', 'AZ1+Z$9', '$A1', 'Sheet2!A1', "'a b'!C3", 'SUM(A:A)', 'LOG10(A1)', 'A1.B2', 'XFD1048576'].map((body) => book([row(f('B2', body, undefined, '', ' t="shared" ref="B2:D9" si="0"'), f('C2', '', undefined, '', ' t="shared" si="0"'), f('AB5', '', undefined, '', ' t="shared" si="0"'), f('D3', '', '7', '', ' t="shared" si="0"'), f('E3', '9', undefined, '', ' t="shared" si="0"'), f('B1', '', undefined, 'str', ' t="SHARED" si="0"'))])),
    // مراجعُ شتّى تُنقل معًا في كلّ اتّجاه: الترتيبُ والتثبيتُ واسمُ الورقة
    ...times(500, () => { const refs = ['A1', 'B1', 'C1', 'AA1', 'A2', 'A11', '$A1', 'A$1', '$A$1', 'B2:C3', '$B2:C$3', 'A1:A1', 'C3:$D$4', 'A:A', 'B:$C', '$A:$B', '1:1', '2:$3', '$1:$2', '11:12', '1:2', '2:3', '3:4', 'A:B', 'B:C', 'C:D', '$a1', '$b$2:$c3', '$a:b', 'Sheet2!A1', 'Sheet2!B:B', 'Sheet2!2:2', "'a b'!B2:C3", '"A1:B2"', '"س"', 'LOG10(B1)', 'x', '5', 'a1', 'b2:c3', 'B1048576', 'XFD1'], at = () => [pick(['A', 'B', 'C', 'D', 'AB']), 1 + int(4)].join(''), body = times(1 + int(5), () => pick(refs)).join(pick(['+', ',', '&amp;', ' '])).replace(/"/g, '&quot;'); return book([row(f(at(), body, undefined, '', ' t="shared" si="0"'), f(at(), '', undefined, '', ' t="shared" si="0"'))]) }),
    ...['A1+A2+A3', 'A1+B1+C1', 'A3+A2+A1', 'C1+B1+A1', '1:2+2:3+3:4', 'A:B+B:C+C:D', 'A1:B2+A2:B3+A3:B4', 'C3+B3+C2+A1', 'B2+C2+D2', 'D2+C2+B2', 'B2+B3+B4'].flatMap((body) => [['B3', 'B2'], ['C3', 'B3'], ['B2', 'B3'], ['B2', 'C2'], ['C3', 'B2'], ['B3', 'C2'], ['C2', 'B3']].map(([a, b]) => book([row(f(a, body, undefined, '', ' t="shared" si="0"'), f(b, '', undefined, '', ' t="shared" si="0"'))]))),
    ...['ورقة!A1', "'ورقة'!A1", 'x!A1+ورقة!B1', '!A1', 'A99999999', 'XFE1', 'A1\\B1', 'A٣', 'A1.5', 'A1:B', '$A', 'R1C1', 'A0'].flatMap((body) => [['B2', 'C3'], ['C3', 'B2'], ['B2', 'B2']].map(([a, b]) => book([row(f(a, body, undefined, '', ' t="shared" si="0"'), f(b, '', undefined, '', ' t="shared" si="0"'))]))),
    // ومشتركةٌ لا تُنقل إلى خليّةٍ لم تُحمَّل
    ...[999, 1000, 1001].map((n) => book([row(f('C3', 'A1', undefined, '', ' t="shared" si="0"')) + far(n, null) + row(f('A60000', '', undefined, '', ' t="shared" si="0"'))])),
    ...['007', '1e3', ' 5 '].map((v) => book([row(f('A1', '1', v, 'str'), f('B1', '1', v, 'inlineStr'), f('C1', '1', v))])),
    book([row(f('CW1', 'A1+1', undefined, '', ' t="shared" si="0"'), f('B2', '', '', '', ' t="shared" si="0"'))]), book([row(f('A1', '', undefined, '', ' t="shared" si="3"'))]), book([row(f('C3', 'A1', undefined, '', ' t="shared" si="0"'), f('B3', '', undefined, '', ' t="shared" si="0"'), f('C2', '', undefined, '', ' t="shared" si="0"'))]), book([row(f('C3', 'A1', undefined, '', ' t="array" ref="C3"'))]), book([row(f('B1', 'A1', undefined, '', ' t="shared" si="0"')), row(f('A1', '1', '1'))].slice(0, 1).concat([row(f('C1', '', undefined, '', ' t="shared" si="0"'))])),
  ]
}

// ───── رموزُ BIFF8 ─────
const FIXED = [[15, 1], [19, 0], [24, 1], [27, 2], [31, 3], [32, 1], [65, 3], [113, 1], [9999, 1]], VAR = [[0, 2], [1, 3], [4, 1], [5, 4], [36, 2], [100, 3], [169, 0], [336, 2], [255, 3], [9999, 1]]
/** صيغةٌ بترتيبها البولنديّ المعكوس: رموزُها وما يلحقها */
export function tokens(r, { shared = false, depth = 3 } = {}) {
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)], extra = []
  const cls = () => pick([0x20, 0x40, 0x60]), address = () => u16(pick([0, 4, 99, 65535, 40000]), pick([0, 1, 25, 26, 51, 255]) | pick([0, 0x4000, 0x8000, 0xc000]))
  const area = () => { const [a, b] = [address(), address()]; return Buffer.concat([a.subarray(0, 2), b.subarray(0, 2), a.subarray(2), b.subarray(2)]) }
  const text = (s) => { const wide = /[^\x00-\xff]/.test(s); return Buffer.concat([b8(s.length, wide ? 1 : 0), Buffer.from(s, wide ? 'utf16le' : 'latin1')]) }
  const id = (n) => b8((n & 0x1f) | cls())
  const leaf = () => pick([
    () => Buffer.concat([b8(0x1e), u16(int(70000))]), () => Buffer.concat([b8(0x1f), f64(pick([1.5, 1 / 3, 1e20, -0.25, 1e-7]))]), () => Buffer.concat([b8(0x17), text(pick(['', 'a"b', 'سعر', 'x y']))]), () => b8(0x1d, int(2)), () => b8(0x1c, pick([0, 7, 15, 23, 29, 36, 42, 99])), () => b8(0x16),
    () => Buffer.concat([id(0x24), address()]), () => Buffer.concat([id(0x24), address()]), () => Buffer.concat([id(0x25), area()]), () => Buffer.concat([id(0x23), u16(1 + int(3), 0)]), () => Buffer.concat([id(0x39), u16(0, 1 + int(2), 0)]), () => Buffer.concat([id(0x3a), u16(int(8)), address()]), () => Buffer.concat([id(0x3b), u16(int(8)), area()]),
    ...(shared ? [() => Buffer.concat([id(0x2d), area()]), () => Buffer.concat([id(0x2c), address()]), () => Buffer.concat([id(0x2c), address()])] : []),
    () => { extra.push(Buffer.concat([b8(1), u16(1), b8(1), f64(2.5), b8(2), u16(3), b8(0), Buffer.from('a"b'), b8(4, int(2), 0, 0, 0, 0, 0, 0, 0), b8(...pick([[0x10, 42], [0x10, 42], [0, 7], [0, 0], [5, 1]]), 0, 0, 0, 0, 0, 0, 0)])); return Buffer.concat([id(0x20), Buffer.alloc(7)]) },
    () => { const inner = Buffer.concat([b8(0x24), address()]); return pick([() => Buffer.concat([id(0x29), u16(inner.length), inner]), () => Buffer.concat([id(0x27), Buffer.alloc(4), u16(inner.length), inner]), () => { extra.push(Buffer.concat([u16(2), u16(0, 1, 0, 1, 2, 3, 2, 3)])); return Buffer.concat([id(0x26), Buffer.alloc(4), u16(inner.length), inner]) }])() },
  ])()
  const space = () => (r() < 0.12 ? b8(0x19, 0x40, int(6), 1 + int(2)) : Buffer.alloc(0))
  const one = (d) => (d <= 0 || r() < 0.3 ? Buffer.concat([space(), leaf()]) : pick([
    () => Buffer.concat([one(d - 1), one(d - 1), space(), b8(3 + int(15))]), () => Buffer.concat([one(d - 1), one(d - 1), space(), b8(3 + int(15))]), () => Buffer.concat([one(d - 1), space(), b8(pick([0x12, 0x13, 0x14, 0x15]))]), () => Buffer.concat([one(d - 1), b8(0x19, 0x10, 0, 0)]), () => Buffer.concat([one(d - 1), b8(0x19, pick([1, 2, 8]), 0, 0)]), () => Buffer.concat([one(d - 1), b8(0x19, 4), u16(2, 0, 0, 0)]),
    () => { const [f, n] = pick(FIXED); return Buffer.concat([...times(n, () => one(d - 1)), space(), id(0x21), u16(f)]) }, () => { const [f, n] = pick(VAR); return Buffer.concat([...times(n, () => one(d - 1)), space(), id(0x22), b8(n), u16(f)]) },
  ])())
  const body = one(depth)
  return Buffer.concat([u16(body.length), body, ...extra])
}
export function xlsFormulas(r) {
  const int = (n) => Math.floor(r() * n), pick = (a) => a[int(a.length)]
  const uni = (s) => { const wide = /[^\x00-\xff]/.test(s); return Buffer.concat([b8(wide ? 1 : 0), Buffer.from(s, wide ? 'utf16le' : 'latin1')]) }
  const nameOf = (s) => [0x18, Buffer.concat([u16(0), b8(0, s.length), u16(0, 0, 0), b8(0, 0, 0, 0), uni(s)])]
  const links = [[0x1ae, u16(2, 0x0401)], [0x1ae, Buffer.concat([u16(1), b8(1, 0x3a)])], [0x23, Buffer.concat([u16(0, 0, 0), b8(3), uni('EXT'), u16(1), b8(0x16)])], [0x1ae, b8(0, 0, 1, 4, 1)], [0x17, Buffer.concat([u16(7), u16(0, 0, 0), u16(0, 0, 1), u16(0, 0xffff, 0xffff), u16(1, 0, 0), u16(0, 1, 1), u16(9, 0, 0), u16(2, 0, 0)])], nameOf('MyName'), nameOf('اسم')]
  const out = [], V = () => pick(['', '', '', null, null, 'x', 5, true]), cell = () => ({ f: tokens(r, { depth: 1 + int(3) }), v: V() })
  for (let i = 0; i < 500; i++) out.push(xls([[[cell(), 'أ', cell()], [cell()]], [['z']]], { links, names: pick([['A', 'B'], ["it's", 'ورقة'], ['a b', 'c!']]) }))
  // المشتركة: قاعدتُها في أوّل خليّة، وكلُّ خليّةٍ تنقلها إليها
  const exp = (y, x) => Buffer.concat([u16(5), b8(0x01), u16(y, x)])
  for (let i = 0; i < 200; i++) { const shared = tokens(r, { shared: true, depth: 1 + int(2) }), part = (v, first) => ({ f: exp(0, 0), v, part: true, ...(first ? { shared } : {}) }); out.push(xls([[[part(V(), true), part(V())], [part(V()), 'x', part('')]]], { links })) }
  for (const t of [[0x99], [0x80], [0x79, 0, 0, 1, 0, 0, 0], [0x19, 0x80, 0, 0], [0x19, 0x40, 9, 1], [0x21, 0xff, 0xff], [0x17, 200, 0, 65], [], [0x1e, 5, 0, 0x1e, 6, 0], [0x03], [0x15], [0x20, 0, 0, 0, 0, 0, 0, 0]]) for (const v of ['', null, 'x']) out.push(xls([[[{ f: Buffer.concat([u16(t.length), b8(...t)]), v }]]], { links }))
  // الرايةُ بلا رمزها، والرمزُ بلا رايته، ومجموعتان في ورقة، وما لم يُحمَّل لا يُفكّ
  const num = (n) => Buffer.concat([u16(3), b8(0x1e), u16(n)]), lost = Buffer.concat([u16(7), b8(0x3a), u16(5, 0, 0)]), blanks = (n) => times(n, (i) => [0x201, ...u16(50000 + i, 0, 0)])
  for (const v of ['', null, 'x']) out.push(xls([[[{ f: num(7), v, part: true }, { f: exp(0, 0), v }]]]), xls([[[{ f: exp(0, 0), v, part: true, shared: num(1) }, { f: exp(0, 1), v, part: true, shared: num(2) }, { f: exp(0, 0), v, part: true }]]]))
  for (const n of [998, 999, 1000, 1001]) for (const [flag, body, shared] of [[0, lost, null], [8, exp(60000, 0), lost]]) out.push(xls([[['a']]], { links, extra: [...blanks(n), [0x06, ...u16(60000, 0, 0), 3, 0, 0, 0, 0, 0, 255, 255, ...u16(flag, 0, 0), ...body], ...(shared ? [[0x4bc, ...Buffer.alloc(8), ...shared]] : [])] }))
  out.push(xls([[[{ f: exp(5, 5), v: '', part: true }]]]), xls([[[{ f: tokens(r), v: '' }]]], { old: true }), xls([[[{ f: tokens(r), v: null }]]], { old: true }))
  return out
}

/** أوّلُ ملفٍّ نصّيٍّ يعرفه libmagic باسمٍ آخر، وما يشبهه */
const HEADS = ['<html>', '<HTML>', '<html ><p>', '<!DOCTYPE html>', '<!doctype  HTML PUBLIC>', '<!DOCTYPE svg>', '<!DOCTYPE x>', '<!-- a --><html>', '<!-- a -->x<html>', '<?xml version="1.0"?>', "<?xml version='1.0'?>", '<?xml?>', '<?XML version="1.0"?>', 'From:', 'from:', 'Received:', 'Return-Path:', 'Date:', 'Date', 'Relay-Version:', 'Path:', 'Xref:', 'Article', 'article', 'BEGIN:VCARD', 'begin:vcard', 'BEGIN:VCALENDAR\n', '%!', '{\\rtf1', '#!/bin/sh', '#!/bin/bash', '#!/usr/bin/env node', '#!/usr/bin/php', '#!/usr/bin/python', '#!x', '#include', '\\input', '\\documentclass', 'diff ', 'Index:', '[InternetShortcut]', '@echo off', '0 HEAD', 'from x import y', '\\"', '.\\"', '<?php', '{"a":1}', '[1,2]', 'P2', 'P3', 'ID;P', '<svg>', '<title>', '<script>', 'الاسم', 'SKU']
export const named = (tails) => HEADS.flatMap((h) => ['', '\ufeff', ' ', '\n'].flatMap((p) => tails.map((t) => Buffer.from(p + h + t))))
export const TAILS = ['', ' ', ' a;b\n1;2\n', ',b\n1,2\n', ',b\n1,2', ',"b\n,"\n1,2\n', ',b\n1,2,3\n', ',b\n' + '1,2\n'.repeat(12), ',b,c\n' + '1,2,3\n'.repeat(12) + '1\n']
