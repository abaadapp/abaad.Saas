// The links page (bio), first part: its document, its name, who may touch it, and the switch that keeps it closed.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

// Open for shops 1 and 2 only. Shop 5 is the one that has not been let in
const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2' } })
const JSON_ = { headers: { Accept: 'application/json' } }
await w.q("update users set permissions_known = '2027-01' where permissions is null")
// The smallest plan there is: the page is free for every plan
await w.q("update plans set code = 'basic', capabilities = '[]'")
const a = await w.as('admin_a'), b = await w.as('admin_b')
const screen = async (who) => (await who.get('/admin/bio', { status: 200 })).json.props
const page = async (who) => (await screen(who)).page
const save = (who, draft, revision) => who.put('/admin/bio/draft', { draft, revision }, JSON_)
const stored = async (shop) => (await w.one('select draft from bio_pages where business_id = $1', [shop])).draft
/** Puts one block on the page of shop 1 and gives back the answer, and the block as it was kept */
const put = async (type, data) => { const p = await page(a), r = await save(a, { ...p.draft, blocks: [{ id: 'b1', type, data }] }, p.revision); return { status: r.status, errors: r.json?.errors, data: r.json?.page?.draft.blocks[0].data } }
const refused = async (type, data, field) => { const before = await stored(1), r = await put(type, data); assert.equal(r.status, 422, `${type} ${JSON.stringify(data)}`); assert.ok(r.errors[`blocks.0.data.${field}`], JSON.stringify(r.errors)); assert.deepEqual(await stored(1), before) }

describe('the switch', () => {
  test('a shop that was not let in finds nothing there, and nothing is written', async () => {
    const e = await w.as('admin_e')
    for (const [method, path, body] of [['GET', '/admin/bio'], ['POST', '/admin/bio', { handle: 'grace-shop' }], ['PUT', '/admin/bio/draft', { draft: {}, revision: 1 }], ['PUT', '/admin/bio/handle', { handle: 'x-y-z' }], ['POST', '/admin/bio/publish', { revision: 1 }], ['POST', '/admin/bio/pause', { paused: true }], ['GET', '/admin/bio/versions'], ['GET', '/admin/bio/qr'], ['GET', '/admin/bio/available?handle=abcd'], ['GET', '/admin/bio/template?kind=shop']]) assert.equal((await e.send(method, path, body, JSON_)).status, 404, `${method} ${path}`)
    assert.deepEqual(await w.q('select id from bio_pages'), [])
    const { auth } = (await e.get('/admin/products', { status: 200 })).json.props
    assert.ok(!auth.abilities.includes('bio') && !auth.mayActions.includes('bio.configure'))
    const form = (await e.get('/admin/employees/create', { status: 200 })).json.props; assert.ok(!('bio' in form.sections) && !('bio.configure' in form.actions))
  })
  test('and nothing changes for its people: a manager with a list of his own still makes another manager', async () => {
    await w.q("insert into job_titles (business_id, name, role, created_at, updated_at) values (5, 'مدير ثانٍ', 'manager', now(), now())")
    // His list as it was saved before the links page existed: all that a manager has, and nothing of it
    const mine = (await (await w.as('admin_e')).get('/admin/employees/create', { status: 200 })).json.props.titleGrants['مدير ثانٍ'].filter((k) => !k.startsWith('bio'))
    const row = (await w.one("select to_jsonb(u) j from users u where email = 'admin_e@poc.test'")).j, copy = { ...row, id: 990001, email: 'listed_e@poc.test', username: null, role: 'manager', permissions: mine }
    await w.q('insert into users select * from jsonb_populate_record(null::users, $1)', [JSON.stringify(copy)])
    const form = (await (await w.as('listed_e')).get('/admin/employees/create', { status: 200 })).json.props
    assert.ok(form.jobTitles.includes('مدير ثانٍ')); assert.ok(!form.blockedTitles.includes('مدير ثانٍ')); assert.ok(!form.titleGrants['مدير ثانٍ'].some((k) => k.startsWith('bio')))
  })
  test('a shop that was let in has the section, on the smallest plan', async () => {
    const { auth } = (await a.get('/admin/products', { status: 200 })).json.props
    assert.ok(auth.abilities.includes('bio') && auth.mayActions.includes('bio.configure'))
    const form = (await a.get('/admin/employees/create', { status: 200 })).json.props; assert.equal(form.sections.bio, 'صفحة الروابط'); assert.ok('bio.configure' in form.actions)
    assert.equal(await page(a), null)
  })
})

