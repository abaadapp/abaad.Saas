// The links page as a customer sees it: /l/{name}, without a session and without a script.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2,3,4' } })
// The server's own files that need neither a database nor settings, read as the server reads them
await import(createRequire(resolve(import.meta.dirname, '../server/package.json')).resolve('@poppinss/ts-exec'))
const TS = (f) => import(resolve(import.meta.dirname, '../server/app/bio', f))
await w.q("update plans set code = 'basic', capabilities = '[]'")
await w.q("update businesses set phone = '90000001' where id = 1"); await w.q("delete from settings where business_id = 1 and key in ('allow_negative_stock', 'store_whatsapp', 'store_instagram')")
const cat = (await w.one("insert into categories (business_id, name, name_en, created_at, updated_at) values (1, 'مشروبات', 'Drinks', now(), now()) returning id")).id
/** A product of the shop. Cost and quantity are numbers found nowhere else, so that the page can be searched for them */
const product = async (name, more = {}) => (await w.one(`insert into products (business_id, name, name_en, price, cost, quantity, alert_qty, discount, active, published, tracks_stock, category_id, created_at, updated_at) values ($1, $2, $3, $4, 7.913, $5, 0, $6, $7, $8, true, $9, now(), now()) returning id`, [more.shop ?? 1, name, more.en ?? null, more.price ?? '4.500', more.quantity ?? 48213, more.discount ?? 0, more.active ?? true, more.published ?? true, more.shop ? null : cat])).id
const P = { plain: await product('قهوة إثيوبيا', { en: 'Ethiopia coffee' }), cut: await product('بن مخفّض', { price: '10.000', discount: 15 }), gone: await product('كبسولات نافدة', { quantity: 0 }), off: await product('منتج موقوف', { active: false }), hidden: await product('ورق تغليف داخلي', { published: false }), sizes: await product('قهوة بمقاسات'), theirs: await product('منتج الجار', { shop: 2 }) }
await w.q("insert into product_variants (business_id, product_id, name, price, active, created_at, updated_at) values (1, $1, 'كبير', 6.000, true, now(), now()), (1, $1, 'صغير', 2.250, true, now(), now()), (1, $1, 'قديم', 1.000, false, now(), now())", [P.sizes])
const a = await w.as('admin_a')
let draft = (await a.post('/admin/bio', { handle: 'sidra' }, { headers: { Accept: 'application/json' } })).json.page.draft
/** Publishing belongs to a later part: here its row is written as that part will write it */
let number = 0
const publish = async (payload, shop = 1) => {
  const page = await w.one('select id from bio_pages where business_id = $1', [shop]), v = await w.one('insert into bio_versions (bio_page_id, business_id, number, payload, published_at, created_at, updated_at) values ($1, $2, $3, $4, now(), now(), now()) returning id', [page.id, shop, ++number, JSON.stringify(payload)])
  await w.q('update bio_pages set published_version_id = $2 where id = $1', [page.id, v.id])
}
const open = async (path = '/l/sidra') => { const r = await fetch(w.base + path, { redirect: 'manual' }), text = await r.text(); if (r.status >= 500) assert.fail(text.slice(0, 300) + w.log()); return { status: r.status, text, headers: r.headers, location: r.headers.get('location') } }
const block = (type, data, id = type.slice(0, 8)) => ({ id, type, hidden: false, data })
const show = async (blocks, more = {}) => { await publish({ ...draft, ...more, blocks }); return (await open()).text }
const items = (html) => [...html.matchAll(/<li( class="gone")?><div class="photo">.*?<h3>(.*?)<\/h3><div class="buy"><span class="num">(.*?)<\/span>(.*?)<\/div><\/div><\/li>/g)].map(([, gone, name, price, rest]) => ({ name, price, gone: !!gone, order: /href="([^"]*)"/.exec(rest)?.[1].replaceAll('&amp;', '&') ?? null, rest }))

describe('what is served', () => {
  test('a draft reaches nobody; a published page does, on the smallest plan, with no script and no cookie', async () => {
    assert.equal((await open()).status, 404); await publish({ ...draft, header: { ...draft.header, name: 'محمصة سدرة' } })
    const r = await open(); assert.equal(r.status, 200); assert.match(r.text, /<h1>محمصة سدرة<\/h1>/); assert.doesNotMatch(r.text, /<script|\son\w+=|javascript:/i); assert.equal(r.headers.get('set-cookie'), null)
    assert.match(r.headers.get('content-security-policy'), /default-src 'none'.*frame-ancestors 'self'/); assert.doesNotMatch(r.headers.get('content-security-policy'), /script-src|unsafe/)
    await a.put('/admin/bio/draft', { draft: { ...draft, header: { ...draft.header, name: 'اسم لم يُنشر' } }, revision: 1 }, { headers: { Accept: 'application/json' }, status: 200 }); assert.doesNotMatch((await open()).text, /لم يُنشر/)
  })
  test('paused, stopped, ended, or not let in: the same 404, and nothing is deleted', async () => {
    const missing = (await open('/l/nobody-here')).text
    for (const [id, name] of [[3, 'ended'], [4, 'stopped'], [5, 'not-let-in']]) { await w.q("insert into bio_pages (business_id, handle, draft) values ($1, $2, '{}')", [id, name]); await publish(draft, id); const r = await open('/l/' + name); assert.equal(r.status, 404, name); assert.equal(r.text, missing) }
    await w.q('update bio_pages set paused = true where business_id = 1'); const r = await open(); assert.equal(r.status, 404); assert.equal(r.text, missing); await w.q('update bio_pages set paused = false where business_id = 1'); assert.equal((await open()).status, 200)
  })
  test('the old name goes to the new one for now, and back when the shop goes back', async () => {
    const to = (handle) => a.put('/admin/bio/handle', { handle }, { headers: { Accept: 'application/json' }, status: 200 })
    await to('sidra-new'); let r = await open('/l/sidra?utm_source=ig&x=%2F%2Fevil.example'); assert.equal(r.status, 302); assert.equal(r.location, `${w.base}/l/sidra-new?utm_source=ig&x=%2F%2Fevil.example`); assert.equal((await open('/l/sidra-new')).status, 200)
    await w.q('update bio_pages set paused = true where business_id = 1'); assert.equal((await open('/l/sidra')).status, 404); await w.q('update bio_pages set paused = false where business_id = 1')
    await to('sidra'); assert.equal((await open('/l/sidra')).status, 200); r = await open('/l/sidra-new'); assert.deepEqual([r.status, r.location], [302, `${w.base}/l/sidra`]); assert.equal((await open('/l/SIDRA')).location, `${w.base}/l/sidra`)
  })
  test('one address does not ask without end', async () => { let last; for (let i = 0; i < 245 && last !== 429; i++) last = (await open('/l/nobody-here')).status; assert.equal(last, 429); await w.calm() })
})

describe('products, as they are now', () => {
  const pick = (more = {}) => [block('whatsapp', { text: 'اطلب', number: '96890000009', message: '' }), block('products', { title: 'منتجات', view: 'grid', ids: [P.sizes, P.plain, P.cut, P.gone, P.off, P.hidden, P.theirs], order: true, ...more })]
  test('in the order of the shop; stopped, internal and a neighbour\'s are not there; sold out is said and has no button', async () => {
    const got = items(await show(pick())); assert.deepEqual(got.map((x) => [x.name, x.price, x.gone]), [['قهوة بمقاسات', 'من 2.250 ر.ع', false], ['قهوة إثيوبيا', '4.500 ر.ع', false], ['بن مخفّض', '8.500 ر.ع', false], ['كبسولات نافدة', '4.500 ر.ع', true]]) // 10.000 less 15% = 8.500
    assert.equal(got[3].order, null); assert.match(got[3].rest, /نفد/)
    const u = new URL(got[1].order); assert.equal(u.origin + u.pathname, 'https://wa.me/96890000009'); assert.equal(u.searchParams.get('text'), 'السلام عليكم، أريد طلب: قهوة إثيوبيا — 4.500 ر.ع')
  })
  test('neither the quantity nor the cost is anywhere in the page', async () => { const html = await show([...pick(), block('menu', { title: 'القائمة', category_id: cat })]); for (const secret of ['48213', '7.913', 'quantity', 'cost']) assert.ok(!html.includes(secret), secret) })
  test('a price changes, a product stops, another runs out: seen at the next opening, without publishing', async () => {
    await show(pick()); await w.q('update products set price = 5.125 where id = $1', [P.plain]); await w.q('update products set active = false where id = $1', [P.cut]); await w.q('update products set quantity = 0 where id = $1', [P.sizes])
    assert.deepEqual(items((await open()).text).map((x) => [x.name, x.price, x.order !== null]), [['قهوة بمقاسات', 'من 2.250 ر.ع', false], ['قهوة إثيوبيا', '5.125 ر.ع', true], ['كبسولات نافدة', '4.500 ر.ع', false]])
    await w.q('update products set price = 4.500 where id = $1', [P.plain]); await w.q('update products set active = true where id = $1', [P.cut]); await w.q('update products set quantity = 48213 where id = $1', [P.sizes])
  })
  test('without the button; without a number on the page the shop\'s own is asked', async () => {
    assert.ok(items(await show(pick({ order: false }))).every((x) => x.order === null))
    assert.match(items(await show(pick().slice(1)))[1].order, /^https:\/\/wa\.me\/96890000001\?/)
  })
  test('a list of prices: the category of the shop, in the language of the page', async () => {
    const html = await show([block('menu', { title: 'Menu', category_id: cat })], { page: { ...draft.page, locale: 'en' } }), rows = [...html.matchAll(/<li><span>(.*?)<\/span><span(?: class="num")?>(.*?)<\/span><\/li>/g)].map((m) => [m[1], m[2]])
    assert.ok(rows.some(([n, p]) => n === 'Ethiopia coffee' && p === '4.500 OMR')); assert.ok(rows.some(([, p]) => p === 'Out of stock')); assert.equal(rows.length, 4); assert.match(html, /<html lang="en" dir="ltr">/)
  })
})

describe('the eleven blocks', () => {
  test('all of them, in the order of the shop, once each', async () => {
    const days = Object.fromEntries(['sat', 'sun', 'mon', 'tue', 'wed', 'thu'].map((d) => [d, [['08:00', '13:00'], ['16:00', '23:00']]]))
    const all = [block('offer', { text: 'خصم 10%', url: 'https://x.example/?a=1&b=2', ends_at: '2099-12-31T23:59' }), block('whatsapp', { text: 'اطلب عبر واتساب', number: '96890000009', message: 'السلام عليكم & أهلًا' }), block('link', { text: 'القائمة', url: 'https://x.example' }), block('social', { accounts: [{ network: 'tiktok', handle: 'sidra.om' }] }), block('products', { ids: [P.plain] }), block('menu', { category_id: cat }), block('divider', { shape: 'dots' }), block('hours', { days, note: 'في رمضان يتغير الدوام' }), block('delivery', { areas: [{ name: 'مسقط', fee: '1.5', duration: 'نفس اليوم' }, { name: 'الخوض', fee: '0', duration: '' }] }), block('map', { title: 'الخوض', url: 'https://maps.example/x' }), block('registration', { kind: 'cr', number: '1234567' })]
    const html = await show(all); for (let i = 0; i < 11; i++) assert.equal(html.split(new RegExp(`class="[^"]*\\bo${i}"`)).length, 2, all[i].type)
    for (const s of ['https://x.example/?a=1&amp;b=2', 'حتى 31 ديسمبر', 'https://wa.me/96890000009?text=%D8%A7', 'https://www.tiktok.com/@sidra.om', 'السبت إلى الخميس', '8:00 ص – 1:00 م<br>4:00 م – 11:00 م', '<span>الجمعة</span><span class="num">مغلق</span>', 'في رمضان', '1.500 ر.ع', 'مجاني', 'نفس اليوم', 'سجل تجاري 1234567']) assert.ok(html.includes(s), s)
  })
  test('an empty one is not drawn, a hidden one neither, and an offer leaves at its hour', async () => {
    const empty = [block('whatsapp', { text: 'زر', number: '968', message: '' }), ...['link', 'products', 'menu', 'offer', 'social', 'map', 'hours', 'delivery', 'registration'].map((t) => block(t, {}))], html = await show([...empty, block('offer', { text: 'انتهى', ends_at: '2026-01-01T00:00' }, 'past'), { ...block('link', { text: 'مخفي', url: 'https://x.example' }, 'hid'), hidden: true }])
    assert.doesNotMatch(html, /class="[^"]*\bo0"/); assert.doesNotMatch(html, /انتهى|مخفي/)
  })
  test('what a merchant writes stays text, and a page that came back from a tampered copy too', async () => {
    const evil = '"><script>alert(1)</script>', html = await show([block('link', { text: 'سليم & "مقتبس" <3', url: 'https://ok.example' }, 'ok'), block('link', { text: 'سيئ', url: 'javascript:alert(1)' }, 'bad'), block('registration', { number: evil }, 'reg'), block('unknown', {}, 'u'), block('divider', { shape: '"><script>' }, 'd')], { header: { ...draft.header, name: evil }, look: { ...draft.look, accent: 'red}body{display:none' } })
    assert.doesNotMatch(html, /<script|javascript:|display:none|سيئ/); assert.ok(html.includes('سليم &amp; &quot;مقتبس&quot; &lt;3')); assert.ok(html.includes('https://ok.example'))
  })
  test('a number half written is an empty block, never the number of somebody else', async () => {
    for (const number of ['968', '9689000', '9689000000', '900000', '900000011']) assert.doesNotMatch(await show([block('whatsapp', { text: 'اطلب', number, message: '' })]), /wa\.me/, number)
    for (const [number, to] of [['90000009', '96890000009'], ['96890000009', '96890000009'], ['0096890000009', '96890000009'], ['971500000001', '971500000001'], ['96800009', '96896800009']]) assert.ok((await show([block('whatsapp', { text: 'اطلب', number, message: '' })])).includes(`https://wa.me/${to}"`), number)
  })
  test('an offer names the last day on which it stands, and its hour when it has one', async () => {
    for (const [ends_at, says] of [['2099-01-05T00:00', 'حتى 4 يناير<'], ['2099-01-05T23:59', 'حتى 5 يناير<'], ['2099-01-05T10:00', 'حتى 5 يناير 10:00 ص<'], ['2099-01-01T00:00', 'حتى 31 ديسمبر<']]) assert.ok((await show([block('offer', { text: 'عرض', ends_at })])).includes(says), ends_at)
  })
  test('half an emoji does not take the page away', async () => {
    const message = 'مرحبا \ud83d', saved = await a.put('/admin/bio/draft', { draft: { ...draft, blocks: [block('whatsapp', { message })] }, revision: (await a.get('/admin/bio', { headers: { Accept: 'application/json' } })).json.page.revision }, { headers: { Accept: 'application/json' }, status: 200 }); assert.equal(saved.json.page.draft.blocks[0].data.message, 'مرحبا')
    assert.match(await show([block('whatsapp', { text: 'اطلب 👍', number: '96890000009', message })]), /اطلب 👍/)
  })
  test('the heaviest page of menus does not hold the server', async () => {
    const big = (await w.one("insert into categories (business_id, name, created_at, updated_at) values (1, 'كبير', now(), now()) returning id")).id
    await w.q("insert into products (business_id, name, price, cost, quantity, alert_qty, discount, active, published, tracks_stock, category_id, image, created_at, updated_at) select 1, 'صنف ' || g, 1, 1, 5, 0, 0, true, true, true, $1, 'products/' || g || '.jpg', now(), now() from generate_series(1, 300) g", [big])
    const html = await show(Array.from({ length: 40 }, (_, i) => block('menu', { title: '', category_id: big }, 'm' + i))); assert.equal(html.match(/<li>/g).length, 400); assert.ok(!html.includes('/storage/'))
    let best = 1e9; for (let i = 0; i < 5; i++) { const t = performance.now(); await open(); best = Math.min(best, performance.now() - t) } assert.ok(best < 250, `${best.toFixed(0)} ms`)
  })
  test('what is shared: title, description, address', async () => { const html = await show([], { page: { ...draft.page, title: 'عنوان "المشاركة"', description: 'وصف' } }); for (const s of ['<title>عنوان &quot;المشاركة&quot;</title>', 'property="og:description" content="وصف"', `property="og:url" content="${w.base}/l/sidra"`]) assert.ok(html.includes(s), s); assert.doesNotMatch(html, /noindex/) })
})

describe('hours, at a moment of the test\'s choosing', async () => {
  const { muscat, stateAt } = await TS('hours.js'), days = { sat: [['09:00', '13:00'], ['16:00', '02:00']], sun: [['09:00', '13:00']], mon: [['00:00', '00:00']], tue: [['00:00', '00:00']], wed: [], thu: [], fri: [] }
  // 2 January 2027 is a Saturday. The hour is Muscat's: four hours ahead of the one given here
  const at = (muscatTime, closed = null) => { const s = stateAt(days, closed, muscat(new Date(`${muscatTime}:00+04:00`))); return [s.open, s.until] }
  for (const [time, want, closed] of [['2027-01-02T08:59', [false, null]], ['2027-01-02T09:00', [true, 780]], ['2027-01-02T12:59', [true, 780]], ['2027-01-02T13:00', [false, null]], ['2027-01-02T16:00', [true, 120]], ['2027-01-02T23:59', [true, 120]], ['2027-01-03T00:30', [true, 120]], ['2027-01-03T02:00', [false, null]], ['2027-01-03T10:00', [true, 780]], ['2027-01-04T10:00', [true, null]], ['2027-01-05T10:00', [true, 0]], ['2027-01-06T10:00', [false, null]], ['2027-01-02T10:00', [false, null], '2027-01-02'], ['2027-01-03T00:30', [false, null], '2027-01-02'], ['2027-01-03T10:00', [true, 780], '2027-01-02']])
    test(`${time}${closed ? ', closed by hand on ' + closed : ''}: ${want}`, () => assert.deepEqual(at(time, closed), want))
})

describe('colours and fonts', async () => {
  const { contrast, FONTS_AT, fontFaces, LOOK, variables } = await TS('theme.js'), { FONTS_AR, FONTS_EN } = await TS('document.js')
  const look = { key: 'safi', background: null, accent: null, font_ar: 'plex', font_en: 'plex', corners: 'mid', button: 'fill' }, vars = (more) => variables({ ...look, ...more }, { avatar: 'circle' })
  test('the measure itself: black on white is 21, and a pair worked out by hand', () => { assert.equal(contrast('#000000', '#ffffff'), 21); assert.equal(contrast('#777777', '#ffffff').toFixed(2), '4.48') })
  test('the six looks are read as they are', () => {
    for (const key of Object.keys(LOOK)) { const v = vars({ key }); for (const [text, on] of [['ink', 'card'], ['ink', 'tile'], ['soft', 'card'], ['soft', 'tile'], ['on-accent', 'accent'], ['on-ground', 'ground'], ['accent-on-ground', 'ground'], ['open', 'card'], ['shut', 'card']]) assert.ok(contrast(v[text], v[on]) >= 4.5, `${key}: ${text} on ${on} is ${contrast(v[text], v[on]).toFixed(2)}`) }
  })
  test('any colour of the merchant, as the main one or behind the page, carries a text of 4.5 and more', () => {
    const steps = [0, 51, 102, 119, 128, 153, 204, 255], hex = (n) => n.toString(16).padStart(2, '0'); let n = 0
    for (const r of steps) for (const g of steps) for (const b of steps) { const c = `#${hex(r)}${hex(g)}${hex(b)}`; for (const key of ['safi', 'layl']) { const v = vars({ key, accent: c, background: c }); for (const [text, on] of [['on-accent', 'accent'], ['on-ground', 'ground'], ['accent-on-ground', 'ground']]) { assert.ok(contrast(v[text], v[on]) >= 4.5, `${c} ${text}`); n++ } } }
    assert.equal(n, 512 * 6)
  })
  test('every font is a file of ours with its licence, and a page names the two that were chosen alone', async () => {
    const dir = resolve(import.meta.dirname, '../../public', FONTS_AT.slice(1)), licences = readdirSync(join(dir, 'licenses')); assert.equal(licences.length, 12); for (const f of licences) assert.match(readFileSync(join(dir, 'licenses', f), 'utf8'), /SIL OPEN FONT LICENSE Version 1\.1/i, f)
    const files = (l) => [...new Set([...fontFaces(l).matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].slice(FONTS_AT.length + 1)))], used = new Set()
    for (const font_ar of Object.keys(FONTS_AR)) for (const font_en of Object.keys(FONTS_EN)) for (const f of files({ font_ar, font_en })) { used.add(f); assert.ok(f.startsWith(`ar-${font_ar}-`) || f.startsWith(`en-${font_en}-`), f); assert.equal(readFileSync(join(dir, f)).subarray(0, 4).toString(), 'wOF2', f) }
    assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.woff2')).filter((f) => !used.has(f)), []); assert.ok(existsSync(dir))
    const html = await show([], { look: { ...draft.look, font_ar: 'cairo', font_en: 'playfair' } }); assert.doesNotMatch(html, /googleapis|gstatic/); assert.deepEqual([...new Set([...html.matchAll(/\/fonts\/bio\/(\w+-\w+)-/g)].map((m) => m[1]))].sort(), ['ar-cairo', 'en-playfair'])
    const r = await fetch(`${w.base}${FONTS_AT}/ar-cairo-400.woff2`); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /woff2/)
  })
})

test('the preview of a draft is the same drawing: a number on each block, and no search engine', async () => {
  const { render } = await TS('render.js'), v = { locale: 'ar', t: (x) => x, look: { key: 'safi', background: null, accent: null, font_ar: 'plex', font_en: 'plex', corners: 'mid', button: 'fill' }, badge: true, header: { name: 'أ', bio: '', place: '', shape: 'center', avatar: 'circle', logo: null, state: null, links: [] }, share: { title: 'أ', description: '', image: null }, blocks: [{ id: 'b7', type: 'link', data: { text: 'رابط', url: 'https://x.example' } }], empty: [] }
  const url = 'https://x.example/l/a', [page, preview] = [false, true].map((p) => render(v, { url, preview: p }).html); assert.match(preview, /data-block="b7"/); assert.match(preview, /noindex/); assert.doesNotMatch(page, /data-block|noindex/)
  assert.equal(preview.replace(/ data-block="\w+"/g, '').replace('<meta name="robots" content="noindex,nofollow">', ''), page.replace(`<link rel="canonical" href="${url}">`, ''))
})
