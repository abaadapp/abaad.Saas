// The small server that also sells: what a stranger or a merchant sends must not grow its memory or its tables without end.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const sharp = createRequire(resolve(import.meta.dirname, '../server/package.json'))('sharp')
const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2', BIO_VISITS_EVERY: '1' } })
const ok = { headers: { Accept: 'application/json' }, status: 200 }
const a = await w.as('admin_a')
const disk = join(process.env.NT_TMP, (await w.one('select current_database() d')).d, 'storage/app/public')
await w.q("update businesses set phone = '90000001' where id = 1"); await w.q("delete from settings where business_id = 1 and key in ('allow_negative_stock', 'store_whatsapp')")
const cats = (await w.q("insert into categories (business_id, name) values (1, 'أولى'), (1, 'ثانية') returning id")).map((r) => Number(r.id))
const goods = (await w.q("insert into products (business_id, name, category_id, price, cost, quantity, alert_qty, active, published, tracks_stock, created_at, updated_at) select 1, 'صنف ' || lpad(g::text, 4, '0'), ($1::bigint[])[1 + (g - 1) / 200], 1, 1, 9, 0, true, true, true, now(), now() from generate_series(1, 400) g returning id", [cats])).map((r) => Number(r.id))
const off = (await w.one("insert into products (business_id, name, category_id, price, cost, quantity, alert_qty, active, published, tracks_stock, created_at, updated_at) values (1, 'موقوف', $1, 1, 1, 9, 0, false, true, true, now(), now()) returning id", [cats[0]])).id
await a.post('/admin/bio', { handle: 'bounds', kind: 'shop' }, ok)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const now = async () => (await a.get('/admin/bio', { status: 200 })).json.props.page
const save = async (change) => { const p = await now(), d = structuredClone(p.draft); change(d); return (await a.put('/admin/bio/draft', { draft: d, revision: p.revision }, ok)).json }
const publish = async (change) => { const s = await save(change); await a.post('/admin/bio/publish', { revision: s.page.revision }, ok); await w.calm(); return (await fetch(w.base + '/l/bounds')).text() }
const b = (id, type, data) => ({ id, type, hidden: false, data })
let visitor = 0
const press = async (path) => { const n = ++visitor, r = await fetch(`${w.base}/l/bounds/${path}`, { method: 'POST', body: 'PING', headers: { 'Content-Type': 'text/ping', 'User-Agent': 'Mozilla/5.0 (iPhone) Mobile', 'X-Forwarded-For': `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}` } }); assert.equal(r.status, 204, path) }
const pressKeys = async () => (await w.q("select key, count::int as n from bio_visits where business_id = 1 and kind = 'press'"))
const written = () => sleep(1600)
/** The server's own process, found by the port it was given */
const server = readdirSync('/proc').filter((p) => /^\d+$/.test(p)).find((p) => { try { return readFileSync(`/proc/${p}/environ`, 'utf8').split('\0').includes('PORT=' + new URL(w.base).port) && readFileSync(`/proc/${p}/cmdline`, 'utf8').includes('bin/server.ts') } catch { return false } })
const memory = (key) => Number(new RegExp(key + ':\\s+(\\d+)').exec(readFileSync(`/proc/${server}/status`, 'utf8'))[1]) / 1024
/** How many MB above where it stood the server reached while the work was done */
const peak = async (work) => { writeFileSync(`/proc/${server}/clear_refs`, '5'); const before = memory('VmRSS'); await work(); return memory('VmHWM') - before }

