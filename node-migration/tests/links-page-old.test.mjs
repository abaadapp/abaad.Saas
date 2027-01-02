// A page published before the freedom of design: its document holds none of the new fields, and it is drawn byte for byte as it was.
// The fixture was written by the code of before (ABAAD_GOLDEN=write writes it again, and only when the drawing is meant to change).
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { world } from './kit.mjs'

const FILE = join(import.meta.dirname, 'fixtures/links-page-v1.html')
const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1' } })
await w.q("update businesses set name = 'محمصة سدرة', logo = null, phone = '90000001' where id = 1")
await w.q("delete from settings where business_id = 1 and key in ('store_whatsapp', 'store_instagram', 'allow_negative_stock')")
const cat = (await w.one("insert into categories (business_id, name, name_en, created_at, updated_at) values (1, 'مشروبات قديمة', 'Drinks', now(), now()) returning id")).id
const product = async (name, price, quantity, more = {}) => (await w.one('insert into products (business_id, name, name_en, price, cost, quantity, alert_qty, discount, active, published, tracks_stock, category_id, created_at, updated_at) values (1, $1, $2, $3, 1, $4, 0, $5, true, true, true, $6, now(), now()) returning id', [name, name + ' en', price, quantity, more.discount ?? 0, cat])).id
const ids = [await product('قهوة إثيوبيا', '4.500', 9), await product('بن مخفّض', '10.000', 9, { discount: 15 }), await product('كبسولات نافدة', '3.000', 0)]
// A server whose visit table was not installed: the drawing is that of before, with nothing added for counting
await w.q('drop table bio_visits')
const a = await w.as('admin_a')
await a.post('/admin/bio', { handle: 'old-page', kind: 'shop' }, { headers: { Accept: 'application/json' }, status: 200 })
const b = (id, type, data) => ({ id, type, hidden: false, data })
const all = [['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'].map((d) => [d, [['00:00', '00:00']]])]
const document = (look, header, locale) => ({
  header: { name: 'محمصة "سدرة" & شركاه', bio: 'قهوة مختصة\nتحميص أسبوعي', place: 'مسقط', shape: 'cover', avatar: 'soft', instagram: true, map: true, call: true, ...header },
  look: { key: 'fakhar', background: null, accent: null, font_ar: 'tajawal', font_en: 'inter', corners: 'soft', button: 'line', ...look },
  page: { title: 'عنوان', description: 'وصف', locale, badge: true, prices: true },
  blocks: [
    b('wa', 'whatsapp', { text: 'اطلب', number: '96890000009', message: 'مرحبًا' }), b('ln', 'link', { text: 'القائمة', url: 'https://x.example/menu' }),
    b('pg', 'products', { title: 'منتجات', view: 'grid', ids, order: true }), b('pl', 'products', { title: '', view: 'strip', ids, order: false }), b('mn', 'menu', { title: 'الأسعار', category_id: cat }),
    b('of', 'offer', { text: 'خصم اليوم', url: '', ends_at: null }), b('o2', 'offer', { text: 'رابط العرض', url: 'https://x.example/o', ends_at: null }),
    b('so', 'social', { accounts: [{ network: 'instagram', handle: 'sidra' }] }), b('mp', 'map', { title: 'الفرع', url: 'https://maps.example/x' }),
    b('hr', 'hours', { title: '', days: Object.fromEntries(all[0]), closed_on: null, note: 'ملاحظة' }), b('dl', 'delivery', { title: '', areas: [{ name: 'السيب', fee: '1.5', duration: 'يوم' }, { name: 'بوشر', fee: '0', duration: '' }] }),
    b('rg', 'registration', { kind: 'cr', number: '1234567' }), b('dv', 'divider', { shape: 'dots' }),
  ],
})
let number = 0
const draw = async (payload) => {
  const page = await w.one('select id from bio_pages where business_id = 1'), v = await w.one('insert into bio_versions (bio_page_id, business_id, number, payload, published_at, created_at, updated_at) values ($1, 1, $2, $3, now(), now(), now()) returning id', [page.id, ++number, JSON.stringify(payload)])
  await w.q('update bio_pages set published_version_id = $2 where id = $1', [page.id, v.id])
  const r = await fetch(w.base + '/l/old-page'); assert.equal(r.status, 200, w.log())
  return (await r.text()).replaceAll(w.base, 'http://shop.test').replaceAll(w.base.replace('http://', ''), 'shop.test')
}

test('old published documents draw byte for byte as before', async () => {
  const made = [await draw(document({}, {}, 'ar')), await draw(document({ key: 'layl', button: 'fill', corners: 'mid', accent: '#0d5247', background: '#101010' }, { shape: 'side', avatar: 'circle' }, 'en'))].join('\n<!-- next -->\n')
  if (process.env.ABAAD_GOLDEN === 'write') writeFileSync(FILE, made)
  assert.equal(made, readFileSync(FILE, 'utf8'))
})

test('a field this release does not know, or finds faulty, is dropped alone: the colours, the words and the blocks stay', async () => {
  const look = { key: 'layl', layout: 'oud', accent: '#aa3311', corners: 'pill' }, full = document(look, {}, 'ar')
  const clean = await draw(full)
  assert.equal(await draw({ ...full, look: { ...full.look, from_a_later_release: 12 }, header: { ...full.header, tomorrow: true }, page: { ...full.page, later: [1] } }), clean, 'drawn as if it were not there')
  const faulty = await draw({ ...full, look: { ...full.look, corners: 'round-ish' } })
  assert.match(faulty, /#aa3311/); assert.match(faulty, /محمصة &quot;سدرة&quot;/); assert.notEqual(faulty, clean)
})
