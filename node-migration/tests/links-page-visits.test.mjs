// صفحتي: what is counted, what is not, where a pressed link leads, how little is written, and who may read it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2', BIO_VISITS_EVERY: '1' } })
const ok = { headers: { Accept: 'application/json' }, status: 200 }
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const block = (id, type, data) => ({ id, type, hidden: false, data })
const bean = (await w.one("insert into products (business_id, name, price, active, published, tracks_stock, quantity, created_at, updated_at) values (1, 'بن سدرة', 4.5, true, true, false, 0, now(), now()) returning id")).id
const theirs = (await w.one("insert into products (business_id, name, price, active, published, tracks_stock, quantity, created_at, updated_at) values (2, 'منتج الجار', 1, true, true, false, 0, now(), now()) returning id")).id
const a = await w.as('admin_a'), b = await w.as('admin_b')
/** A page of the shop, published with these blocks */
const publish = async (who, handle, blocks) => {
  if ((await who.get('/admin/bio', { status: 200 })).json.props.page === null) await who.post('/admin/bio', { handle, kind: 'shop' }, ok)
  const now = (await who.get('/admin/bio', { status: 200 })).json.props.page, saved = (await who.put('/admin/bio/draft', { draft: { ...now.draft, blocks }, revision: now.revision }, ok)).json.page
  await who.post('/admin/bio/publish', { revision: saved.revision }, ok)
}
const MINE = [block('wa', 'whatsapp', { text: 'اطلب', number: '90000009', message: 'السلام عليكم' }), block('li', 'link', { text: 'القائمة', url: 'https://menu.example/قائمة?a=1&b=2' }), block('tl', 'link', { text: 'اتصل', url: 'tel:+96890000001' }),
  block('so', 'social', { accounts: [{ network: 'tiktok', handle: 'sidra.om' }] }), block('pr', 'products', { title: 'منتجاتنا', ids: [bean] })]
await publish(a, 'sidra', MINE); await publish(b, 'jar', [block('li', 'link', { text: 'رابط الجار', url: 'https://jar.example' }), block('pj', 'products', { ids: [theirs] })])

const get = (path, headers = {}, more = {}) => fetch(path.startsWith('http') ? path : w.base + path, { redirect: 'manual', ...more, headers: { 'User-Agent': PHONE, ...headers } })
const open = async (path = '/l/sidra', headers, more) => { const r = await get(path, headers, more); assert.ok(r.status < 500, w.log()); return r.text() }
const links = (html) => [...html.slice(html.indexOf('<body')).matchAll(/href="([^"]*)"/g)].map((m) => m[1].replaceAll('&amp;', '&'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/** Past the interval of writing */
const written = () => sleep(1600)
const counts = async (shop = 1) => Object.fromEntries((await w.q('select kind, key, sum(count)::int n from bio_visits where business_id = $1 group by 1, 2', [shop])).map((r) => [r.key === '' ? r.kind : `${r.kind} ${r.key}`, r.n]))
const clear = async () => { await written(); await w.q('delete from bio_visits') }
const stats = async (who) => (await who.get('/admin/bio/stats', ok)).json

describe('a pressed link', () => {
  test('leads through us by block and index; tel: stays as written; the preview has no links at all', async () => {
    const got = links(await open()), ours = got.filter((h) => h.startsWith(`${w.base}/l/sidra/`)).map((h) => h.slice(`${w.base}/l/sidra/`.length))
    assert.deepEqual(ours.filter((h) => !h.startsWith('instagram')), ['whatsapp/wa/0', 'link/li/0', 'social/so/0', `order/pr/${bean}`])
    assert.ok(got.includes('tel:+96890000001')); assert.ok(!got.some((h) => /wa\.me|tiktok\.com|menu\.example/.test(h)))
    assert.doesNotMatch((await a.get('/admin/bio/preview', { status: 200 })).text, /\/l\/sidra\/link/)
  })
  test('answers 302 to what the published page says, never to an address from the request', async () => {
    const to = async (path) => { const r = await get('/l/sidra/' + path); assert.equal(r.status, 302, path); return r.headers.get('location') }
    assert.equal(await to('link/li/0?url=https://evil.example&to=//evil.example'), new URL('https://menu.example/قائمة?a=1&b=2').href)
    assert.match(await to('whatsapp/wa/0'), /^https:\/\/wa\.me\/96890000009\?text=/); assert.equal(await to('social/so/0'), 'https://www.tiktok.com/@sidra.om')
    assert.match(decodeURIComponent(await to(`order/pr/${bean}`)), /wa\.me\/96890000009\?text=.*بن سدرة/)
    // What the page does not hold, the neighbour's too, goes back to the page
    for (const path of [`order/pr/${theirs}`, 'link/pj/0', 'link/gone/0', 'link/wa/0', 'social/so/7', 'link/tl/0', 'instagram/li/0']) assert.equal(await to(path), `${w.base}/l/sidra`, path)
    for (const path of ['/l/sidra/call/_/0', '/l/sidra/link/li/https%3A%2F%2Fevil.example', '/l/nobody/link/li/0']) assert.equal((await get(path)).status, 404, path)
  })
  test('a page that is paused leads nowhere', async () => {
    await w.q('update bio_pages set paused = true where business_id = 1'); assert.equal((await get('/l/sidra/link/li/0')).status, 404); await w.q('update bio_pages set paused = false where business_id = 1')
  })
})

