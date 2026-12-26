// C10 — النسخُ الاحتياطيّ والاستعادة على بيانات C2 الغنيّة: الملفُّ حرفًا بحرف، وكلُّ جدولٍ بعد المحو والإدراج. ‎node c10/backup.mjs [--only=re]‎
import { gzipSync } from 'node:zlib'
import { enter, get, json, patch, post, xhr } from './kit.mjs'
import { run, SID, supportFingerprint } from './runner.mjs'
import { main, world } from './world.mjs'
import { resolve } from 'node:path'
import { rmSync } from 'node:fs'
import { POC } from '../auto/lib.mjs'
const failed = await world(async (ids) => {
  const L = [], add = (name, steps, more = {}) => L.push({ name, steps, disk: true, ...more }), uid = (k) => ids.users[`${k}@poc.test`]
  const create = post('/admin/backup/create', {}, { referer: '/admin/settings?section=backup' }), latest = (bid = 1) => get(`/admin/backup/latest/download?expected_business_id=${bid}`), whole = (bid = 1) => get(`/admin/backup/download?expected_business_id=${bid}`)
  const back = (form = { confirm: '1' }) => post('/admin/backup/latest/restore', form, { referer: '/admin/settings?section=backup' })
  const upload = (bytes, more = [['confirm', '1']], name = 'b.json') => ({ method: 'POST', path: '/admin/backup/restore', referer: '/admin/settings?section=backup', multipart: [...(bytes === null ? [] : [['backup', { name, type: 'application/json', bytes }]]), ...more] })
  for (const [who, bid] of [['admin_a', 1], ['admin_b', 2], ['sales_a', 1]]) add(`download/${who}`, [...enter(who), whole(bid)])
  add('download/guard', [...enter('admin_a'), get('/admin/backup/download'), whole(2), get('/admin/backup/latest/download')])
  for (const f of ['weekly', 'manual', 'daily', 'hourly', '']) add(`frequency/${f || 'empty'}`, [...enter('admin_a'), post('/admin/backup/frequency', { frequency: f }), post('/admin/backup/frequency', { frequency: f })])
  add('create/then download', [...enter('admin_a'), create, latest()])
  add('create/other shop', [...enter('admin_b'), create, latest(2)])
  add('latest/none', [...enter('admin_a'), latest(), back()])
  add('create/throttle 6', [...enter('admin_b'), ...Array(7).fill(create)], { disk: 'last' })
  add('restore/not owner', [...enter('manager_a'), create, back(), upload(Buffer.from('{}'))])
  add('restore/not confirmed', [...enter('admin_a'), back({}), back({ confirm: '0' }), upload(null, []), json(back({}))])
  const HURT = "delete from order_items where id in (select id from order_items order by id limit 5); update customers set name = 'غُيّر', deleted_at = now() where business_id = 1; update products set price = price + 1 where business_id = 1; update businesses set phone = '000', name = 'غُيّر' where id = 1; insert into customers (business_id, name, phone) values (1, 'بعد النسخة', '1'); update users set name = 'غُيّر', status = 'موقوف', phone = 'x' where email in ('sales_a@poc.test', 'manual_a@poc.test'); update users set name = 'أنا' where email = 'admin_a@poc.test'"
  add('restore/round trip', [...enter('admin_a'), create, { sql: HURT }, back(), get('/subscription-expired')])
  add('restore/round trip other shop untouched', [...enter('admin_b'), create, { sql: HURT.replaceAll('business_id = 1', 'business_id = 2') }, back()])
  add('restore/en', [...enter('admin_a'), create, back()], { before: `update users set locale = 'en' where id = ${uid('admin_a')}` })
  // ملفٌّ يحمله صاحبُه: من تنزيل Laravel نفسِه ثمّ يُعبث به
  const file = (tamper, wrap = (s) => Buffer.from(s)) => async ({ q, whole: res }) => { const data = JSON.parse(res.text); await tamper(data, q); return upload(wrap(JSON.stringify(data))) }
  const from = (who, bid) => [...enter(who), { ...whole(bid), on: 'laravel', keep: 'whole' }]
  const t = (name, tamper, more = {}, wrap) => add(`upload/${name}`, [...from('admin_b', 2), file(tamper, wrap), get('/subscription-expired')], more)
  t('as it is', () => {}); t('gzip', () => {}, {}, (s) => gzipSync(s)); t('after damage', () => {}, {})
  t('old version', (d) => { d.meta.version = 2 }); t('other app', (d) => { d.meta.app = 'x' }); t('no meta', (d) => { delete d.meta }); t('another shop', (d) => { d.meta.business_id = 1 }); t('text id', (d) => { d.meta.business_id = '2' })
  t('stolen parent', async (d, q) => { d.orders = d.orders.slice(0, 1); const [o] = await q('select * from order_items where order_id in (select id from orders where business_id = 1) limit 1'); d.order_items = [{ id: 900001, order_id: Number(o.order_id), name: 'x', quantity: 1, price: 1, total: 1 }] })
  t('stolen declared reference', async (d, q) => { const [c] = await q('select id from customers where business_id = 1 limit 1'); if (d.orders[0]) d.orders[0].customer_id = Number(c.id) })
  t('stolen undeclared reference', async (d, q) => { const [u] = await q('select id from users where business_id = 1 limit 1'); d.activity_logs[0] ? (d.activity_logs[0].user_id = Number(u.id)) : d.activity_logs.push({ id: 900001, user_id: Number(u.id), user_name: 'x', action: 'x', description: 'x' }) })
  t('forced business id', (d) => { for (const r of d.categories) r.business_id = 1; d.customers.push({ ...d.customers[0], id: 900002, business_id: 1, name: 'مدسوس', phone: '5' }) })
  t('unknown columns and tables', (d) => { for (const r of d.customers) r.evil = 'x'; d.businesses = [{ id: 1, name: 'x' }]; d.plans = [{ id: 1, name: 'x' }]; d.subscriptions = [{ id: 1 }] })
  t('foreign files', (d) => { for (const r of d.products) r.image = 'products/other-shop.png'; d.business.logo = 'logos/other.png'; d.settings.push({ ...d.settings[0], id: 900003, key: 'doc_cover', value: 'x/y.png' }, { ...d.settings[0], id: 900004, key: 'free_text', value: 'x/y.png' }) })
  t('foreign domain', (d) => { d.website_domains = [{ id: 900004, normalized_hostname: 'evil.test' }] })
  t('users', (d) => { d.users.push({ email: 'new.one@poc.test', name: 'جديد', role: 'super_admin', status: 'نشط', permissions: '["pos"]' }, { email: 'admin_a@poc.test', name: 'مسروق', role: 'cashier' }, { email: '', name: 'x' }, { name: 'بلا بريد' }, { email: 'plain@poc.test', name: 'بلا دور', avatar: 'x.png' }); for (const u of d.users) if (u.email === 'cashier_b@poc.test') Object.assign(u, { role: 'manager', permissions: '["orders","pos"]', monthly_target: '5.500', dashboard_money: false }) }, { before: `insert into pos_till_tickets (business_id, user_id, cashier_id, nonce, issued_at, expires_at) values (2, ${uid('cashier_b')}, ${uid('cashier_b')}, 'bk-1', now(), now() + interval '1 day')` })
  // ما حملته نسخٌ أُخذت بعد استعادةٍ قديمة: القائمةُ مرمَّزةٌ مرّتين فأكثر، أو لا تُفهم، أو أقدمُ من عمودها
  for (const [n, list] of [['once', '["orders"]'], ['twice', JSON.stringify('["orders"]')], ['three times', JSON.stringify(JSON.stringify('["orders"]'))], ['array', ['orders', 'أ/ب']], ['empty', '[]'], ['none', null], ['junk', '{x'], ['scalar', '"orders"'], ['number', 7], ['absent', undefined]]) for (const who of ['cashier_b@poc.test', 'brand.new@poc.test'])
    t(`users/permissions ${n} ${who[0]}`, (d) => { let u = d.users.find((x) => x.email === who); if (!u) d.users.push((u = { email: who, name: 'من النسخة', role: 'manager', status: 'نشط', permissions_known: '2027-01' })); if (list === undefined) { delete u.permissions; delete u.permissions_known } else u.permissions = list })
  t('missing tables', (d) => { delete d.customers; d.products = null; d.orders = 'x'; delete d.users })
  t('no table shape: extra row with fewer columns', (d) => { d.customers.push({ id: 900009, name: 'x' }) })
  t('shape differs', (d) => { if (d.categories.length > 1) delete d.categories[1].name; else d.categories.push({ id: 1 }) })
  for (const [n, b] of [['garbage', Buffer.from('not json')], ['empty object', Buffer.from('{}')], ['list', Buffer.from('[1]')], ['number', Buffer.from('5')], ['cut gzip', gzipSync('{"a":1}').subarray(0, 12)], ['bomb', gzipSync(Buffer.alloc(53 * 1024 * 1024, 32))], ['sealed by nobody', Buffer.concat([Buffer.from('ABAAD-BKP-1\n'), Buffer.alloc(120, 7)])], ['starts like sealed', Buffer.from('AB{}')]]) add(`upload/${n}`, [...enter('admin_b'), upload(b)])
  add('support/create', [...enter('admin_a'), patch(SID, { impersonator_id: uid('super'), impersonator_fp: supportFingerprint(uid('super'), 'k'.repeat(60)) }), create, back()], { before: `update users set remember_token = repeat('k', 60) where id = ${uid('super')}` })
  const bad = await main('backup', L, run); rmSync(resolve(POC, 'laravel-ref/storage/app/private/backups'), { recursive: true, force: true }); void xhr; return bad
}, ['seed.php', '../c2/seed.php'])
process.exit(failed ? 1 : 0)
