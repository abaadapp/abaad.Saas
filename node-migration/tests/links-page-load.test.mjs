// The heaviest page a shop can make must not hold the server that also sells: what is past the cap is not read, and no block is read twice.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

test('38 price lists of 200, and 20 lists of delivery, open within a few times of an ordinary page', async () => {
  const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1' } }), a = await w.as('admin_a'), ok = { headers: { Accept: 'application/json' }, status: 200 }
  const cats = (await w.q("insert into categories (business_id, name) select 1, 'c' || g from generate_series(1, 38) g returning id")).map((r) => Number(r.id))
  await w.q("insert into products (business_id, name, category_id, price, active, published, created_at, updated_at) select 1, 'منتج ' || g, ($1::bigint[])[1 + g % 38], 1, true, true, now(), now() from generate_series(1, 7600) g", [cats])
  await a.post('/admin/bio', { handle: 'heavy', kind: 'shop' }, ok)
  const open = async (blocks) => {
    const now = (await a.get('/admin/bio', { status: 200 })).json.props.page, s = (await a.put('/admin/bio/draft', { draft: { ...now.draft, blocks }, revision: now.revision }, ok)).json.page; await a.post('/admin/bio/publish', { revision: s.revision }, ok)
    let best = Infinity, html; for (let i = 0; i < 25; i++) { const t = performance.now(), r = await fetch(w.base + '/l/heavy'); assert.equal(r.status, 200); html = await r.text(); best = Math.min(best, performance.now() - t) } return { best, html }
  }
  const light = await open([{ id: 'x', type: 'link', hidden: false, data: { text: 'a', url: 'https://x.example' } }])
  const menus = await open(cats.map((c, i) => ({ id: 'm' + i, type: 'menu', hidden: false, data: { title: 'm', category_id: c } }))), areas = await open(Array.from({ length: 20 }, (_, i) => ({ id: 'd' + i, type: 'delivery', hidden: false, data: { title: 'd', areas: Array.from({ length: 30 }, (_, k) => ({ name: 'منطقة ' + k, fee: '1.500', duration: 'يوم' })) } })))
  // A story of one shop: 300 arrive together, each gets the page, and the last of them does not wait for 300 drawings
  const t = performance.now(), all = await Promise.all(Array.from({ length: 300 }, async () => { const r = await fetch(w.base + '/l/heavy'); return r.status === 200 && (await r.text()) === areas.html })); assert.ok(all.every(Boolean)); assert.ok(performance.now() - t < areas.best * 100, `300 together took ${performance.now() - t} ms, one ${areas.best} ms`)
  await w.q('update bio_pages set paused = true where business_id = 1'); assert.equal((await fetch(w.base + '/l/heavy')).status, 404, 'nothing is kept after it is sent')
  assert.equal(menus.html.match(/منتج \d+/g).length, 400, 'the cap of the page')
  assert.ok(menus.best < light.best * 7, `price lists ${menus.best} ms, ordinary ${light.best} ms`); assert.ok(areas.best < light.best * 5, `delivery ${areas.best} ms, ordinary ${light.best} ms`)
})
