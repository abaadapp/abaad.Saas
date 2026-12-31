// What the merchant may now make of the page: two languages, his own header, badges, more blocks, set times, fourteen designs.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2' } })
await import(createRequire(resolve(import.meta.dirname, '../server/package.json')).resolve('@poppinss/ts-exec'))
const { DESIGNS } = await import(resolve(import.meta.dirname, '../server/app/bio/designs.js'))
const ok = { headers: { Accept: 'application/json' }, status: 200 }
const a = await w.as('admin_a'), b = await w.as('admin_b')
await w.q("update businesses set name = 'محمصة سدرة', name_en = 'Sidra Roastery', phone = '90000001' where id = 1")
await w.q("delete from settings where business_id = 1 and key in ('store_whatsapp', 'store_instagram', 'allow_negative_stock')")
const product = async (name, en, shop = 1) => (await w.one('insert into products (business_id, name, name_en, price, cost, quantity, alert_qty, discount, active, published, tracks_stock, created_at, updated_at) values ($1, $2, $3, 4.5, 1, 9, 0, 0, true, true, true, now(), now()) returning id', [shop, name, en])).id
const coffee = await product('قهوة إثيوبيا', 'Ethiopia coffee'), theirs = await product('منتج الجار', 'Neighbour', 2)
await a.post('/admin/bio', { handle: 'sidra', kind: 'shop' }, ok); await b.post('/admin/bio', { handle: 'neighbour-shop', kind: 'shop' }, ok)

const now = async () => (await a.get('/admin/bio', { status: 200 })).json.props.page
const save = async (draft) => (await a.put('/admin/bio/draft', { draft, revision: (await now()).revision }, ok)).json
const open = async (query = '') => { await w.calm(); const r = await fetch(w.base + '/l/sidra' + query, { redirect: 'manual' }); assert.equal(r.status, 200, w.log()); return r.text() }
const publish = async (change) => { const p = await now(), d = structuredClone(p.draft); change(d); const s = await save(d); await a.post('/admin/bio/publish', { revision: s.page.revision }, ok); return open() }
const b_ = (id, type, data, more = {}) => ({ id, type, hidden: false, data, ...more })
const at = (minutes) => new Date(Date.now() + 4 * 3600e3 + minutes * 60e3).toISOString().slice(0, 16)

describe('two languages', () => {
  const both = (d) => {
    Object.assign(d.page, { locale: 'ar', both: true })
    Object.assign(d.header, { name: 'محمصة سدرة', name_en: 'Sidra Roastery', bio: 'قهوة مختصة', bio_en: '', place: 'مسقط', place_en: 'Muscat' })
    d.blocks = [b_('wa', 'whatsapp', { text: 'اطلب', text_en: 'Order now', number: '96890000009', message: 'مرحبًا', message_en: 'Hello' }), b_('pr', 'products', { title: 'منتجاتنا', ids: [coffee] }), b_('li', 'link', { text: 'قائمتنا', url: 'https://x.example' })]
  }
  test('each language has its own address, direction and words; an English left empty says the Arabic', async () => {
    const ar = await publish(both), en = await open('?lang=en')
    assert.match(ar, /<html lang="ar" dir="rtl">/); assert.match(en, /<html lang="en" dir="ltr">/)
    assert.match(ar, /<h1>محمصة سدرة<\/h1>/); assert.match(en, /<h1>Sidra Roastery<\/h1>/); assert.match(en, /Order now/); assert.match(en, /Ethiopia coffee/); assert.doesNotMatch(en, /قهوة إثيوبيا/)
    assert.match(en, /قهوة مختصة/, 'nothing is left blank'); assert.match(en, /قائمتنا/); assert.match(en, /text=Hello/)
    assert.match(ar, new RegExp(`<a class="lang" href="${w.base}/l/sidra\\?lang=en" hreflang="en" lang="en">English</a>`)); assert.match(en, /lang="ar">العربية<\/a>/)
    assert.match(ar, new RegExp(`rel="canonical" href="${w.base}/l/sidra"`)); assert.match(en, new RegExp(`rel="canonical" href="${w.base}/l/sidra\\?lang=en"`))
    for (const html of [ar, en]) assert.match(html, /hreflang="x-default"/)
    assert.doesNotMatch(ar + en, /<script/i)
  })
  test('anything else asked for is not a language, and a page of one language has no button and hears none', async () => {
    assert.match(await open('?lang=fr"><script>'), /<html lang="ar"/); assert.match(await open('?lang=en&lang=ar'), /<html lang="ar"/)
    const one = await publish((d) => { both(d); delete d.page.both }); assert.doesNotMatch(one, /class="lang"|hreflang/); assert.equal(await open('?lang=en'), one)
  })
  test('two visitors of two languages at one moment each get their own', async () => {
    await publish(both); await w.calm()
    const got = await Promise.all(Array.from({ length: 20 }, (_, i) => fetch(w.base + '/l/sidra' + (i % 2 ? '?lang=en' : '')).then((r) => r.text())))
    got.forEach((html, i) => assert.match(html, i % 2 ? /<html lang="en"/ : /<html lang="ar"/))
  })
})

