// The links page from its first minute to its customers: what it begins with, publishing, stopping, and what was published before.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2' } }), J = { headers: { Accept: 'application/json' } }, ok = { ...J, status: 200 }
await w.q("update plans set code = 'basic', capabilities = '[]'")
const a = await w.as('admin_a'), b = await w.as('admin_b')
const set = (key, value, shop = 1) => w.q('delete from settings where business_id = $1 and key = $2', [shop, key]).then(() => w.q('insert into settings (business_id, key, value) values ($1, $2, $3)', [shop, key, value]))
const page = async (who = a) => (await who.get('/admin/bio', { status: 200 })).json.props.page
const save = async (draft, who = a) => { const p = await page(who); return (await who.put('/admin/bio/draft', { draft, revision: p.revision }, ok)).json.page }
const publish = async (who = a, revision) => who.post('/admin/bio/publish', { revision: revision ?? (await page(who)).revision }, J)
const open = async (name) => { const r = await fetch(`${w.base}/l/${name}`, { redirect: 'manual' }); return { status: r.status, text: await r.text() } }
const logs = async () => (await w.q("select description from activity_logs where business_id = 1 and description like '%صفحة الروابط%' order by id")).map((x) => x.description)
const of = (draft, type) => draft.blocks.find((x) => x.type === type)?.data

describe('the first page of each kind', () => {
  const draftOf = async (kind) => { await w.q('update bio_pages set published_version_id = null where business_id = 1'); await w.q('delete from bio_pages where business_id = 1'); return (await a.post('/admin/bio', { handle: 'first', kind }, ok)).json.page.draft }
  test('a shop that wrote nothing: nothing is made up, and what is missing is said', async () => {
    await w.q("update businesses set phone = null, city = null, address = null where id = 1"); await w.q("delete from settings where business_id = 1 and key in ('store_whatsapp', 'store_instagram', 'store_delivery_areas', 'cr_number')"); await w.q('update products set category_id = null where business_id = 1')
    for (const kind of ['shop', 'food', 'salon', 'services']) {
      const t = (await a.get(`/admin/bio/template?kind=${kind}`, ok)).json, d = await draftOf(kind); assert.equal(of(d, 'whatsapp').number, '968'); assert.ok(Object.values(of(d, 'hours').days).every((x) => x.length === 0))
      if (of(d, 'delivery')) assert.deepEqual(of(d, 'delivery').areas, []); if (of(d, 'menu')) assert.equal(of(d, 'menu').category_id, null); if (of(d, 'registration')) assert.equal(of(d, 'registration').number, ''); assert.equal(of(d, 'map').url, ''); assert.deepEqual(of(d, 'social').accounts, []); assert.equal(d.header.place, '')
      for (const type of ['whatsapp', 'hours', 'map', 'social']) assert.ok(t.empty.includes(type), `${kind} ${type}`); assert.doesNotMatch(t.html, /968|wa\.me/); assert.deepEqual((await a.get('/admin/bio')).json.props.empty.length, t.empty.length)
    }
  })
  test('a shop that wrote its data finds them, and only them', async () => {
    await w.q("update businesses set phone = '90000001', city = 'مسقط', address = 'الخوض' where id = 1"); await set('store_instagram', '@sidra.example'); await set('store_delivery_areas', 'الخوض\n\n السيب \n'); await set('cr_number', '1234567'); await set('store_headline', 'قهوة مختصة')
    const { id: cat } = await w.one("insert into categories (business_id, name) values (1, 'مشروبات') returning id"), theirs = (await w.q('select id from products where business_id = 2')).map((x) => x.id); await w.q('update products set category_id = $1 where id in (select id from products where business_id = 1 and active and published order by id limit 2)', [cat]); await w.q("insert into products (business_id, name, price, cost, quantity, alert_qty, discount, active, published, tracks_stock) values (1, 'داخلي', 1, 1, 5, 0, 0, true, false, true)")
    await w.q("insert into branch_google_places (branch_id, place_id, place_name, maps_url) select id, 'p', 'x', 'https://maps.example/one' from branches where business_id = 1 order by id limit 1")
    const d = await draftOf('shop'); assert.equal(of(d, 'whatsapp').number, '96890000001'); assert.deepEqual(of(d, 'social').accounts, [{ network: 'instagram', handle: 'sidra.example' }]); assert.deepEqual(of(d, 'delivery').areas, [{ name: 'الخوض', fee: '', duration: '' }, { name: 'السيب', fee: '', duration: '' }]); assert.equal(of(d, 'registration').number, '1234567'); assert.equal(of(d, 'map').url, 'https://maps.example/one'); assert.equal(d.header.place, 'مسقط'); assert.equal(d.header.bio, 'قهوة مختصة')
    const ids = of(d, 'products').ids; assert.ok(ids.length > 0 && ids.length <= 6 && !ids.some((x) => theirs.includes(x))); assert.equal((await w.q('select 1 from products where id = any($1) and not (business_id = 1 and active and published)', [ids])).length, 0)
    assert.equal(of(await draftOf('food'), 'menu').category_id, cat)
    await w.q("insert into branch_google_places (branch_id, place_id, place_name, maps_url) select id, 'q', 'y', 'https://maps.example/two' from branches where business_id = 1 order by id offset 1 limit 1"); assert.equal(of(await draftOf('shop'), 'map').url, '', 'two branches are linked: we do not choose for him')
  })
  test('the order and the look are of the kind; an unknown kind makes nothing', async () => {
    assert.deepEqual((await draftOf('salon')).blocks.map((x) => x.type), ['whatsapp', 'menu', 'hours', 'map', 'social']); const d = await draftOf('services'); assert.deepEqual([d.look.key, d.header.shape, of(d, 'whatsapp').text], ['nila', 'side', 'اطلب عرض سعر'])
    await w.q('delete from bio_pages where business_id = 1'); for (const kind of ['other', undefined, 'constructor']) assert.equal((await a.post('/admin/bio', { handle: 'first', kind }, J)).status, 422); assert.equal(await page(), null)
  })
  test('is the name free, while it is written', async () => {
    await b.post('/admin/bio', { handle: 'taken', kind: 'shop' }, ok); const ask = async (h) => (await a.get('/admin/bio/available?handle=' + h, ok)).json
    assert.deepEqual(await ask('sidra'), { handle: 'sidra', free: true }); assert.deepEqual(await ask('taken'), { handle: 'taken', free: false }); assert.deepEqual(await ask('admin'), { handle: null, free: false }); await b.put('/admin/bio/handle', { handle: 'taken-2' }, ok); assert.equal((await ask('taken')).free, false)
  })
})

