// C14 — رفعُ الصور: ما يُحفظ بايتًا ببايت، ونسخُه، وفهرسُ البصمات، والقائمةُ المنتظرة، والمكرَّر، وحدُّ الخمس، وصورةُ بطاقة القسم
import { readFileSync } from 'node:fs'
import { fixture } from '../disk.mjs'

const TYPE = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', txt: 'text/plain' }
const file = (name, as = name) => ({ get bytes() { return readFileSync(fixture(name)) }, name: as, type: TYPE[name.split('.')[1]] })
export default function ({ id, add, post, P, en, json }) {
  const at = (k) => `${P}/${id[k]}`
  const up = (k, names, more = [], rest = {}) => ({ method: 'POST', path: `${at(k)}/images`, multipart: [...names.map((n) => ['images[]', typeof n === 'string' ? file(n) : n]), ...more], ...rest })
  const row = (n, product, path, sort) => `insert into product_images (id, business_id, product_id, path, sort_order, created_at, updated_at) values (${n}, 1, ${id[product]}, 'products/${path}', ${sort}, '2026-02-03', '2026-02-03')`
  const main = (k, path) => `update products set image = '${path}' where id = ${id[k]}`
  const halt = `insert into cache (key, value, expiration) select replace(key, 'live-stamp:1', 'images:halt'), 's:3:"now";', 2000000000 from cache where key like '%live-stamp:1' on conflict do nothing`
  // ── إلى المنتج ──
  for (const n of ['photo.jpg', 'large.jpg', 'turned.jpg', 'art.png', 'alpha.png', 'ready.webp', 'pic.gif', 'small.jpg']) add(`upload/${n}`, 'admin_a', up('rose', [n]))
  add('upload/عدّةُ صور', 'p_noadjust', up('rose', ['photo.jpg', 'art.png', 'other.jpg']))
  add('upload/عدّةُ صورٍ بالإنجليزيّة', 'admin_a', up('rose', ['photo.jpg', 'small.jpg']), { before: en })
  add('upload/فوق الموجود', 'admin_a', up('rose', ['art.png']), { before: [main('rose', 'products/m.webp'), row(7001, 'rose', 'a.webp', 4)] })
  add('upload/الصورةُ مرّتين في دفعة', 'admin_a', up('rose', ['small.jpg', file('small.jpg', 'اسم آخر.jpg')]))
  add('upload/الصورةُ مرّتين في طلبين', 'admin_a', [up('rose', ['small.jpg']), up('rose', ['small.jpg'])])
  add('upload/بعضُها موجودٌ فيه', 'admin_a', [up('rose', ['small.jpg']), up('rose', ['small.jpg', 'other.jpg'])], { before: en })
  add('upload/رُفعت إلى صنفٍ آخر', 'admin_a', [up('rose', ['small.jpg']), up('ribbon', [file('small.jpg', 'زهرة.jpg')])])
  add('upload/صورٌ رُفعت كلُّها من قبل', 'admin_a', [up('rose', ['small.jpg', 'art.png']), up('ribbon', ['small.jpg', 'art.png'])], { before: en })
  add('upload/البكسلاتُ نفسها بصيغةٍ أخرى', 'admin_a', [up('rose', ['twin.png']), up('ribbon', ['twin2.png'])])
  add('upload/رُفعت كما هي قبل الفهرس', 'admin_a', up('ribbon', ['ready.webp']), { before: main('rose', 'products/old.webp'), files: { 'public/products/old.webp': 'ready.webp' } })
  add('upload/ملفُّها حُذف منذ فُهرست', 'admin_a', [up('rose', ['small.jpg']), { ...up('ribbon', ['small.jpg']), sql: `update products set image = null where id = ${id.rose}` }])
  add('upload/صورةُ الجار لا تُشارَك', 'admin_a', [up('rose', ['small.jpg']), { ...up('other', ['small.jpg']), as: 'admin_b' }])
  add('upload/لها صاحبان يُسمّى الآخر', 'admin_a', [up('ribbon', ['small.jpg']), up('rose', ['small.jpg', 'other.jpg'])])
  add('upload/صورةُ الموقع لا تُشارَك', 'admin_a', [{ method: 'POST', path: `${P}/categories/${id.c1}/card-image`, multipart: { image: file('small.jpg') } }, up('rose', ['small.jpg'])])
  add('upload/في معرض منتجٍ محذوف', 'admin_a', up('rose', ['ready.webp']), { before: row(7001, 'dead', 'old.webp', 1), files: { 'public/products/old.webp': 'ready.webp' } })
  add('upload/بصمةُ الأصل من المتصفّح', 'admin_a', [up('rose', ['small.jpg'], [['originals[0]', 'a'.repeat(64)]]), up('ribbon', ['small.jpg'], [['originals[]', 'a'.repeat(64)]])])
  add('upload/فهرسٌ تالف', 'admin_a', up('rose', ['small.jpg']), { files: { 'private/image-fingerprints/1/index.json': '={"x' } })
  add('upload/الخادمُ مشغول', 'admin_a', up('rose', ['photo.jpg', 'art.png']), { before: halt })
  add('upload/قائمةٌ منتظرة تالفة', 'admin_a', up('rose', ['photo.jpg']), { before: halt, files: { 'private/image-variants/backlog.json': '={"products/z.webp":{"since":"2026-01-02T03:04:05+04:00","reason":"x","attempts":2},"q' } })
  add('upload/فوق الخمس', 'admin_a', up('rose', ['photo.jpg', 'art.png']), { before: [main('rose', 'products/m.webp'), ...[1, 2, 3].map((n) => row(7000 + n, 'rose', `${n}.webp`, n))] })
  add('upload/فوق الخمس بالإنجليزيّة', 'admin_a', up('rose', ['photo.jpg'], [], json), { before: [en, main('rose', 'products/m.webp'), ...[1, 2, 3, 4].map((n) => row(7000 + n, 'rose', `${n}.webp`, n))] })
  add('upload/رفعان متزامنان على الخامسة', 'admin_a', { parallel: [up('rose', ['small.jpg']), up('rose', ['other.jpg'])] }, { before: [main('rose', 'products/m.webp'), ...[1, 2, 3].map((n) => row(7000 + n, 'rose', `${n}.webp`, n))], anyOrder: true, statusOnly: true, ignore: ['path', 'sort_order'] })
  add('upload/ليست صورة', 'admin_a', up('rose', ['not-image.txt', 'small.jpg']))
  add('upload/صورةٌ تالفة', 'admin_a', up('rose', ['broken.jpg']))
  add('upload/بلا صور', 'admin_a', post(`${at('rose')}/images`, {}, json))
  add('upload/بلا صلاحيّة', 'p_none', up('rose', ['small.jpg'], [], json))
  add('upload/منتجُ الجار', 'admin_a', up('other', ['small.jpg'], [], json))
  // ── مع المنتج وفي نسخه ──
  const create = (files, more = {}) => ({ method: 'POST', path: P, multipart: [...Object.entries({ name: 'منتجٌ بصورته', price: '2.5', cost: '1', category_id: String(id.c1), quantity: '3', ...more }), ...files] })
  add('store/بصوره', 'admin_a', create([['image', file('photo.jpg')], ['images[]', file('art.png')], ['images[]', file('small.jpg')]]))
  add('store/بصورةٍ مكرّرة', 'admin_a', [up('rose', ['small.jpg']), create([['images[]', file('small.jpg')], ['images[]', file('small.jpg')]])])
  add('store/بستّ صور', 'admin_a', create(Array.from({ length: 6 }, () => ['images[]', file('small.jpg')])))
  add('store/صورُ ما سقط حفظُه تزول', 'admin_a', create([['image', file('photo.jpg')]]), { before: "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2030-01-01')" })
  add('duplicate/بصورته', 'admin_a', post(`${at('rose')}/duplicate`), { before: main('rose', 'products/m.jpg'), files: { 'public/products/m.jpg': 'photo.jpg' } })
  add('duplicate/صورةٌ بلا امتداد', 'admin_a', post(`${at('rose')}/duplicate`), { before: main('rose', 'products/m'), files: { 'public/products/m': 'small.jpg' } })
  // ── بطاقة القسم ──
  const cardImage = (cat, name, more) => ({ method: 'POST', path: `${P}/categories/${id[cat]}/card-image`, multipart: name ? { image: file(name) } : { x: '1' }, ...more })
  for (const n of ['photo.jpg', 'large.jpg', 'turned.jpg', 'ready.webp', 'pic.gif']) add(`card/${n}`, 'admin_a', cardImage('c1', n))
  add('card/png', 'admin_a', cardImage('c1', 'alpha.png'))
  add('card/مرّتين', 'admin_a', [cardImage('c1', 'small.jpg'), cardImage('c2', 'small.jpg')])
  add('card/ليست صورة', 'admin_a', cardImage('c1', 'not-image.txt', json), { before: en })
  add('card/بلا صورة', 'admin_a', cardImage('c1', null, json))
  add('card/قسمُ الجار', 'admin_a', cardImage('cother', 'small.jpg', json))
}