describe('his own header', () => {
  test('phone, account, map, icons in his order, colours and hidden parts: and without them the shop\'s own', async () => {
    const html = await publish((d) => {
      delete d.page.both; d.blocks = []
      Object.assign(d.header, { phone: '96895550000', ig: '@my.page', map_url: 'https://maps.example/me', email: 'a@b.example', icons: ['email', 'call', 'map', 'instagram', 'whatsapp'], logo_url: 'https://my.example', hide: ['address'] })
      Object.assign(d.look, { ink: '#101010', card: '#fefefe', btn: '#224466', btn_ink: '#ffffff', spacing: 'airy', corners: 'pill' })
    })
    const icons = [...html.match(/<nav class="icons"[^>]*>(.*?)<\/nav>/)[1].matchAll(/href="([^"]*)"/g)].map((m) => m[1])
    assert.deepEqual(icons, ['mailto:a@b.example', 'tel:+96895550000', 'https://maps.example/me', 'https://www.instagram.com/my.page', 'https://wa.me/96895550000'])
    assert.match(html, /<a class="logolink" href="https:\/\/my\.example"/); assert.doesNotMatch(html, /class="address"/); assert.match(html, /--ink:#101010/); assert.match(html, /--btn:#224466/)
  })
  test('a bio of 280 letters is taken and one more is not; what is not in a list is refused', async () => {
    const p = await now(), d = p.draft
    await save({ ...d, header: { ...d.header, bio: 'ن'.repeat(280) } })
    const q = await now()
    for (const [key, header] of Object.entries({ 'header.bio': { bio: 'ن'.repeat(281) }, 'header.headline': { headline: 'x'.repeat(61) }, 'header.languages': { languages: ['ar', 'en', 'hi', 'ur', 'bn'] }, 'header.state': { state: 'busy' }, 'header.email': { email: 'a@b.c?subject=x' }, 'header.map_url': { map_url: 'javascript:alert(1)' }, 'header.ig': { ig: 'a b"' }, 'header.logo_focus': { logo_focus: { x: 101, y: 0, fit: 'cover' } } })) {
      const r = await a.put('/admin/bio/draft', { draft: { ...q.draft, header: { ...q.draft.header, ...header } }, revision: q.revision }, { headers: ok.headers }); assert.equal(r.status, 422, key); assert.ok(r.json.errors[key], `${key} ${JSON.stringify(r.json.errors)}`)
    }
  })
  test('badges are off until asked for, and then say what was chosen', async () => {
    const hours = b_('h', 'hours', { days: Object.fromEntries(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].map((x) => [x, [['00:00', '00:00']]])) })
    const off = await publish((d) => { d.blocks = [hours]; Object.assign(d.header, { place: 'مسقط', country: 'عُمان', languages: ['ar', 'hi'], note: 'نوصل' }) })
    assert.doesNotMatch(off, /نوصل|الهندية/)
    const on = await publish((d) => Object.assign(d.header, { badges: true, state: 'orders' }))
    const chips = on.match(/<div class="pills">(.*?)<\/div>/)[1].replace(/<[^>]+>/g, '|').split('|').filter(Boolean)
    assert.deepEqual(chips, ['نستقبل الطلبات', 'مسقط، عُمان', 'العربية · الهندية', 'نوصل'])
    assert.match(await publish((d) => Object.assign(d.header, { state: 'hours' })), /مفتوح الآن/)
  })
})