describe('publishing', () => {
  test('the saved draft goes out, whole, once', async () => {
    await a.post('/admin/bio', { handle: 'sidra', kind: 'shop' }, ok); assert.equal((await open('sidra')).status, 404)
    const p = await save({ ...(await page()).draft, blocks: [{ id: 'x', type: 'link', hidden: false, data: { text: 'النص الأول', url: 'https://x.example' } }] }); assert.deepEqual([p.published_at, p.changed], [null, false])
    const r = await publish(); assert.equal(r.status, 200, r.text); assert.ok(r.json.page.published_at.endsWith('+04:00')); assert.equal(r.json.page.changed, false); assert.match((await open('sidra')).text, /النص الأول/)
    const twice = await Promise.all([publish(a, p.revision), publish(a, p.revision)]); assert.deepEqual(twice.map((x) => x.status), [200, 200]); assert.equal((await w.q('select 1 from bio_versions where business_id = 1')).length, 1)
  })
  test('a change after it is said, and is not seen until it is published; taken back, nothing is left to publish', async () => {
    const was = await page(), text = (t) => ({ ...was.draft, blocks: [{ ...was.draft.blocks[0], data: { ...was.draft.blocks[0].data, text: t } }] })
    assert.equal((await save(text('النص الثاني'))).changed, true); assert.match((await open('sidra')).text, /النص الأول/); assert.equal((await save(text('النص الأول'))).changed, false)
    await save(text('النص الثاني')); assert.equal((await publish()).json.page.changed, false); assert.match((await open('sidra')).text, /النص الثاني/)
  })
  test('what I see is what goes out: somebody saved since, so it is refused and they are not published for them', async () => {
    const p = await page(); await save({ ...p.draft, header: { ...p.draft.header, bio: 'كتبها غيري' } }); const r = await publish(a, p.revision); assert.equal(r.status, 409); assert.equal(r.json.page.revision, p.revision + 1); assert.doesNotMatch((await open('sidra')).text, /كتبها غيري/); await publish()
  })
  test('stopped and started again: nothing is lost, and publishing does not start it', async () => {
    const before = await w.q('select id, payload::text p from bio_versions where business_id = 1 order by id'), p = (await a.post('/admin/bio/pause', { paused: true }, ok)).json.page; assert.equal(p.paused, true); assert.equal((await open('sidra')).status, 404); assert.deepEqual(await w.q('select id, payload::text p from bio_versions where business_id = 1 order by id'), before)
    await save({ ...p.draft, header: { ...p.draft.header, bio: 'أثناء الإيقاف' } }); assert.equal((await publish()).json.page.paused, true); assert.equal((await open('sidra')).status, 404); await a.post('/admin/bio/pause', { paused: false }, ok); assert.match((await open('sidra')).text, /أثناء الإيقاف/)
    assert.equal((await b.post('/admin/bio/pause', { paused: true }, J)).status, 422, 'never published')
  })
  test('each is in the log of the shop, once', async () => { const l = await logs(); assert.deepEqual(l.filter((x) => /^(نشر|أوقف|أعاد)/.test(x)), ['نشر صفحة الروابط: النسخة 1', 'نشر صفحة الروابط: النسخة 2', 'نشر صفحة الروابط: النسخة 3', 'أوقف صفحة الروابط', 'نشر صفحة الروابط: النسخة 4', 'أعاد تشغيل صفحة الروابط']) })
})