describe('a name', () => {
  test('the rules of a name are those of the online store', async () => {
    for (const handle of ['ab', 'admin', 'pos', 'محمصة', '', null, 7, 'x'.repeat(41)]) assert.equal((await a.post('/admin/bio', { handle, kind: 'shop' }, JSON_)).status, 422, String(handle))
    assert.deepEqual(await w.q('select id from bio_pages'), [])
  })
  test('is taken once, whole, with a first draft of the shop itself', async () => {
    const r = await a.post('/admin/bio', { handle: ' Sidra Roastery ', kind: 'shop' }, JSON_); assert.equal(r.status, 200, r.text)
    assert.equal(r.json.page.handle, 'sidra-roastery'); assert.equal(r.json.page.url, `${w.base}/l/sidra-roastery`); assert.equal(r.json.page.revision, 1)
    assert.equal(r.json.page.draft.header.name, (await w.one('select name from businesses where id = 1')).name)
    assert.deepEqual([r.json.page.draft.look.font_ar, r.json.page.draft.look.font_en], ['plex', 'plex'])
    assert.equal((await a.post('/admin/bio', { handle: 'another', kind: 'shop' }, JSON_)).status, 409)
    assert.equal((await b.post('/admin/bio', { handle: 'sidra-roastery', kind: 'shop' }, JSON_)).status, 422)
    assert.equal(await page(b), null)
  })
  test('the old name stays with its shop: nobody else takes it, and the shop itself goes back to it', async () => {
    assert.equal((await a.put('/admin/bio/handle', { handle: 'sidra' }, JSON_)).json.page.handle, 'sidra')
    assert.deepEqual(await w.q('select business_id, handle from bio_handles'), [{ business_id: 1, handle: 'sidra-roastery' }])
    assert.equal((await b.post('/admin/bio', { handle: 'sidra-roastery', kind: 'shop' }, JSON_)).status, 422); assert.equal((await b.post('/admin/bio', { handle: 'neighbour', kind: 'shop' }, JSON_)).status, 200)
    assert.equal((await b.put('/admin/bio/handle', { handle: 'sidra-roastery' }, JSON_)).status, 422)
    assert.equal((await a.put('/admin/bio/handle', { handle: 'sidra-roastery' }, JSON_)).status, 200)
    assert.deepEqual(await w.q('select business_id, handle from bio_handles'), [{ business_id: 1, handle: 'sidra' }])
  })
  test('two shops asking for one name at the same moment: one has it', async () => {
    for (let i = 0; i < 6; i++) {
      const r = await Promise.all([a, b].map((x) => x.put('/admin/bio/handle', { handle: `race-${i % 3}${i}` }, JSON_)))
      assert.deepEqual(r.map((x) => x.status).sort(), [200, 422])
      await w.q('delete from bio_handles')
    }
  })
  test('one shop does not collect names without end', async () => {
    for (let i = 0; i < 10; i++) assert.equal((await a.put('/admin/bio/handle', { handle: `many-${i}` }, JSON_)).status, 200)
    assert.equal((await a.put('/admin/bio/handle', { handle: 'one-more' }, JSON_)).status, 422)
    assert.equal((await a.put('/admin/bio/handle', { handle: 'many-3' }, JSON_)).status, 200)
  })
})

