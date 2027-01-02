// A file of products and their tax: an empty cell is «as the shop charges», and a zero that was written is exempt.
import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world(); let owner, n = 0
before(async () => { owner = await w.as('admin_a'); await owner.get('/admin/branch/1/switch'); await w.vat(1, 5) })
const upload = async (name, body) => {
  const form = new FormData(), jar = owner.cookie(); form.append('file', new Blob([body]), name); form.append('branch_id', '1')
  const r = await fetch(w.base + '/admin/products/import', { method: 'POST', redirect: 'manual', body: form, headers: { Cookie: jar, 'Sec-Fetch-Site': 'same-origin', Referer: w.base + '/admin/products' } })
  assert.match(r.headers.get('location') ?? '', /import\/preview/, `${r.status} ${w.log()}`); return (await owner.get('/admin/products/import/preview', { status: 200 })).json.props
}
const confirm = async () => assert.equal((await owner.post('/admin/products/import/confirm')).status, 302)
const product = (name) => w.one('select id, tax::text, price::text from products where business_id = 1 and name = $1 and deleted_at is null', [name])
/** A workbook as Excel writes it, no more than the import needs: numbers, words, and true or false */
const book = async (rows) => {
  const { crc32 } = await import('node:zlib'), cell = (v, i, r) => { const at = `r="${String.fromCharCode(65 + i)}${r + 1}"`; return typeof v === 'boolean' ? `<c ${at} t="b"><v>${v ? 1 : 0}</v></c>` : typeof v === 'number' ? `<c ${at}><v>${v}</v></c>` : `<c ${at} t="inlineStr"><is><t>${v}</t></is></c>` }
  const rel = (type, target, id = 'rId1') => `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`, main = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
  const parts = { '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>', '_rels/.rels': rel('officeDocument', 'xl/workbook.xml'), 'xl/_rels/workbook.xml.rels': rel('worksheet', 'worksheets/sheet1.xml'),
    'xl/workbook.xml': `<workbook ${main} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="a" sheetId="1" r:id="rId1"/></sheets></workbook>`, 'xl/worksheets/sheet1.xml': `<worksheet ${main}><sheetData>${rows.map((row, r) => `<row r="${r + 1}">${row.map((v, i) => cell(v, i, r)).join('')}</row>`).join('')}</sheetData></worksheet>` }
  const out = [], list = []; let at = 0
  for (const [name, text] of Object.entries(parts)) {
    const d = Buffer.from(text), n = Buffer.from(name), h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(0x21, 8); h.writeUInt32LE(crc32(d), 10); h.writeUInt32LE(d.length, 14); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(n.length, 22)
    const t = Buffer.alloc(14); t.writeUInt32LE(at, 10); out.push(Buffer.from('PK\x03\x04', 'latin1'), h, n, d); list.push(Buffer.from('PK\x01\x02\x14\0', 'latin1'), h, t, n); at += 30 + n.length + d.length
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22), k = Object.keys(parts).length; end.write('PK\x05\x06', 0, 'latin1'); end.writeUInt16LE(k, 8); end.writeUInt16LE(k, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16); return Buffer.concat([...out, dir, end])
}
/** What four pieces cost the customer */
const four = async (id) => {
  const { json } = await owner.post('/pos/checkout', { items: [{ id, name: 'x', qty: 4 }], payment_method: 'نقدي', client_uuid: 'import-' + ++n }, { headers: { Accept: 'application/json' } })
  return (await w.one('select total::numeric(12,3)::text t from orders where business_id = 1 and number = $1', [json.invoice])).t
}