describe('a press', () => {
  test('is counted only for something that is on the published page', async () => {
    await publish((d) => { d.blocks = [b('m1', 'menu', { title: 'a', category_id: cats[0] }), b('pr', 'products', { ids: [goods[0], off] }), b('pc', 'product', { product: off })] })
    for (const path of [`order/m1/${goods[250]}`, `order/m1/${off}`, `order/m1/999999999`, 'order/m1/123456789012345', `order/pr/${off}`, `order/pr/${goods[1]}`, 'card/pc/0']) await press(path)
    await written(); assert.deepEqual(await pressKeys(), [])
    await press(`order/m1/${goods[0]}`); await press(`order/pr/${goods[0]}`); await written()
    assert.deepEqual((await pressKeys()).map((r) => r.key).sort(), [`order:m1:${goods[0]}`, `order:pr:${goods[0]}`])
  })
  test('one shop keeps at most 300 different keys a day, in the table too; the rest is one row', async () => {
    await publish((d) => { d.blocks = [b('m1', 'menu', { title: 'a', category_id: cats[0] }), b('m2', 'menu', { title: 'b', category_id: cats[1] })] })
    await w.q('delete from bio_visits')
    for (const part of [goods.slice(0, 200), goods.slice(200, 290), goods.slice(290)]) {
      for (let i = 0; i < part.length; i += 20) await Promise.all(part.slice(i, i + 20).map((id) => press(`order/m${goods.indexOf(id) < 200 ? 1 : 2}/${id}`)))
      await written()
    }
    const kept = await pressKeys()
    assert.ok(kept.length <= 301, String(kept.length)); assert.equal(kept.reduce((s, r) => s + r.n, 0), 400, 'nothing is lost, only its name')
    assert.ok(kept.find((r) => r.key === 'other').n >= 99)
  })
  test('100,000 rows as the bound lets them gather, 300 a day, are answered within 300 ms', async () => {
    await w.q('delete from bio_visits')
    await w.q("insert into bio_visits (business_id, day, kind, key, count) select 1, (now() at time zone 'Asia/Muscat')::date - (g / 300), 'press', 'order:m1:' || (g % 300), 1 from generate_series(0, 99999) g")
    await w.q('analyze bio_visits')
    let best = Infinity, got
    for (let i = 0; i < 8; i++) { const t = performance.now(); got = (await a.get('/admin/bio/stats', { status: 200 })).json; best = Math.min(best, performance.now() - t) }
    assert.ok(best < 300, `${Math.round(best)} ms`); assert.equal(got.ranges[2].now.presses, 9000); assert.equal(got.ranges[2].top.length, 10)
  })
  test('the numbers of a shop with 100,000 rows are answered at once, with sums and the top only', async () => {
    await w.q('delete from bio_visits')
    await w.q("insert into bio_visits (business_id, day, kind, key, count) select 1, (now() at time zone 'Asia/Muscat')::date - (g % 30), 'press', 'order:m1:' || g, 1 + (g = 7)::int * 50 from generate_series(1, 100000) g")
    await w.q('analyze bio_visits')
    const stats = async () => (await a.get('/admin/bio/stats', { status: 200 })).json
    await stats()
    let best = Infinity, got
    const grew = await peak(async () => { for (let i = 0; i < 15; i++) { const t = performance.now(); got = await stats(); best = Math.min(best, performance.now() - t) } })
    // All 100,000 inside the month, each its own key: more than the bound can ever write. About 280 ms alone; the limit here
    // leaves room for thirty test files working on the machine beside it
    assert.ok(best < 900, `${Math.round(best)} ms`); assert.ok(grew < 40, `${Math.round(grew)} MB`)
    const month = got.ranges[2]; assert.equal(month.now.presses, 100050); assert.equal(month.top.length, 10); assert.equal(month.top[0].n, 51); assert.equal(month.blocks.m1, 100050)
    await w.q('delete from bio_visits')
  })
})