describe('the document', () => {
  test('what is not in the list is refused: fields, kinds, values, and the single font of before', async () => {
    const p = await page(a), d = p.draft
    const wrong = {
      'look.font': { ...d, look: { ...d.look, font: 'plex' } }, 'look.key': { ...d, look: { ...d.look, key: 'other' } }, 'look.accent': { ...d, look: { ...d.look, accent: 'red;}' } }, extra: { ...d, extra: 1 }, 'page.locale': { ...d, page: { ...d.page, locale: 'fr' } },
      'look.font_ar': { ...d, look: { ...d.look, font_ar: 'inter' } }, 'look.font_en': { ...d, look: { ...d.look, font_en: 'cairo' } }, 'header.name': { ...d, header: { ...d.header, name: 'x'.repeat(81) } },
      'blocks.0.type': { ...d, blocks: [{ id: 'b1', type: 'video', data: {} }] }, 'blocks.1.id': { ...d, blocks: [{ id: 'b1', type: 'divider' }, { id: 'b1', type: 'divider' }] }, blocks: { ...d, blocks: Array.from({ length: 41 }, (_, i) => ({ id: 'b' + i, type: 'divider' })) }, draft: 'text',
    }
    for (const [field, draft] of Object.entries(wrong)) { const r = await save(a, draft, p.revision); assert.equal(r.status, 422, field); assert.deepEqual(Object.keys(r.json.errors), [field]) }
    assert.equal((await page(a)).revision, p.revision)
  })
  test('every Arabic font with every English one', async () => {
    const pairs = [['plex', 'plex'], ['tajawal', 'inter'], ['almarai', 'poppins'], ['readex', 'montserrat'], ['cairo', 'dmsans'], ['alexandria', 'playfair']]
    for (const [font_ar, font_en] of pairs) { const p = await page(a), r = await save(a, { ...p.draft, look: { ...p.draft.look, font_ar, font_en } }, p.revision); assert.equal(r.status, 200); assert.deepEqual([r.json.page.draft.look.font_ar, r.json.page.draft.look.font_en], [font_ar, font_en]) }
  })
  test('a page as large as it may be passes, one larger does not', async () => {
    const areas = (n) => Array.from({ length: n }, () => ({ name: 'مسقط'.repeat(15), fee: '1.000', duration: 'يوم' })), p = await page(a), of = (n) => ({ ...p.draft, blocks: Array.from({ length: n }, (_, i) => ({ id: 'd' + i, type: 'delivery', data: { areas: areas(30) } })) })
    assert.equal((await save(a, of(11), p.revision)).status, 200); const r = await save(a, of(14), p.revision + 1); assert.equal(r.status, 422); assert.ok(r.json.errors.draft)
  })
  test('the eleven kinds, empty: each takes its first values', async () => {
    const kinds = ['whatsapp', 'link', 'products', 'menu', 'offer', 'social', 'map', 'hours', 'delivery', 'registration', 'divider'], p = await page(a), r = await save(a, { ...p.draft, blocks: kinds.map((type, i) => ({ id: 'k' + i, type, data: {} })) }, p.revision)
    assert.equal(r.status, 200, r.text); assert.deepEqual(r.json.page.draft.blocks.map((x) => x.type), kinds); assert.equal(r.json.page.draft.blocks[0].data.number, '968'); assert.deepEqual(Object.keys(r.json.page.draft.blocks[7].data.days).length, 7)
  })
  test('a link: https, http, tel and mailto; nothing that runs', async () => {
    for (const url of ['https://abaad.example/a?b=1#c', 'http://x.example', 'tel:+96890000001', 'mailto:a@b.example']) assert.equal((await put('link', { url })).data.url, url)
    assert.equal((await put('link', { url: 'https://' })).data.url, '')
    for (const url of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'java\nscript:alert(1)', '\u0001javascript:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example', '/path', 'abaad.example', 'https://a"onclick="x', 'https://user:pass@x.example', 'https:javascript:alert(1)', 'mailto:a@b.example?bcc=c@d.example', 5]) await refused('link', { url }, 'url')
    await refused('map', { url: 'tel:123456' }, 'url'); await refused('offer', { url: 'javascript:1' }, 'url')
  })
  test('text is text: a tag is refused, a smaller-than sign is not', async () => {
    for (const text of ['<script>alert(1)</script>', 'a<img src=x onerror=1>', '</p>', '<!--x']) await refused('link', { text }, 'text')
    assert.equal((await put('link', { text: 'أقل < من 5 & "ثمن" <3' })).data.text, 'أقل < من 5 & "ثمن" <3')
  })
  test('hours: two periods, one of them after midnight, and none on top of the other', async () => {
    const days = { sat: [['16:00', '02:00'], ['09:00', '13:00']], fri: [['18:00', '18:00']] }, r = await put('hours', { days, closed_on: '2026-12-30' })
    assert.deepEqual(r.data.days.sat, [['09:00', '13:00'], ['16:00', '02:00']]); assert.deepEqual(r.data.days.sun, [])
    for (const sat of [[['09:00', '13:00'], ['12:00', '15:00']], [['09:00', '13:00'], ['16:00', '10:00']], [['9:00', '13:00']], [['09:00', '24:00']], [['01:00', '02:00'], ['03:00', '04:00'], ['05:00', '06:00']]]) { const x = await put('hours', { days: { sat } }); assert.equal(x.status, 422, JSON.stringify(sat)) }
    await refused('hours', { closed_on: '2026-02-31' }, 'closed_on'); await refused('hours', { days: { day8: [] } }, 'days.day8')
  })
  test('a fee has three places at most, written in either digits', async () => {
    assert.equal((await put('delivery', { areas: [{ name: 'مسقط', fee: '١٫٥٠٠' }] })).data.areas[0].fee, '1.500'); assert.equal((await put('whatsapp', { number: '+٩٦٨ 9000-0001' })).data.number, '96890000001')
    for (const fee of ['1.0001', '-1', '1e3', 1]) await refused('delivery', { areas: [{ fee }] }, 'areas.0.fee')
  })
})

