// صفحتي: what is counted, what is not, where a pressed link leads, how little is written, and who may read it.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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
/** What a browser sends by itself when a link with ping is pressed */
const press = async (path, headers = {}) => { const r = await get(path, { 'Content-Type': 'text/ping', 'Ping-To': 'https://evil.example/', ...headers }, { method: 'POST', body: 'PING' }); assert.ok(r.status < 500, w.log()); return r.status }
/** [href, ping without the address of the page] of every link of the body */
const links = (html) => [...html.slice(html.indexOf('<body')).matchAll(/<a\b[^>]*? href="([^"]*)"(?: ping="([^"]*)")?/g)].map((m) => [m[1].replaceAll('&amp;', '&'), m[2]?.replace('/l/sidra/', '') ?? null])
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/** Past the interval of writing */
const written = () => sleep(1600)
const counts = async (shop = 1) => Object.fromEntries((await w.q('select kind, key, sum(count)::int n from bio_visits where business_id = $1 group by 1, 2', [shop])).map((r) => [r.key === '' ? r.kind : `${r.kind} ${r.key}`, r.n]))
const clear = async () => { await written(); await w.q('delete from bio_visits') }
const stats = async (who) => (await who.get('/admin/bio/stats', ok)).json

describe('a pressed link', () => {
  test('every link keeps its real address, with our ping beside it; the preview has neither', async () => {
    const got = links(await open()).filter(([, ping]) => !ping?.startsWith('instagram'))
    assert.deepEqual(got.map(([, ping]) => ping), ['whatsapp/wa/0', 'link/li/0', 'link/tl/0', 'social/so/0', `order/pr/${bean}`])
    assert.match(got[0][0], /^https:\/\/wa\.me\/96890000009\?text=/); assert.equal(got[1][0], 'https://menu.example/قائمة?a=1&b=2'); assert.equal(got[2][0], 'tel:+96890000001'); assert.equal(got[3][0], 'https://www.tiktok.com/@sidra.om'); assert.match(decodeURIComponent(got[4][0]), /wa\.me\/96890000009\?text=.*بن سدرة/)
    const r = await get('/l/sidra'); assert.match(r.headers.get('content-security-policy'), /default-src 'none'; connect-src 'self';/); assert.equal(r.headers.get('set-cookie'), null)
    assert.doesNotMatch((await a.get('/admin/bio/preview', { status: 200 })).text, /ping=|\u0001/)
  })
  test('the ping takes POST text/ping only, answers 204, and finds the element in the published page', async () => {
    await clear(); const asker = { 'User-Agent': PHONE + ' asks', 'X-Forwarded-For': '198.51.100.30' }
    assert.equal(await press('/l/sidra/link/li/0', asker), 204); assert.equal(await press('/l/sidra/link/tl/0', asker), 204)
    for (const type of ['text/plain', 'application/xml']) assert.equal(await press('/l/sidra/link/li/0', { ...asker, 'Content-Type': type }), 415, type)
    assert.ok([404, 405].includes((await get('/l/sidra/link/li/0', asker)).status), 'no address of ours leads anywhere')
    // What the page does not hold, the neighbour's too: nothing is counted
    for (const path of [`order/pr/${theirs}`, 'link/pj/0', 'link/gone/0', 'link/wa/0', 'link/li/1', 'social/so/7', 'instagram/li/0']) assert.equal(await press('/l/sidra/' + path, asker), 204, path)
    assert.equal(await press('/l/nobody/link/li/0', asker), 404)
    await written(); assert.deepEqual(await counts(), { 'press link:li:0': 1, 'press link:tl:0': 1, presser: 1 }); assert.deepEqual(await counts(2), {})
  })
  test('a page that is paused counts nothing', async () => {
    await w.q('update bio_pages set paused = true where business_id = 1'); assert.equal(await press('/l/sidra/link/li/0'), 404); await w.q('update bio_pages set paused = false where business_id = 1')
  })
  test('one address does not press without end, and it takes nothing from its page openings', async () => {
    const from = { 'X-Forwarded-For': '198.51.100.99' }, all = await Promise.all(Array.from({ length: 320 }, () => press('/l/sidra/link/gone/0', from)))
    assert.equal(all.filter((s) => s === 429).length, 20); assert.equal((await get('/l/sidra', from)).status, 200)
  })
  test('a file sent to it is not written on the disk, whoever sends it and whatever it answers', async () => {
    const mine = 'left-behind-' + Math.random().toString(36).slice(2), from = { 'X-Forwarded-For': '198.51.100.98' }
    const send = (path) => { const f = new FormData(); f.append('f', new Blob([mine + 'x'.repeat(50_000)]), 'a.bin'); return get(path, from, { method: 'POST', body: f }).then((r) => r.status, () => 'cut') }
    for (const path of ['/l/sidra/link/li/0', '/l/nobody/link/li/0', '/l/sidra', '/l/a/b/c/d/e']) assert.notEqual(await send(path), 204, path)
    await sleep(300)
    const left = readdirSync(tmpdir(), { withFileTypes: true }).filter((e) => e.isFile()).filter((e) => { try { const p = join(tmpdir(), e.name); return statSync(p).size >= 50_000 && readFileSync(p).includes(mine) } catch { return false } })
    assert.deepEqual(left.map((e) => e.name), [])
  })
  test('in a real browser: the press sends the ping and reaches the destination', async (t) => {
    let chromium; try { chromium = createRequire('/x')('playwright').chromium } catch { return t.skip('no playwright on this machine') }
    await clear(); const browser = await chromium.launch()
    try {
      const context = await browser.newContext({ userAgent: PHONE }), page = await context.newPage(), refused = []
      await context.route('https://menu.example/**', (r) => r.fulfill({ contentType: 'text/html', body: '<h1>menu</h1>' }))
      page.on('console', (m) => /Content.Security.Policy/i.test(m.text()) && /connect-src|\/l\//.test(m.text()) && refused.push(m.text()))
      await page.goto(w.base + '/l/sidra'); await page.getByRole('link', { name: 'القائمة' }).click(); await page.waitForURL('https://menu.example/**')
      assert.equal(await page.textContent('h1'), 'menu')
      for (let i = 0; i < 20 && !(await counts())['press link:li:0']; i++) await sleep(300)
      assert.equal((await counts())['press link:li:0'], 1); assert.deepEqual(refused, [])
    } finally { await browser.close() }
  })
})

describe('what is counted', () => {
  test('a customer; not a robot, a preview fetcher, a prefetch or HEAD, and not the preview of the editor', async () => {
    await clear()
    for (const ua of ['WhatsApp/2.23.20.0 A', 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Mozilla/5.0 (compatible; bingbot/2.0)', 'TelegramBot (like TwitterBot)', 'curl/8.0', 'node']) { await open('/l/sidra', { 'User-Agent': ua }); await press('/l/sidra/link/li/0', { 'User-Agent': ua }) }
    await open('/l/sidra', { Purpose: 'prefetch' }); await open('/l/sidra', { 'Sec-Purpose': 'prefetch;prerender' }); await get('/l/sidra', {}, { method: 'HEAD' })
    await a.get('/admin/bio/preview', { status: 200 }); await written(); assert.deepEqual(await counts(), {})
    await open('/l/sidra', { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14; CUBOT P80) AppleWebKit/537.36 Mobile Safari/537.36 Instagram 350.0' }); await written(); assert.equal((await counts()).view, 1)
  })
  test('one address that changes its name without end is a thousand visitors at most, and stops nobody else from being counted', async () => {
    await clear(); const many = { 'X-Forwarded-For': '198.51.100.97' }
    for (let i = 0; i < 1100; i += 50) await Promise.all(Array.from({ length: 50 }, (_, j) => open('/l/jar', { ...many, 'User-Agent': `${PC} n${i + j}` })))
    await open('/l/jar', { 'X-Forwarded-For': '198.51.100.96' }); await open('/l/sidra', { 'X-Forwarded-For': '198.51.100.96' }); await written()
    const jar = await counts(2); assert.equal(jar.view, 1101); assert.equal(jar.visitor, 1001); assert.equal((await counts()).visitor, 1)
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
    await clear(); for (const p of ['link/li/0', 'link/li/0', `order/pr/${bean}`, 'social/so/0', 'link/gone/0']) await press('/l/sidra/' + p, { 'User-Agent': PHONE + ' presses' })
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
    await open(); await press('/l/sidra/link/li/0')
    const s = await stats(a), [d1, d7, d30] = s.ranges
    assert.deepEqual([d1.now.visits, d1.before.visits, d7.now.visits, d7.before.visits, d30.now.visits, d30.before.visits], [1, 5, 8, 4, 16, 10])
    assert.deepEqual(d7.top.map((x) => [x.type, x.label, x.n]), [['link', 'القائمة', 4], ['link', '', 1]]); assert.ok(d30.top.some((x) => x.label === 'بن سدرة' && x.n === 2))
    assert.deepEqual([d7.from.direct, d30.from.qr, d1.hours.reduce((x, y) => x + y), d1.device.phone], [1, 2, 1, 1])
    assert.equal(s.days.length, 30); assert.deepEqual(s.days.at(-1), { day: today(), visits: 1, visitors: s.days.at(-1).visitors, presses: 1, pressers: s.days.at(-1).pressers })
  })
  test('today is compared by the hours that are over, with the same hours of yesterday', async () => {
    await clear(); const now = new Date(Date.now() + 4 * 3600e3), h = now.getUTCHours(), yesterday = new Date(now - 86400e3).toISOString().slice(0, 10)
    if (h > 0) await w.q("insert into bio_visits values (1, $1, 'hour', $3, 6), (1, $2, 'hour', $3, 4), (1, $2, 'hour', $4, 9)", [today(), yesterday, String(h - 1), String(h)])
    assert.deepEqual((await stats(a)).ranges[0].compare, h > 0 ? { now: 6, before: 4 } : { now: 0, before: 0 })
  })
  test('the owner opening his own page is not counted, from the browser that opened the editor', async () => {
    await clear(); const r = await fetch(w.base + '/admin/bio', { headers: { Cookie: a.cookie(), 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest' }, redirect: 'manual' })
    const set = r.headers.getSetCookie().find((c) => c.startsWith('bio_owner=')) ?? assert.fail(`no cookie (${r.status})`); assert.match(set, /; Path=\/l; .*HttpOnly; SameSite=Lax/)
    const mine = { Cookie: set.split(';')[0] }, other = { Cookie: 'bio_owner=1.forged' }
    await open('/l/sidra', mine); await press('/l/sidra/link/li/0', mine); await written(); assert.deepEqual(await counts(), {})
    // of this shop only, and nobody makes his own
    await open('/l/jar', mine); await open('/l/sidra', other); await written(); assert.equal((await counts()).view, 1); assert.equal((await counts(2)).view, 1)
  })
  test('each shop its own, and only who may see the page', async () => {
    await clear(); const s = await stats(b); assert.equal(s.ranges[2].now.visits, 0); assert.deepEqual(s.ranges[2].top, []); assert.doesNotMatch(JSON.stringify(s), /سدرة|القائمة/)
    await open('/l/jar'); assert.equal((await stats(b)).ranges[0].now.visits, 1); assert.equal((await stats(b)).ranges[0].now.presses, 0)
    const cashier = await w.as('cashier_a'); assert.equal((await cashier.get('/admin/bio/stats', { headers: { Accept: 'application/json' } })).status, 403)
    w.switch('BIO_BUSINESSES', '1'); assert.equal((await b.get('/admin/bio/stats', { headers: { Accept: 'application/json' } })).status, 404); w.switch('BIO_BUSINESSES', '1,2')
  })
  test('rows past 400 days leave with the nightly housekeeping', async () => {
    await clear(); await w.q("insert into bio_visits values (1, current_date - 401, 'view', '', 1), (1, current_date - 399, 'view', '', 1)")
    const r = await w.command(`${today()} 02:30:00`, 'trash:purge'); assert.equal(r.code, 0, r.out); assert.deepEqual(await w.q('select current_date - day as ago from bio_visits'), [{ ago: 399 }])
  })
})

test('without the table the page is served as before, with no ping, and the screen is told', async () => {
  await clear(); await w.q('alter table bio_visits rename to bio_visits_away'); await written()
  const got = links(await open()); assert.ok(got.some(([href]) => href === 'https://menu.example/قائمة?a=1&b=2')); assert.ok(got.every(([, ping]) => ping === null))
  // a page opened before still pings, and writing what was counted fails without a sound
  assert.equal(await press('/l/sidra/link/li/0'), 204); await written(); assert.deepEqual(await stats(a), { ready: false })
  await w.q('alter table bio_visits_away rename to bio_visits'); await written(); assert.ok(links(await open()).some(([, ping]) => ping === 'link/li/0'))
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