describe('what was published before', () => {
  test('a list with its dates and names; one is read into the draft and nothing goes out by itself', async () => {
    const { items } = (await a.get('/admin/bio/versions', ok)).json; assert.deepEqual(items.map((v) => [v.number, v.live]), [[4, true], [3, false], [2, false], [1, false]]); assert.ok(items.every((v) => v.published_at && v.by))
    const old = (await a.get(`/admin/bio/versions/${items[3].id}`, ok)).json; assert.equal(old.number, 1); assert.equal(old.draft.blocks[0].data.text, 'النص الأول'); const p = await save(old.draft); assert.equal(p.changed, true); assert.match((await open('sidra')).text, /النص الثاني/); await publish(); assert.match((await open('sidra')).text, /النص الأول/)
  })
  test('ten are kept, the one that is out among them', async () => {
    for (let i = 0; i < 9; i++) { const p = await page(); await save({ ...p.draft, header: { ...p.draft.header, bio: 'رقم ' + i } }); await publish() }
    const { items } = (await a.get('/admin/bio/versions', ok)).json; assert.equal(items.length, 10); assert.equal(items[0].live, true); assert.equal(items[0].number, 14); assert.match((await open('sidra')).text, /رقم 8/)
  })
  test('pressed on three devices at one moment: one version', async () => {
    const top = async () => Number((await w.one('select max(number) n from bio_versions where business_id = 1')).n), had = await top()
    for (let i = 1; i <= 5; i++) { const { draft } = await page(), p = await save({ ...draft, header: { ...draft.header, bio: `معًا ${i}` } }); await Promise.all([1, 2, 3].map(() => publish(a, p.revision))); assert.equal(await top(), had + i) }
  })
  test('another shop does not list, read or publish them', async () => { const mine = (await a.get('/admin/bio/versions', ok)).json.items[0].id; assert.deepEqual((await b.get('/admin/bio/versions', ok)).json.items, []); assert.equal((await b.get(`/admin/bio/versions/${mine}`, J)).status, 404); assert.equal((await b.get('/admin/bio/versions/x', J)).status, 404) })
})

test('the code of the link is a picture of ours, of this link and no other', async () => {
  const sharp = createRequire(resolve(import.meta.dirname, '../server/package.json'))('sharp'), ask = async (path) => { const r = await fetch(w.base + path, { headers: { Cookie: a.cookie() } }); return { type: r.headers.get('content-type'), name: r.headers.get('content-disposition'), body: Buffer.from(await r.arrayBuffer()) } }
  const one = await ask('/admin/bio/qr'), file = await ask('/admin/bio/qr?download=1'); assert.equal(one.type, 'image/png'); assert.equal(one.name, null); assert.match(file.name, /attachment; filename="abaad-sidra-qr\.png"/); assert.deepEqual(one.body, file.body)
  await import(createRequire(resolve(import.meta.dirname, '../server/package.json')).resolve('@poppinss/ts-exec')); const { qr } = await import(resolve(import.meta.dirname, '../server/app/pdf/native/qr.js')), code = qr(`${w.base}/l/sidra?s=qr`, 'Q')
  const { data, info } = await sharp(one.body).greyscale().raw().toBuffer({ resolveWithObject: true }), zoom = info.width / (code.size + 8); assert.equal(info.width, info.height); assert.ok(info.width >= 1000 && Number.isInteger(zoom)); let wrong = 0
  for (let y = -4; y < code.size + 4; y++) for (let x = -4; x < code.size + 4; x++) { const dark = x >= 0 && y >= 0 && x < code.size && y < code.size && code.dark(x, y); if ((data[(((y + 4) * zoom + (zoom >> 1)) * info.width + (x + 4) * zoom + (zoom >> 1)) * info.channels] < 128) !== dark) wrong++ } assert.equal(wrong, 0)
})
