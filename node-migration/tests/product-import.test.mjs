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
