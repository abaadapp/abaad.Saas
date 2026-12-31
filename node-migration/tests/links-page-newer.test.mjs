// The release after this one writes more in a page than this one knows. When it is taken back, the pages stay open for their customers with
// what this one can draw, and nothing of what the merchant wrote is lost.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { BIO_OPEN: 'true' } }), ok = { headers: { Accept: 'application/json' }, status: 200 }, J = { headers: { Accept: 'application/json' } }
const a = await w.as('admin_a'), [p1] = await w.q('select id, name from products where business_id = 1 and active and published order by id limit 1')
const muscat = (days) => new Date(Date.now() + 4 * 3600e3 + days * 86400e3).toISOString().slice(0, 16)
const block = (id, type, data, more = {}) => ({ id, type, hidden: false, data, ...more })
const NEWER = { v: 2, header: { name: 'دار الاختبار', name_en: 'Test House', bio: 'ن'.repeat(280), place: 'مسقط', headline: 'سطر', shape: 'center', avatar: 'as-is', instagram: true, map: true, call: true, logo: 'bio/1/x.webp', hide: ['state'] },
  look: { key: 'safi', layout: 'quiet', background: '#f6f3ee', accent: '#2b2723', ink: '#2b2723', font_ar: 'plex', font_en: 'playfair', corners: 'none', button: 'fill' }, page: { title: '', title_en: 'x', description: '', locale: 'ar', badge: true, prices: true, both: true },
  blocks: [block('w', 'whatsapp', { text: 'اطلب الآن', text_en: 'Order now', number: '96890000001', message: '' }), block('p', 'products', { title: 'مختارات', title_en: 'Picks', view: 'grid', ids: [Number(p1.id)], order: true }), block('l', 'link', { text: 'موقعنا', url: 'https://x.example', desc: 'وصف', shape: 'tile', icon: 'web' }),
    block('t', 'text', { title: 'نص جديد', body: 'لا يعرفه' }), block('c', 'product', { product: Number(p1.id), name: 'بطاقة', button: 'اشتر' }), block('e', 'link', { text: 'عرض انتهى', url: 'https://old.example' }, { until: muscat(-1) }), block('s', 'link', { text: 'عرض لم يبدأ', url: 'https://soon.example' }, { from: muscat(1) }), block('n', 'link', { text: 'عرض جار', url: 'https://now.example' }, { from: muscat(-1), until: muscat(1) })] }

test('a page of the newer release stays open, with what is known here, and is not written over', async () => {
  const started = (await a.post('/admin/bio', { handle: 'newer', kind: 'shop' }, ok)).json.page; await a.post('/admin/bio/publish', { revision: started.revision }, ok)
  await w.q('update bio_pages set draft = $1 where business_id = 1', [JSON.stringify(NEWER)]); await w.q('update bio_versions set payload = $1 where business_id = 1', [JSON.stringify(NEWER)])
  const r = await fetch(w.base + '/l/newer'), html = await r.text(); assert.equal(r.status, 200)
  for (const there of ['دار الاختبار', 'اطلب الآن', 'مختارات', p1.name, 'https://x.example', 'https://now.example', '#f6f3ee', 'wa.me/96890000001']) assert.ok(html.includes(there), there); assert.match(html, /ن{160}/)
  for (const not of ['لا يعرفه', 'https://old.example', 'https://soon.example', 'undefined', '[object']) assert.ok(!html.includes(not), not)
  const seen = (await a.get('/admin/bio', { status: 200 })).json.props.page; assert.ok(seen.draft.blocks.every((b) => ['whatsapp', 'products', 'link'].includes(b.type)), 'the screens of this release get only what they know'); assert.equal(seen.draft.v, undefined)
  const save = await a.put('/admin/bio/draft', { draft: seen.draft, revision: seen.revision }, J); assert.equal(save.status, 422); assert.match(save.json.message, /محفوظة كما هي/)
  const [v] = (await a.get('/admin/bio/versions', ok)).json.versions; const opened = (await a.get(`/admin/bio/versions/${v.id}`, ok)).json; assert.equal((await a.put('/admin/bio/draft', { draft: opened.draft, revision: seen.revision }, J)).status, 422, 'nor through a version from before')
  assert.deepEqual((await w.one('select draft from bio_pages where business_id = 1')).draft, NEWER)
})