describe('what is counted', () => {
  test('a customer; not a robot, a preview fetcher, a prefetch or HEAD, and not the preview of the editor', async () => {
    await clear()
    for (const ua of ['WhatsApp/2.23.20.0 A', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'TelegramBot (like TwitterBot)', 'curl/8.0', 'node']) { await open('/l/sidra', { 'User-Agent': ua }); await get('/l/sidra/link/li/0', { 'User-Agent': ua }) }
    await open('/l/sidra', { Purpose: 'prefetch' }); await open('/l/sidra', { 'Sec-Purpose': 'prefetch;prerender' }); await get('/l/sidra', {}, { method: 'HEAD' }); await get('/l/sidra/link/li/0', {}, { method: 'HEAD' })
    await a.get('/admin/bio/preview', { status: 200 }); await written(); assert.deepEqual(await counts(), {})
    await open('/l/sidra', { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; CUBOT P80) AppleWebKit/537.36 Mobile Safari/537.36 Instagram 350.0' }); await written(); assert.equal((await counts()).view, 1)
  })
  test('the day and hour of Muscat, one visitor once a day, where they came from and what they hold', async () => {
    await clear()
    // another network than the tests above: its visitors are new today
    const from = (path, more = {}) => open(path, { 'X-Forwarded-For': '198.51.100.20', ...more })
    await from('/l/sidra', { Referer: 'https://l.instagram.com/' }); await from('/l/sidra', { Referer: 'https://l.instagram.com/' })
    await from('/l/sidra?s=qr', { 'User-Agent': PC }); await from('/l/sidra?utm_source=ig&utm_medium=social', { 'User-Agent': PC + ' a' })
    await from('/l/sidra', { 'User-Agent': PHONE + ' Snapchat/13.0' }); await from('/l/sidra', { Referer: 'https://www.google.com.om/' }); await from('/l/sidra', { Referer: 'https://www.tiktok.com/x' })
    await from('/l/sidra', { Referer: 'https://wa.me/' }); await from('/l/sidra', { Referer: 'https://evil-instagram.com.example/' })
    await written(); const c = await counts()
    assert.deepEqual([c.view, c.visitor, c['device phone'], c['device computer']], [9, 4, 7, 2])
    assert.deepEqual([c['from instagram'], c['from qr'], c['from snapchat'], c['from google'], c['from tiktok'], c['from whatsapp'], c['from other']], [3, 1, 1, 1, 1, 1, 1])
    const hour = new Date(Date.now() + 4 * 3600e3).getUTCHours(), [row] = await w.q("select distinct day::text d, (select sum(count)::int from bio_visits where kind = 'hour' and key = any($1)) n from bio_visits", [[String(hour), String((hour + 23) % 24)]])
    assert.deepEqual(row, { d: today(), n: 9 })
  })
  test('presses by what was pressed, and who pressed once', async () => {
    await clear(); for (const p of ['link/li/0', 'link/li/0', `order/pr/${bean}`, 'social/so/0', 'link/gone/0']) await get('/l/sidra/' + p, { 'User-Agent': PHONE + ' presses' })
    await written(); assert.deepEqual(await counts(), { 'press link:li:0': 2, [`press order:pr:${bean}`]: 1, 'press social:so:tiktok': 1, presser: 1 })
  })
  test('nothing of the visitor is kept: no address, no browser, no identifier', async () => {
    await clear(); await open('/l/sidra', { 'X-Forwarded-For': '203.0.113.77', Referer: 'https://secret-referrer.example/path?q=1' }); await written()
    const all = JSON.stringify(await w.q('select * from bio_visits')); assert.doesNotMatch(all, /203\.0\.113|Mozilla|iPhone|secret-referrer/)
    assert.deepEqual((await w.q("select column_name c from information_schema.columns where table_name = 'bio_visits' order by ordinal_position")).map((r) => r.c), ['business_id', 'day', 'kind', 'key', 'count'])
  })
})

describe('what the merchant reads', () => {
  test('today, 7 and 30 days against the period before; names from the published page', async () => {
    await clear()
    const day = (n) => new Date(Date.parse(today()) - n * 86400e3).toISOString().slice(0, 10)
    for (const [ago, n] of [[1, 5], [6, 2], [7, 3], [13, 1], [29, 4], [30, 8], [59, 2], [60, 100]]) await w.q("insert into bio_visits values (1, $1, 'view', '', $2)", [day(ago), n])
    await w.q("insert into bio_visits values (1, $1, 'press', 'link:li:0', 3), (1, $1, 'press', 'link:old:0', 1), (1, $2, 'press', $3, 2), (1, $2, 'from', 'qr', 2)", [day(1), day(10), `order:pr:${bean}`])
    await open(); await get('/l/sidra/link/li/0')
    const s = await stats(a), [d1, d7, d30] = s.ranges
    assert.deepEqual([d1.now.visits, d1.before.visits, d7.now.visits, d7.before.visits, d30.now.visits, d30.before.visits], [1, 5, 8, 4, 16, 10])
    assert.deepEqual(d7.top.map((x) => [x.type, x.label, x.n]), [['link', 'القائمة', 4], ['link', '', 1]]); assert.ok(d30.top.some((x) => x.label === 'بن سدرة' && x.n === 2))
    assert.deepEqual([d7.from.direct, d30.from.qr, d1.hours.reduce((x, y) => x + y), d1.device.phone], [1, 2, 1, 1])
    assert.equal(s.days.length, 30); assert.deepEqual(s.days.at(-1), { day: today(), visits: 1, visitors: s.days.at(-1).visitors, presses: 1, pressers: s.days.at(-1).pressers })
  })
  test('each shop its own, and only who may see the page', async () => {
    const s = await stats(b); assert.equal(s.ranges[2].now.visits, 0); assert.deepEqual(s.ranges[2].top, []); assert.doesNotMatch(JSON.stringify(s), /سدرة|القائمة/)
    await open('/l/jar'); assert.equal((await stats(b)).ranges[0].now.visits, 1); assert.equal((await stats(b)).ranges[0].now.presses, 0)
    const cashier = await w.as('cashier_a'); assert.equal((await cashier.get('/admin/bio/stats', { headers: { Accept: 'application/json' } })).status, 403)
    w.switch('BIO_BUSINESSES', '1'); assert.equal((await b.get('/admin/bio/stats', { headers: { Accept: 'application/json' } })).status, 404); w.switch('BIO_BUSINESSES', '1,2')
  })
  test('rows past 400 days leave with the nightly housekeeping', async () => {
    await clear(); await w.q("insert into bio_visits values (1, current_date - 401, 'view', '', 1), (1, current_date - 399, 'view', '', 1)")
    const r = await w.command(`${today()} 02:30:00`, 'trash:purge'); assert.equal(r.code, 0, r.out); assert.deepEqual(await w.q('select current_date - day as ago from bio_visits'), [{ ago: 399 }])
  })
})

test('without the table the page is served as before, links go straight, and the screen is told', async () => {
  await clear(); await w.q('alter table bio_visits rename to bio_visits_away'); await written()
  const got = links(await open()); assert.ok(got.includes('https://menu.example/قائمة?a=1&b=2')); assert.ok(!got.some((h) => h.startsWith(`${w.base}/l/`)))
  // a page opened before still works, and writing what was counted fails without a sound
  assert.equal((await get('/l/sidra/link/li/0')).status, 302); await written(); assert.deepEqual(await stats(a), { ready: false })
  await w.q('alter table bio_visits_away rename to bio_visits'); await written(); assert.ok(links(await open()).includes(`${w.base}/l/sidra/link/li/0`))
})

// The last of the file: it stops the server
test('500 visits are no write each: they wait in memory, and a clean stop writes them in one', async () => {
  await clear(); await w.q('create table writes (n serial); create function note_write() returns trigger language plpgsql as $$ begin insert into writes default values; return null; end $$; create trigger w after insert on bio_visits for each statement execute function note_write()')
  w.switch('BIO_VISITS_EVERY', '600')
  for (let i = 0; i < 20; i++) await Promise.all(Array.from({ length: 25 }, () => open()))
  assert.equal((await w.one('select count(*)::int n from writes')).n, 0); assert.equal((await stats(a)).ranges[0].now.visits, 500)
  assert.equal(await w.stop(), 0)
  assert.equal((await w.one('select count(*)::int n from writes')).n, 1); assert.equal((await counts()).view, 500)
})