describe('whose it is', () => {
  test('products and categories of another shop are not kept, and the answer does not say that they exist', async () => {
    const make = async (shop, name) => (await w.one("insert into categories (business_id, name, created_at, updated_at) values ($1, $2, now(), now()) returning id", [shop, name])).id, mine = await make(1, 'قسمي'), theirs = await make(2, 'قسمهم')
    const own = (await w.q('select id from products where business_id = 1 order by id limit 2')).map((x) => x.id), other = (await w.q('select id from products where business_id = 2 order by id limit 1')).map((x) => x.id); assert.ok(own.length === 2 && other.length === 1)
    assert.deepEqual((await put('products', { ids: [own[1], other[0], 99999999, own[0], own[1]] })).data.ids, [own[1], own[0]])
    assert.equal((await put('menu', { category_id: mine })).data.category_id, mine); assert.equal((await put('menu', { category_id: theirs })).data.category_id, null)
    await refused('products', { ids: ['1'] }, 'ids'); await refused('products', { ids: Array.from({ length: 25 }, (_, i) => i + 1) }, 'ids')
  })
  test('what one shop saves does not touch the other', async () => { const before = await w.print(2); await put('link', { text: 'جديد' }); assert.deepEqual(await w.print(2), before); assert.equal((await page(b)).handle, (await w.one('select handle from bio_pages where business_id = 2')).handle) })
  test('a person with the section and without the act reads, and writes nothing', async () => {
    const as = async (who, permissions) => { await w.q('update users set permissions = $2 where email = $1', [`${who}@poc.test`, JSON.stringify(permissions)]); return w.as(who) }
    const reader = await as('sales_a', ['bio']), seen = await screen(reader); assert.equal(seen.mayConfigure, false)
    const none = await w.as('accountant_a'), before = await w.print(1), p = seen.page
    for (const who of [reader, none]) for (const [m, path, body] of [['POST', '/admin/bio', { handle: 'abcd' }], ['PUT', '/admin/bio/draft', { draft: p.draft, revision: p.revision }], ['PUT', '/admin/bio/handle', { handle: 'abcd' }], ['POST', '/admin/bio/publish', { revision: p.revision }], ['POST', '/admin/bio/pause', { paused: true }]]) assert.equal((await who.send(m, path, body, JSON_)).status, 403, path)
    assert.equal((await none.get('/admin/bio', JSON_)).status, 403); assert.deepEqual(await w.print(1), before)
    const writer = await as('sales_a', ['bio', 'bio.configure']); assert.equal((await save(writer, p.draft, p.revision)).status, 200); assert.equal((await save(await w.as('manager_a'), p.draft, p.revision + 1)).status, 200)
  })
  test('nobody without a name, and no request without its token', async () => { const r = await w.visitor()('/admin/bio'); assert.ok([302, 401].includes(r.status)); assert.equal((await a.put('/admin/bio/handle', { handle: 'abcd' }, { headers: { ...JSON_.headers, 'X-XSRF-TOKEN': 'x' } })).status, 419) })
})