describe('more blocks, and everything that looks pressable is', () => {
  test('the new blocks are drawn, escaped, and an unwritten one is not drawn at all', async () => {
    const html = await publish((d) => {
      Object.assign(d.header, { badges: false })
      d.blocks = [b_('t', 'text', { title: 'من نحن', body: 'سطر "أوّل" & ثانٍ' }), b_('v', 'video', { url: 'https://youtube.com/watch?v=1' }), b_('c', 'contact', { phone: '96890000002', email: 'hi@shop.example' }),
        b_('it', 'items', { items: [{ name: 'كيكة', price: '2' }, { name: 'طلب خاص', url: 'https://x.example/special' }] }), b_('e1', 'gallery', {}), b_('e2', 'image', {}), b_('pc', 'product', { product: coffee, button: 'احجزه', ad: true })]
    })
    assert.match(html, /سطر &quot;أوّل&quot; &amp; ثانٍ/); assert.match(html, /href="https:\/\/youtube\.com\/watch\?v=1"/); assert.match(html, /href="tel:\+96890000002"/); assert.match(html, /href="mailto:hi@shop\.example"/)
    assert.match(html, /<h3>كيكة<\/h3>/); assert.match(html, /href="https:\/\/x\.example\/special"/); assert.match(html, /aria-label="احجزه قهوة إثيوبيا"/); assert.match(html, /4\.500/); assert.match(html, /رابط إعلاني/); assert.doesNotMatch(html, /<iframe|<script|class="hole"|class="mosaic"/)
    const refused = (await a.put('/admin/bio/draft', { draft: { ...(await now()).draft, blocks: [b_('t', 'text', { body: '<img onerror=x>' })] }, revision: (await now()).revision }, { headers: ok.headers }))
    assert.equal(refused.status, 422)
  })
  test('a product of the neighbour is not drawn in a card', async () => {
    const s = await save({ ...(await now()).draft, blocks: [b_('pc', 'product', { product: theirs })] })
    assert.equal(s.page.draft.blocks[0].data.product, null); assert.deepEqual(s.empty, ['pc'])
  })
  test('the card, the area, the price line, the hours, the offer: each opens something, with no link inside a link', async () => {
    const html = await publish((d) => {
      d.blocks = [b_('p', 'products', { ids: [coffee] }), b_('d', 'delivery', { areas: [{ name: 'السيب', fee: '1' }] }), b_('o', 'offer', { text: 'خصم' }), b_('m', 'map', { url: 'https://maps.example/x' }),
        b_('h', 'hours', { days: Object.fromEntries(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].map((x) => [x, [['00:00', '00:00']]])) })]
    })
    assert.match(html, /<a class="st" href="https:\/\/wa\.me\/96890000001\?text=[^"]+"(?: ping="[^"]*")? aria-label="اسأل عن التوصيل إلى السيب">/)
    assert.match(html, /<a class="offer" href="https:\/\/wa\.me\//); assert.match(html, /<a class="go" href="tel:\+?\d+"(?: ping="[^"]*")?>/, "with a map card above, the hours call"); assert.match(html, /\.shelf \.buy a::after[^{]*\{content:"";position:absolute;inset:0/)
    let depth = 0; for (const [tag] of html.matchAll(/<\/?a\b/g)) { depth += tag === '<a' ? 1 : -1; assert.ok(depth <= 1, 'a link inside a link') }
  })
  test('a link wears the icon of its platform, and two squares stand side by side', async () => {
    const html = await publish((d) => { d.blocks = [b_('a', 'link', { text: 'أ', url: 'https://www.instagram.com/x', shape: 'tile' }), b_('b', 'link', { text: 'ب', url: 'https://t.me/x', shape: 'tile', desc: 'وصف' })] })
    assert.match(html, /<div class="tiles"><a class="row linked tile"[^>]*>.*<\/a><a class="row linked tile"[^>]*>.*<\/a><\/div>/); assert.match(html, /<small>وصف<\/small>/)
    const marks = [...html.matchAll(/<b><svg[^>]*><path d="([^"]{12})/g)].map((m) => m[1]); assert.equal(marks.length, 2); assert.notEqual(marks[0], marks[1])
  })
})

