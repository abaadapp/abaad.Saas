// The pictures of the page: what is taken and what is refused, how light they are kept, whose they are, and how many.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, readdirSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const sharp = createRequire(resolve(import.meta.dirname, '../server/package.json'))('sharp')
const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2' } })
const ok = { headers: { Accept: 'application/json' }, status: 200 }
const a = await w.as('admin_a'), b = await w.as('admin_b')
const disk = join(process.env.NT_TMP, (await w.one('select current_database() d')).d, 'storage/app/public')
const folder = (shop) => (existsSync(join(disk, `bio/${shop}`)) ? readdirSync(join(disk, `bio/${shop}`)) : [])
await a.post('/admin/bio', { handle: 'pictures', kind: 'shop' }, ok); await b.post('/admin/bio', { handle: 'neighbour-shop', kind: 'shop' }, ok)

/** As the screen sends it: a form of files, with the cookie and its token */
async function send(who, bytes, purpose = 'photo', name = 'p.jpg') {
  const form = new FormData(); form.append('image', new Blob([bytes]), name); form.append('purpose', purpose)
  const cookie = who.cookie(), token = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(cookie)[1])
  const r = await fetch(w.base + '/admin/bio/image', { method: 'POST', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', Cookie: cookie, 'X-XSRF-TOKEN': token }, body: form, redirect: 'manual' })
  const text = await r.text(); if (r.status >= 500) assert.fail(text.slice(0, 300) + w.log())
  let json = null; try { json = JSON.parse(text) } catch {}
  return { status: r.status, json, text }
}
const plain = (wd, h, colour = '#8a5a33') => sharp({ create: { width: wd, height: h, channels: 3, background: colour } })
const noise = (wd, h) => sharp(randomBytes(wd * h * 3), { raw: { width: wd, height: h, channels: 3 } })
const stored = (path) => sharp(join(disk, path)).metadata()

describe('what is taken', () => {
  test('a big photograph with its camera notes is kept small, as WebP only, upright and without them', async () => {
    // Held upright by the phone, stored lying down: orientation 6
    const photo = await sharp(await noise(400, 300).png().toBuffer()).resize(4000, 3000).jpeg({ quality: 80 }).withMetadata({ orientation: 6 }).toBuffer()
    for (const [purpose, side] of [['logo', 512], ['cover', 1280], ['photo', 960]]) {
      const r = await send(a, photo, purpose); assert.equal(r.status, 200, r.text)
      const m = await stored(r.json.path); assert.equal(m.format, 'webp'); assert.deepEqual([m.width, m.height], [Math.round(side * 0.75), side]); assert.equal(m.exif, undefined); assert.equal(m.orientation, undefined)
      assert.equal(r.json.bytes, statSync(join(disk, r.json.path)).size); assert.match(r.json.path, /^bio\/1\/[a-f0-9]{40}\.webp$/)
    }
    assert.ok(folder(1).every((n) => n.endsWith('.webp')), 'the original is not kept')
  })
  test('a transparent logo stays transparent, a tiny picture is not enlarged, and the same file twice is one file', async () => {
    const logo = await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><circle cx="150" cy="150" r="140" fill="#7a5a2e"/></svg>') }]).png().toBuffer()
    const r = await send(a, logo, 'logo', 'logo.png'); assert.equal(r.status, 200, r.text); assert.equal((await stored(r.json.path)).hasAlpha, true)
    const count = folder(1).length, again = await send(a, logo, 'logo'); assert.equal(again.json.path, r.json.path); assert.equal(folder(1).length, count)
    const tiny = await send(a, await plain(12, 9).png().toBuffer()); assert.deepEqual([tiny.json.w, tiny.json.h], [12, 9])
  })
  test('what is not a picture is refused by its bytes, not its name; SVG with a kind word', async () => {
    const count = folder(1).length
    for (const bytes of [Buffer.from('<?php echo 1;'), Buffer.from('GIF89a' + 'x'.repeat(40)), Buffer.from([0xff, 0xd8, 0xff, 1, 2, 3])]) { const r = await send(a, bytes); assert.equal(r.status, 422, r.text); assert.match(r.json.errors.image[0], /صورة/) }
    const svg = await send(a, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'logo', 'a.png'); assert.equal(svg.status, 422); assert.match(svg.json.errors.image[0], /SVG/)
    const big = await send(a, Buffer.concat([await plain(10, 10).jpeg().toBuffer(), Buffer.alloc(5 * 1024 * 1024)])); assert.equal(big.status, 422); assert.equal(folder(1).length, count)
  })
})

describe('whose they are', () => {
  test('a picture of the neighbour is not saved into a page, nor is one drawn from it', async () => {
    const theirs = (await send(b, await plain(100, 100, '#123456').png().toBuffer())).json.path
    assert.match(theirs, /^bio\/2\//)
    const p = (await a.get('/admin/bio', { status: 200 })).json.props.page
    const d = { ...p.draft, header: { ...p.draft.header, logo: theirs }, blocks: [{ id: 'g', type: 'gallery', data: { images: [{ image: theirs }] } }] }
    const saved = (await a.put('/admin/bio/draft', { draft: d, revision: p.revision }, ok)).json.page.draft
    assert.equal(saved.header.logo, undefined, 'a header picture that is not the shop\'s is not kept at all'); assert.equal(saved.blocks[0].data.images[0].image, '')
    // And a document that names it all the same (an old copy put back) draws nothing of it
    await a.post('/admin/bio/publish', { revision: p.revision + 1 }, ok)
    await w.q('update bio_versions set payload = $1 where business_id = 1', [JSON.stringify(d)])
    assert.doesNotMatch(await (await fetch(w.base + '/l/pictures')).text(), /bio\/2\//)
    for (const path of ['bio/1/../2/x.webp', 'products/a.jpg', 'https://evil.example/x.webp']) assert.equal((await a.put('/admin/bio/draft', { draft: { ...saved, header: { ...saved.header, logo: path } }, revision: p.revision + 1 }, { headers: ok.headers })).status, 422, path)
  })
  test('someone without the permission uploads nothing', async () => {
    const cashier = await w.as('cashier_a'), before = folder(1).length
    assert.notEqual((await send(cashier, await plain(20, 20).png().toBuffer())).status, 200); assert.equal(folder(1).length, before)
  })
  test('the page serves what was uploaded, with its size written so nothing jumps', async () => {
    const up = (await send(a, await plain(900, 600, '#334455').jpeg().toBuffer())).json
    const p = (await a.get('/admin/bio', { status: 200 })).json.props.page
    const s = (await a.put('/admin/bio/draft', { draft: { ...p.draft, blocks: [{ id: 'i', type: 'image', data: { image: up.path, alt: 'x', focus: { x: 20, y: 30, fit: 'cover' } } }] }, revision: p.revision }, ok)).json.page
    await a.post('/admin/bio/publish', { revision: s.revision }, ok)
    const html = await (await fetch(w.base + '/l/pictures')).text()
    assert.match(html, new RegExp(`<img class="f20-30" src="${w.base}/storage/${up.path}" alt="x" width="900" height="600" loading="lazy" decoding="async">`)); assert.match(html, /img\.f20-30\{object-position:20% 30%\}/)
  })
})

describe('how many, and for how long', () => {
  const age = (name, days) => { const t = new Date(Date.now() - days * 86400e3); utimesSync(join(disk, 'bio/1', name), t, t) }
  const fake = (i, size = 10) => { const n = createHash('sha1').update('f' + i).digest('hex') + '.webp'; writeFileSync(join(disk, 'bio/1', n), Buffer.alloc(size)); return n }
  test('what no draft and no kept version names goes after seven days; what is named stays for ever', async () => {
    const draft = (await a.get('/admin/bio', { status: 200 })).json.props.page.draft, named = draft.blocks[0].data.image.split('/')[2]
    const old = fake(1), young = fake(2)
    age(old, 8); age(young, 6); age(named, 400)
    assert.equal((await send(a, await plain(31, 31).png().toBuffer())).status, 200)
    const left = folder(1); assert.ok(!left.includes(old)); assert.ok(left.includes(young)); assert.ok(left.includes(named))
  })
  test('forty pictures, then a plain word; and the page says how much is used', async () => {
    for (const n of folder(1)) age(n, 0)
    for (let i = 10; folder(1).length < 40; i++) fake(i)
    const r = await send(a, await plain(33, 33).png().toBuffer()); assert.equal(r.status, 422); assert.match(r.json.errors.image[0], /40 صورة أو 8 م\.ب/)
    const images = (await a.get('/admin/bio', { status: 200 })).json.props.images; assert.deepEqual([images.count, images.most, images.mostBytes], [40, 40, 8 * 1024 * 1024])
    // The unnamed ones an hour old make room when it is needed
    for (const n of folder(1)) age(n, 0.1)
    assert.equal((await send(a, await plain(34, 34).png().toBuffer())).status, 200); assert.ok(folder(1).length < 40)
  })
  test('eight megabytes, counted before the writing, and two at once do not pass it together', async () => {
    const used = folder(1).reduce((s, n) => s + statSync(join(disk, 'bio/1', n)).size, 0)
    fake(500, 8 * 1024 * 1024 - used - 1000)
    const [x, y] = await Promise.all([noise(300, 300), noise(301, 301)].map(async (i) => send(a, await i.png().toBuffer())))
    assert.deepEqual([x.status, y.status], [422, 422])
    assert.ok(folder(1).reduce((s, n) => s + statSync(join(disk, 'bio/1', n)).size, 0) <= 8 * 1024 * 1024)
  })
})