describe('a picture that would fill the memory', () => {
  const upload = async (bytes) => {
    const form = new FormData(); form.append('image', new Blob([bytes]), 'x'); form.append('purpose', 'cover')
    const cookie = a.cookie(), r = await fetch(w.base + '/admin/bio/image', { method: 'POST', headers: { Accept: 'application/json', Cookie: cookie, 'X-XSRF-TOKEN': decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(cookie)[1]) }, body: form })
    return { status: r.status, json: await r.json() }
  }
  const flat = (width, height) => sharp({ create: { width, height, channels: 4, background: { r: 9, g: 99, b: 9, alpha: 0.5 } }, limitInputPixels: false })
  const turned = (width, height) => sharp({ create: { width, height, channels: 3, background: '#336699' } }).withMetadata({ orientation: 6 })
  test('is refused from its header, with a word on what to do', async () => {
    // The first upload of a server loads the image library itself: that is not the file's doing
    assert.equal((await upload(await flat(40, 40).png().toBuffer())).status, 200)
    for (const [name, bytes] of [
      ['interlaced 16-bit PNG, 7000×7000', await flat(7000, 7000).toColourspace('rgb16').png({ progressive: true }).toBuffer()],
      ['PNG of 13 million', await flat(3700, 3600).png().toBuffer()], ['interlaced PNG of 5 million', await flat(2300, 2300).png({ progressive: true }).toBuffer()],
      ['progressive JPEG of 25 million', await turned(5000, 5000).jpeg({ progressive: true }).toBuffer()], ['side of 13000', await flat(13000, 100).png().toBuffer()],
    ]) {
      assert.ok(bytes.length < 4 * 1024 * 1024, name)
      let r
      const grew = await peak(async () => { r = await upload(bytes) })
      
      assert.equal(r.status, 422, name); assert.match(r.json.errors.image[0], /صغّرها/, name); assert.ok(grew < 60, `${name}: ${Math.round(grew)} MB`)
    }
  })
  test('and a file that is nearly all line ends does not cost more for being read', async () => {
    let r
    const grew = await peak(async () => { r = await upload(Buffer.alloc(4 * 1024 * 1024 - 2048, 10)) })
    assert.equal(r.status, 422); assert.ok(grew < 60, `${Math.round(grew)} MB`)
  })
  test('and the worst that is taken stays under 120 MB more', async () => {
    for (const [name, bytes] of [
      ['progressive JPEG of 12 million, turned', await turned(3464, 3464).jpeg({ progressive: true, chromaSubsampling: '4:4:4' }).toBuffer()],
      ['JPEG of 25 million, turned', await turned(5000, 5000).jpeg({ chromaSubsampling: '4:4:4' }).toBuffer()],
      ['lossless WebP of 25 million', await flat(5000, 5000).webp({ lossless: true }).toBuffer()], ['PNG of 12 million', await flat(3464, 3464).png().toBuffer()],
      ['16-bit interlaced PNG of 4 million', await flat(2000, 2000).toColourspace('rgb16').png({ progressive: true }).toBuffer()],
    ]) {
      let r
      const grew = await peak(async () => { r = await upload(bytes) })
      assert.equal(r.status, 200, `${name} ${JSON.stringify(r.json)}`); assert.ok(grew < 120, `${name}: ${Math.round(grew)} MB`)
    }
  })
})

describe('what is no longer sold, and what was just removed', () => {
  test('a card chosen from the stock is not drawn once its product is off, whatever name was written on it', async () => {
    const sold = goods[0], html = await publish((d) => { d.blocks = [b('pc', 'product', { product: sold, name: 'اسمي أنا' })] })
    assert.match(html, /اسمي أنا/)
    for (const change of ['active = false', 'published = false', 'deleted_at = now()']) {
      await w.q(`update products set ${change} where id = $1`, [sold]); await w.calm()
      assert.doesNotMatch(await (await fetch(w.base + '/l/bounds')).text(), /اسمي أنا/, change)
      assert.match((await save(() => {})).html, /منتجه لم يعد معروضًا/, change)
      await w.q('update products set active = true, published = true, deleted_at = null where id = $1', [sold])
    }
  })
  test('the seven days of a picture begin when the draft stops naming it, not when it was uploaded', async () => {
    const png = async (n) => sharp({ create: { width: 20 + n, height: 20, channels: 3, background: '#000' } }).png().toBuffer()
    const up = async (n) => { const form = new FormData(); form.append('image', new Blob([await png(n)]), 'x.png'); const cookie = a.cookie(); return (await fetch(w.base + '/admin/bio/image', { method: 'POST', headers: { Accept: 'application/json', Cookie: cookie, 'X-XSRF-TOKEN': decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(cookie)[1]) }, body: form })).json() }
    const first = (await up(1)).path
    await save((d) => { d.blocks = [b('i', 'image', { image: first })] })
    // Uploaded long ago, and removed now from a draft that was never published with it
    const long = new Date(Date.now() - 60 * 86400e3); utimesSync(join(disk, first), long, long)
    await save((d) => { d.blocks = [] })
    await up(2)
    assert.ok(existsSync(join(disk, first)), 'undo finds it')
  })
})