// What was added is counted like the rest, by element: the language button alone is not, it stays on the page
describe('every new pressable thing is counted', () => {
  test('each link of the body has its ping, and the server knows each of them', async () => {
    const html = await publish((d) => {
      Object.assign(d.page, { locale: 'ar', both: true })
      Object.assign(d.header, { icons: ['whatsapp', 'email', 'map', 'call'], email: 'a@b.example', phone: '96895550000', map_url: 'https://maps.example/me', logo_url: 'https://my.example', badges: true, place: 'مسقط' })
      d.blocks = [b_('it', 'items', { items: [{ name: 'أ', url: 'https://x.example/1' }, { name: 'ب' }] }), b_('pc', 'product', { product: coffee }), b_('co', 'contact', { phone: '96890000002', email: 'hi@shop.example' }),
        b_('vd', 'video', { url: 'https://youtube.com/watch?v=1' }), b_('dl', 'delivery', { areas: [{ name: 'السيب', fee: '1' }] }), b_('mn', 'offer', { text: 'خصم' }), b_('lk', 'link', { text: 'x', url: 'https://x.example', shape: 'card' }),
        b_('hr', 'hours', { days: Object.fromEntries(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].map((x) => [x, [['00:00', '00:00']]])) })]
    })
    const body = html.slice(html.indexOf('<body')), links = [...body.matchAll(/<a\b[^>]*>/g)].map((m) => m[0])
    assert.ok(links.length > 14, String(links.length))
    assert.deepEqual(links.filter((l) => !/ ping="/.test(l)).map((l) => /class="(\w+)"/.exec(l)?.[1]), ['lang'])
    const pings = links.flatMap((l) => / ping="([^"]*)"/.exec(l)?.[1] ?? [])
    for (const path of pings) {
      await w.calm()
      const r = await fetch(w.base + path, { method: 'POST', body: 'PING', headers: { 'Content-Type': 'text/ping', 'User-Agent': 'Mozilla/5.0 (iPhone) Mobile' } }); assert.equal(r.status, 204, `${path} ${r.status}`)
    }
    const stats = (await a.get('/admin/bio/stats', { status: 200 })).json
    const top = stats.ranges[0].top
    assert.ok(top.length === 10 && top.every((x) => x.label !== ''), JSON.stringify(top))
    assert.equal(stats.ranges[0].now.presses, pings.length, JSON.stringify(pings))
  })
})

describe('set times', () => {
  test('before its time and after it, a block is not on the page; nobody publishes again', async () => {
    const link = (id, name, more) => b_(id, 'link', { text: name, url: 'https://x.example' }, more)
    const html = await publish((d) => { d.blocks = [link('a', 'دائم'), link('b', 'لاحق', { from: at(60) }), link('c', 'منتهٍ', { until: at(-1) }), link('d', 'جارٍ', { from: at(-60), until: at(60) })] })
    assert.match(html, /دائم/); assert.match(html, /جارٍ/); assert.doesNotMatch(html, /لاحق|منتهٍ/)
    // The same published version, a later minute: its time came
    await w.q("update bio_versions set payload = jsonb_set(payload::jsonb, '{blocks,1,from}', to_jsonb($1::text))::json where business_id = 1 and id = (select published_version_id from bio_pages where business_id = 1)", [at(-1)])
    assert.match(await open(), /لاحق/)
    const s = await save((await now()).draft); assert.match(s.html, /class="hole"[^>]*><strong>رابط<\/strong><span>انتهى وقته/)
  })
  test('an end before its beginning is refused', async () => {
    const p = await now(), r = await a.put('/admin/bio/draft', { draft: { ...p.draft, blocks: [b_('a', 'link', { text: 'x' }, { from: at(10), until: at(5) })] }, revision: p.revision }, { headers: ok.headers })
    assert.equal(r.status, 422); assert.ok(r.json.errors['blocks.0.until'])
  })
})

describe('designs', () => {
  test('at least twelve, each drawn from the shop\'s own data and a document the server takes', async () => {
    assert.ok(DESIGNS.length >= 12)
    assert.equal(new Set(DESIGNS.map((d) => d.look.layout ?? '')).size, DESIGNS.length, 'each has its own layout')
    for (const d of [...DESIGNS, { key: 'blank' }]) {
      await w.calm()
      const t = (await a.get(`/admin/bio/template?kind=shop&design=${d.key}`, { status: 200 })).json
      assert.match(t.html, /محمصة سدرة/); assert.doesNotMatch(t.html, /class="hole"/)
      await save(t.draft)
    }
    assert.equal((await a.get('/admin/bio/template?kind=shop&design=none')).status, 404)
  })
  test('nothing published changes by trying a design', async () => {
    const before = await open()
    const t = (await a.get('/admin/bio/template?kind=shop&design=oud', { status: 200 })).json
    await save(t.draft); assert.equal(await open(), before)
  })
})
