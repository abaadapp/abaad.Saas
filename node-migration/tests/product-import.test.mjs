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
test('a cell of Excel written as a percentage, and the same as text: both are five', async () => {
  await upload('p.csv', 'الاسم,السعر,الكمية,الضريبة %\nكسر,2.500,20,0.05\nنص,2.500,20,5%\nسبعة ونصف,2.500,20,0.075\n'); await confirm()
  assert.deepEqual([(await product('كسر')).tax, (await product('نص')).tax, (await product('سبعة ونصف')).tax], ['5.00', '5.00', '7.50'])
})
test('words: «خاضع» and a dash follow the shop, «معفى» is exempt', async () => {
  await upload('p.csv', 'الاسم,السعر,الضريبة %\nكلمة نعم,1,نعم\nكلمة خاضع,1,خاضع للضريبة\nشرطة,1,-\nكلمة معفى,1,معفى\nكلمة لا,1,لا\n'); await confirm()
  const out = []; for (const name of ['كلمة نعم', 'كلمة خاضع', 'شرطة', 'كلمة معفى', 'كلمة لا']) out.push((await product(name)).tax); assert.deepEqual(out, [null, null, null, '0.00', '0.00'])
})
test('a tax that cannot be read is refused in the preview, never taken for exempt; the other rows go in', async () => {
  const bad = ['#N/A', 'حسب الفاتورة', '-5', '1000', '٥٠٠'], q = await upload('p.csv', 'الاسم,السعر,الضريبة %\n' + bad.map((v, i) => `مرفوض ${i},1,${v}\n`).join('') + 'مقبول,1,٥\n')
  assert.deepEqual(q.rows.map((r) => r.status), [...bad.map(() => 'invalid'), 'new']); assert.match(q.rows[0].note, /ضريبة غير صالحة/); await confirm()
  assert.equal((await w.q("select 1 from products where business_id = 1 and name like 'مرفوض%'")).length, 0); assert.equal((await product('مقبول')).tax, '5.00')
})
test('the books and the shelves are sound', () => w.sound())