test('a file without a column of tax: 4 × 2.500 = 10.000, and 5% on it: 10.500', async () => {
  await upload('p.csv', 'الاسم,السعر,التكلفة,الكمية\nبلا عمود,2.500,1.000,20\n'); await confirm()
  const p = await product('بلا عمود'); assert.equal(p.tax, null); assert.equal(await four(p.id), '10.500')
})
test('an empty cell follows the shop, a zero is exempt, ten is ten', async () => {
  await upload('p.csv', 'الاسم,السعر,الكمية,الضريبة %\nفارغ,2.500,20,\nمعفى,2.500,20,0\nعشرة,2.500,20,10\n'); await confirm()
  const out = []; for (const name of ['فارغ', 'معفى', 'عشرة']) { const p = await product(name); out.push([p.tax, await four(p.id)]) }
  assert.deepEqual(out, [[null, '10.500'], ['0.00', '10.000'], ['10.00', '11.000']])
})
test('prices with the tax inside: 4 × 10.500 = 42.000 is what the customer pays', async () => {
  const q = await upload('p.csv', 'الاسم,السعر,الكمية,الضريبة %\nشامل,10.500,20,\nشامل معفى,10.500,20,0\nشامل عشرة,11.000,20,10\n')
  await owner.post('/admin/products/import/remap', { mapping: q.mapping, has_header: true, prices_include_tax: true, branch_mode: 'single' }); await confirm()
  const p = await product('شامل'); assert.equal(p.price, '10.000'); assert.equal(await four(p.id), '42.000')
  // Exempt: there is no tax inside to take out. Ten: 11.000 is 10.000 and its 10%
  const free = await product('شامل معفى'), ten = await product('شامل عشرة'); assert.deepEqual([free.price, await four(free.id)], ['10.500', '42.000']); assert.deepEqual([ten.price, await four(ten.id)], ['10.000', '44.000'])
})
test('a product that is there keeps its rate when the cell is empty', async () => {
  await upload('p.csv', 'الاسم,السعر,الضريبة %\nعشرة,3.000,\n'); await confirm(); const p = await product('عشرة'); assert.deepEqual([p.tax, p.price], ['10.00', '3.000'])
})
test('the list exported and imported untouched changes no rate', async () => {
  await w.q('update products set tax = null where id = 1'); const rates = () => w.q('select id, tax::text from products where business_id = 1 and deleted_at is null order by id'), had = await rates()
  const set = new Set(had.map((r) => r.tax)); assert.ok(set.has(null) && set.has('0.00') && set.has('10.00'), 'the three kinds are in the list')
  const r = await fetch(w.base + '/admin/products/export/xlsx?expected_business_id=1', { headers: { Cookie: owner.cookie() } }); assert.equal(r.status, 200)
  await upload('products.xlsx', Buffer.from(await r.arrayBuffer())); await confirm(); assert.deepEqual(await rates(), had); await w.sound()
})
/** A file whose prices have the tax inside, looked at and confirmed */
const inclusive = async (body) => {
  const q = await upload('p.csv', body); await owner.post('/admin/products/import/remap', { mapping: q.mapping, has_header: true, prices_include_tax: true, branch_mode: 'single' })
  const seen = (await owner.get('/admin/products/import/preview', { status: 200 })).json.props; await confirm(); return seen
}
const mode = async (tax_mode, rate) => { await w.vat(1, rate, tax_mode) }
test('inclusive prices, and the product has a rate of its own: 11.000 at its 10% is 10.000, and an exempt one stays whole', async () => {
  await upload('p.csv', 'الاسم,السعر,الكمية,الضريبة %\nله عشرة,1,20,10\nله صفر,1,20,0\n'); await confirm()
  await inclusive('الاسم,السعر\nله عشرة,11.000\nله صفر,10.500\n')
  const ten = await product('له عشرة'), free = await product('له صفر'); assert.deepEqual([ten.price, ten.tax, await four(ten.id)], ['10.000', '10.00', '44.000']); assert.deepEqual([free.price, free.tax, await four(free.id)], ['10.500', '0.00', '42.000'])
})
test('inclusive prices in a shop that charges no tax: nothing is taken out', async () => {
  // Switched off, and its old rate still written in the settings
  await w.q("update settings set value = '0' where business_id = 1 and key = 'vat_enabled'"); await inclusive('الاسم,السعر,الكمية\nبلا تسجيل,10.500,20\n'); const p = await product('بلا تسجيل'); assert.equal(p.price, '10.500'); assert.equal(await four(p.id), '42.000'); await mode('exclusive', 5)
})
test('inclusive prices in a shop whose own prices hold the tax: kept as they are', async () => {
  await mode('inclusive', 5); await inclusive('الاسم,السعر,الكمية\nسعره شامل,10.500,20\n'); const p = await product('سعره شامل'); assert.equal(p.price, '10.500'); assert.equal(await four(p.id), '42.000'); await mode('exclusive', 5)
})
test('a cell of Excel written as a percentage is the rate it shows, when that is the rate of the shop or of the product; any other fraction is refused', async () => {
  // Five is what the shop charges, and ten is what «عشر» has. 0.525 is a price of half a rial, 0.125 an amount of tax, and another product's ten says nothing of «جديد»
  await upload('p.csv', 'الاسم,السعر,الضريبة %\nعشر,2.500,10\nتالف,1,5\n'); await confirm(); await w.q("update products set tax = 0.05 where business_id = 1 and name = 'تالف'")
  const q = await upload('p.csv', 'الاسم,السعر,الضريبة %\nكسر,2.500,0.05\nعشر,2.500,0.1\nتالف,1,0.05\nجديد,2.500,0.1\nسعر,2.500,0.525\nمبلغ,2.500,0.125\n'); assert.deepEqual(q.rows.map((r) => r.status), ['new', 'update', 'update', 'invalid', 'invalid', 'invalid']); await confirm()
  // «تالف» kept what the old import made of five per cent: the same file mends it
  assert.deepEqual([(await product('كسر')).tax, (await product('عشر')).tax, (await product('تالف')).tax], ['5.00', '10.00', '5.00'])
})
test('a rate below one that a product has goes out and comes back', async () => {
  await w.q("update products set tax = 0.5 where business_id = 1 and name = 'عشر'"); await upload('p.csv', 'الاسم,السعر,الضريبة %\nعشر,2.500,0.5\n'); await confirm(); assert.equal((await product('عشر')).tax, '0.50')
})
test('five, in the ways people write it', async () => {
  const ways = ['5%', '5 %', '%5', '٪٥', '٥٪', '\u200f5%\u200f', 'VAT 5%', '5% VAT', 'ضريبة 5%', '5 بالمئة', '"5,0"', '5٫٠', '5.00']
  await upload('p.csv', 'الاسم,السعر,الضريبة %\n' + ways.map((v, i) => `خمسة ${i},1,${v}\n`).join('')); await confirm()
  assert.deepEqual((await w.q("select distinct tax::text from products where business_id = 1 and name like 'خمسة%'")).map((r) => r.tax), ['5.00']); assert.equal((await w.q("select 1 from products where business_id = 1 and name like 'خمسة%'")).length, ways.length)
})
test('a column of prices or amounts is not taken for the rate', async () => {
  for (const [head, tax] of [['السعر شامل الضريبة', false], ['مبلغ الضريبة', false], ['Price incl. VAT', false], ['Private label', false], ['VAT amt', false], ['Tax (OMR)', false], ['الضريبة بالريال', false], ['المجموع مع الضريبة', false], ['Net ex VAT', false], ['الرقم الضريبي', false], ['VAT number', false], ['معفى من الضريبة', false], ['Tax exempt', false],
    ['vat_rate', true], ['product_tax', true], ['VATRate', true], ['نسبة ضريبة القيمة المضافة', true], ['ضريبة القيمة المضافة', true], ['VAT %', true], ['نسبة الضريبة', true]]) {
    const q = await upload('p.csv', `الاسم,السعر,${head}\nعمود,0.500,5\n`); assert.equal(q.mapping.tax, tax ? 2 : null, head)
  }
})
test('TRUE and FALSE, as Excel keeps them', async () => {
  const file = await book([['الاسم', 'السعر', 'الضريبة %'], ['صح', 1, true], ['خطأ', 1, false]]); await upload('b.xlsx', file); await confirm(); assert.deepEqual([(await product('صح')).tax, (await product('خطأ')).tax], [null, '0.00'])
})
test('«taxable» on a product that is exempt makes it follow the shop, and leaves a rate of its own alone', async () => {
  await upload('p.csv', 'الاسم,السعر,الكمية,الضريبة %\nكان معفى,1,20,0\nكان عشرة,1,20,10\n'); await confirm(); await inclusive('الاسم,السعر,الضريبة %\nكان معفى,10.500,نعم\nكان عشرة,11.000,نعم\n')
  const free = await product('كان معفى'), ten = await product('كان عشرة'); assert.deepEqual([free.tax, free.price, await four(free.id)], [null, '10.000', '42.000']); assert.deepEqual([ten.tax, ten.price], ['10.00', '10.000'])
})
test('words: «خاضع» and a dash follow the shop, «معفى» is exempt', async () => {
  await upload('p.csv', 'الاسم,السعر,الضريبة %\nكلمة نعم,1,نعم\nكلمة خاضع,1,خاضع للضريبة\nشرطة,1,-\nكلمة معفى,1,معفى\nكلمة لا,1,لا\nغير خاضعة,1,غير خاضعة\nمعفي طويل,1,معفي من الضريبة\nصفرية,1,zero-rated\nنسبة الصفر,1,خاضع لنسبة الصفر\nخاضعة,1,خاضعة\n'); await confirm()
  const out = []; for (const name of ['كلمة نعم', 'كلمة خاضع', 'شرطة', 'خاضعة', 'كلمة معفى', 'كلمة لا', 'غير خاضعة', 'معفي طويل', 'صفرية', 'نسبة الصفر']) out.push((await product(name)).tax); assert.deepEqual(out, [null, null, null, null, '0.00', '0.00', '0.00', '0.00', '0.00', '0.00'])
})
test('a tax that cannot be read is refused in the preview, never taken for exempt; the other rows go in', async () => {
  const bad = ['#N/A', 'حسب الفاتورة', '-5', '1000', '٥٠٠', '.', 'لا ينطبق', 'لا تعفى', 'non-exempt'], q = await upload('p.csv', 'الاسم,السعر,الضريبة %\n' + bad.map((v, i) => `مرفوض ${i},1,${v}\n`).join('') + 'مقبول,1,٥\n')
  assert.deepEqual(q.rows.map((r) => r.status), [...bad.map(() => 'invalid'), 'new']); assert.match(q.rows[0].note, /ضريبة غير صالحة/); await confirm()
  assert.equal((await w.q("select 1 from products where business_id = 1 and name like 'مرفوض%'")).length, 0); assert.equal((await product('مقبول')).tax, '5.00')
})
test('the books and the shelves are sound', () => w.sound())