describe('two people at once', () => {
  test('the second to save is told, and the work of the first stays', async () => {
    const m = await w.as('manager_a'), p = await page(a), with_ = (name) => ({ ...p.draft, header: { ...p.draft.header, name } })
    assert.equal((await save(a, with_('الأول'), p.revision)).status, 200); const late = await save(m, with_('الثاني'), p.revision); assert.equal(late.status, 409); assert.equal(late.json.page.revision, p.revision + 1); assert.equal((await stored(1)).header.name, 'الأول')
    // The answer was lost on the way and the same save is sent again: it is one save, and nobody else's
    const again = await save(a, with_('الأول'), p.revision); assert.equal(again.status, 200); assert.equal(again.json.page.revision, p.revision + 1)
    const now = p.revision + 1, r = await Promise.all([a, m, a, m].map((x, i) => save(x, with_('معًا ' + i), now))); assert.deepEqual(r.map((x) => x.status).sort(), [200, 409, 409, 409]); assert.equal((await page(a)).revision, now + 1)
  })
})

describe('backup, restore and removal', () => {
  test('a restore brings back the page, its versions, its names, and which version is out', async () => {
    const { id } = await w.one('select id from bio_pages where business_id = 1')
    const v = await w.one("insert into bio_versions (bio_page_id, business_id, number, payload, published_at, created_at, updated_at) values ($1, 1, 1, '{\"blocks\":[]}', now(), now(), now()) returning id", [id]); await w.q('update bio_pages set published_version_id = $2, published_revision = draft_revision where id = $1', [id, v.id])
    const all = async () => { const out = {}; for (const t of ['bio_pages', 'bio_versions', 'bio_handles']) out[t] = (await w.q(`select x::text r from ${t} x where business_id = 1 order by id`)).map((x) => x.r); return out }, before = await all(), neighbour = await w.print(2)
    await a.post('/admin/backup/create'); await w.q("update bio_pages set draft = '{}', published_version_id = null where business_id = 1"); await w.q('delete from bio_versions'); await w.q('delete from bio_handles where business_id = 1'); assert.notDeepEqual(await all(), before)
    await a.post('/admin/backup/latest/restore', { confirm: '1' }); assert.deepEqual(await all(), before); assert.deepEqual(await w.print(2), neighbour)
  })
  test('a name that another shop took since: the shop still comes back whole, and the other keeps the name', async () => {
    const mine = (await page(a)).handle, old = (await w.q('select handle from bio_handles where business_id = 1 order by id'))[0].handle; await a.post('/admin/backup/create')
    await w.q('delete from bio_handles where business_id = 1'); await w.q("update bio_pages set handle = 'gone-away' where business_id = 1"); await w.q('update bio_pages set handle = $1 where business_id = 2', [mine]); await w.q('insert into bio_handles (business_id, handle) values (2, $1)', [old])
    await a.post('/admin/backup/latest/restore', { confirm: '1' }); assert.equal((await page(a)).handle, `${mine}-1`); assert.equal((await page(b)).handle, mine); assert.deepEqual(await w.q('select business_id from bio_handles where handle = $1', [old]), [{ business_id: 2 }])
  })
  test('a copy taken before the page existed says nothing about it: the page, its names and its versions stay', async () => {
    const { gunzipSync } = await import('node:zlib'), all = () => w.q("select 'p' k, x::text r from bio_pages x where business_id = 1 union all select 'v', x::text from bio_versions x where business_id = 1 union all select 'h', x::text from bio_handles x where business_id = 1 order by 1, 2"), before = await all(); assert.ok(before.length > 2)
    const r = await fetch(`${w.base}/admin/backup/download?expected_business_id=1`, { headers: { Cookie: a.cookie() } }), raw = Buffer.from(await r.arrayBuffer()), copy = JSON.parse((raw[0] === 0x1f ? gunzipSync(raw) : raw).toString()); assert.ok(copy.bio_pages.length); for (const t of ['bio_pages', 'bio_versions', 'bio_handles']) delete copy[t]
    const form = new FormData(); form.append('confirm', '1'); form.append('backup', new Blob([JSON.stringify(copy)], { type: 'application/json' }), 'old.json'); const token = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(a.cookie())[1])
    await w.q("update businesses set city = 'مدينة أخرى' where id = 1"); const s = await fetch(`${w.base}/admin/backup/restore`, { method: 'POST', redirect: 'manual', headers: { Cookie: a.cookie(), 'X-XSRF-TOKEN': token }, body: form }); assert.ok([302, 303].includes(s.status), String(s.status)); assert.notEqual((await w.one('select city from businesses where id = 1')).city, 'مدينة أخرى', 'the copy was restored'); assert.deepEqual(await all(), before)
  })
  test('a shop that is removed leaves nothing of it', async () => {
    const { id } = await w.one("insert into businesses (name, status, created_at, updated_at) values ('عابر', 'نشط', now(), now()) returning id"), p = await w.one("insert into bio_pages (business_id, handle, draft) values ($1, 'passing', '{}') returning id", [id])
    const v = await w.one("insert into bio_versions (bio_page_id, business_id, number, payload) values ($1, $2, 1, '{}') returning id", [p.id, id]); await w.q('update bio_pages set published_version_id = $2 where id = $1', [p.id, v.id]); await w.q("insert into bio_handles (business_id, handle) values ($1, 'passed')", [id])
    await w.q('delete from businesses where id = $1', [id]); for (const t of ['bio_pages', 'bio_versions', 'bio_handles']) assert.deepEqual(await w.q(`select id from ${t} where business_id = $1`, [id]), [])
  })
})

test('the way back takes the tables away, and stops while a shop has a page', async () => {
  const sql = readFileSync(resolve(import.meta.dirname, '../deploy/bio/back.sql'), 'utf8').replace(/^\\.*$/gm, '').replace(/^\s*\\set.*$/gm, '').replace(/^(begin|commit);$/gm, '').replace(/^--.*$/gm, '')
  const run = (word) => w.q(`do $x$ begin perform 1; end $x$`).then(() => w.q('begin;' + sql.replace(":'delete_pages'", `'${word}'`) + ';commit;'))
  await assert.rejects(run('no'), /STOP/); await w.q('rollback'); assert.ok((await w.q('select 1 from bio_pages')).length)
  await run('yes'); assert.deepEqual(await w.q("select table_name from information_schema.tables where table_name in ('bio_pages', 'bio_versions', 'bio_handles')"), [])
})

test('the question of done.sql says whether the tables are there, and they can be added again after an older backup', async () => {
  const file = (n) => readFileSync(resolve(import.meta.dirname, '../deploy/bio', n), 'utf8'), there = async () => Object.values(await w.one(file('done.sql')))[0]
  assert.equal(await there(), false); await w.q(file('up.sql')); assert.equal(await there(), true); await assert.rejects(w.q(file('up.sql')), /ALREADY/); await w.q('rollback'); assert.equal(await there(), true)
})
