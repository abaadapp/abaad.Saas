// A message to the platform reaches the phones of those who may read it, and nobody else; and what the push itself says.
import assert from 'node:assert/strict'
import { createDecipheriv, createECDH, createHmac, createPublicKey, verify } from 'node:crypto'
import { beforeEach, describe, test } from 'node:test'
import { world } from './kit.mjs'
import { authorization, encrypt, goodKeys, knownService, makeKeys } from '../server/app/push/web_push.ts'

const w = await world({ connections: 4 }), admin = await w.as('super'), sales = await w.as('psales'), shop = await w.as('admin_a')
const NOTICES = '7101', SALES = '7102'
for (const [id, purpose, inbox] of [[NOTICES, 'notifications', true], [SALES, 'crm_sales', false]])
  await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, purpose, supports_inbox, connected_at, created_at, updated_at) values ('platform', null, '701', $1, '+968', $2, 'active', $3, $4, now(), now(), now())", [id, w.sealed('t'), purpose, inbox])
const OWNER = '96891230001', LEAD = '96891230002', CUSTOMER = '96891230003'
await w.q("update users set phone = $1 where id = (select min(id) from users where business_id = 1 and role = 'admin')", [OWNER])

let n = 0
const writes = async (line, from, text, id = 'wamid.in' + ++n) => {
  const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '701', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: line }, contacts: [{ profile: { name: 'سالم' }, wa_id: from }], messages: [{ from, id, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }] } }] }] })
  const r = await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body })
  assert.equal(r.status, 200)
}
const phone = (name) => { const e = createECDH('prime256v1'); e.generateKeys(); return { endpoint: `https://fcm.googleapis.com/fcm/send/${name}`, p256dh: e.getPublicKey('base64url'), auth: Buffer.alloc(16, 7).toString('base64url') } }
const asks = { headers: { Accept: 'application/json' } }
/** As the screen does it: the key first, then the address made with it */
const on = async (who, name) => { await who.get('/super-admin/push', asks); const r = await who.post('/super-admin/push', phone(name)); assert.equal(r.status, 200, r.text) }
const rang = () => w.outside.calls.filter((c) => c.url.includes('fcm.googleapis.com')).map((c) => c.url.split('/').pop()).sort()
/** Pushes leave after the answer: wait for as many as expected, then a little for one too many */
const rings = async (want) => { for (let i = 0; i < 60 && rang().length < want.length; i++) await new Promise((r) => setTimeout(r, 50)); await new Promise((r) => setTimeout(r, 250)); assert.deepEqual(rang(), want) }
// The limit of requests in a minute is counted in `cache`: each test begins its own minute
beforeEach(async () => { await w.q('delete from push_subscriptions'); await w.q('delete from cache'); w.outside.calls.length = 0; w.outside.rules = [{ url: 'fcm.googleapis.com', answer: { status: 201 } }] })

test('before the table is there: no button, a message arrives as always, and people still sign out', async () => {
  await w.q('alter table push_subscriptions rename to push_away')
  try {
    assert.deepEqual((await admin.get('/super-admin/push', asks)).json, { ready: false }); assert.equal((await admin.post('/super-admin/push', phone('x'), { status: 503 })).status, 503)
    await writes(SALES, LEAD, 'قبل الجدول'); assert.equal((await w.one("select count(*) n from crm_messages where body = 'قبل الجدول'")).n, 1)
    const leaving = await w.as('psales'); assert.equal((await leaving.post('/logout')).status < 400, true)
  } finally { await w.q('alter table push_away rename to push_subscriptions') }
  await w.q('delete from crm_messages')
})

describe('who is told', () => {
  test('a lead: the admin and the salesperson; a merchant on WhatsApp or the help page: the admin alone', async () => {
    await on(admin, 'admin'); await on(sales, 'sales')
    await writes(SALES, LEAD, 'كم السعر؟'); await rings(['admin', 'sales'])
    assert.equal((await w.one('select count(*) n from crm_messages')).n, 1)
    w.outside.calls.length = 0; await writes(NOTICES, OWNER, 'عندي سؤال'); await rings(['admin'])
    w.outside.calls.length = 0; assert.equal((await shop.post('/admin/help', { subject: 's', category: 'أخرى', body: 'من النظام' })).status < 400, true)
    assert.equal((await w.one("select count(*) n from support_conversations where channel = 'in_app' and subject = 's'")).n, 1); await rings(['admin'])
  })
  test('a customer of a shop who answers the notice of an order: nothing stored, nobody told', async () => {
    await on(admin, 'admin'); await writes(NOTICES, CUSTOMER, 'متى يصل الورد؟'); await rings([])
    assert.deepEqual(await w.q("select id from support_messages where body like '%الورد%' union select id from crm_messages where body like '%الورد%'"), [])
  })
  test('the same message sent twice by Meta rings once', async () => { await on(admin, 'admin'); await writes(SALES, LEAD, 'مرة', 'wamid.twice'); await writes(SALES, LEAD, 'مرة', 'wamid.twice'); await rings(['admin']) })
  test('an account that was stopped, or is no longer on the platform, is silent at once', async () => {
    await on(sales, 'sales'); await w.q("update users set status = 'موقوف' where id = 2"); await writes(SALES, LEAD, 'x'); await rings([])
    await w.q("update users set status = 'نشط', role = 'cashier' where id = 2"); await writes(SALES, LEAD, 'x'); await rings([])
    await w.q("update users set role = 'platform_sales' where id = 2"); await writes(SALES, LEAD, 'x'); await rings(['sales'])
  })
})

describe('the device', () => {
  test('turned on, seen by its own device alone, tried, turned off', async () => {
    const before = (await admin.get('/super-admin/push', asks)).json
    assert.deepEqual([before.ready, before.endpoint, before.key.length], [true, null, 87])
    await on(admin, 'admin'); const seen = (await admin.get('/super-admin/push', asks)).json
    assert.deepEqual([seen.endpoint, seen.key], ['https://fcm.googleapis.com/fcm/send/admin', before.key])
    assert.equal((await sales.get('/super-admin/push', asks)).json.endpoint, null)
    assert.equal((await admin.post('/super-admin/push/test')).status, 200); assert.deepEqual(rang(), ['admin'])
    assert.equal((await sales.post('/super-admin/push/test')).status, 409)
    assert.equal((await admin.del('/super-admin/push')).status, 200); assert.deepEqual(await w.q('select id from push_subscriptions'), [])
  })
  test('one device is one row, whatever address its browser takes', async () => { await on(admin, 'one'); await on(admin, 'two'); assert.equal((await w.one('select endpoint from push_subscriptions')).endpoint.split('/').pop(), 'two') })
  test('signing out silences it', async () => {
    const other = await w.as('psales'); await on(other, 'leaving'); await on(admin, 'admin'); await other.post('/logout')
    assert.deepEqual((await w.q('select user_id from push_subscriptions')).map((r) => r.user_id), [1])
  })
  test('somebody else signs in on the device: the notifications of the one before end; he himself keeps them', async () => {
    const lent = await w.as('psales'); await on(lent, 'lent'); const left = async () => (await w.q('select user_id from push_subscriptions')).length
    const enters = async (who) => { const cookie = lent.cookie().split('; ').filter((c) => c.startsWith('abaad_push=')).join('')
      const page = await fetch(w.base + '/login', { headers: { Cookie: cookie } }), jar = page.headers.getSetCookie().map((c) => c.split(';')[0]), token = decodeURIComponent(jar.find((c) => c.startsWith('XSRF-TOKEN=')).slice(11))
      const r = await fetch(w.base + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: [...jar, cookie].join('; '), 'X-XSRF-TOKEN': token, 'Content-Type': 'application/json', Accept: 'text/html' }, body: JSON.stringify({ email: who + '@poc.test', password: 'test-only' }) }); assert.equal(r.status, 302); assert.ok(!r.headers.get('location').endsWith('/login')) }
    await enters('psales'); assert.equal(await left(), 1); await enters('admin_a'); assert.equal(await left(), 0)
  })
  test('an account deleted and brought back does not ring its old phone', async () => {
    await on(sales, 'sales'); assert.equal((await admin.del('/super-admin/users/2')).status < 400, true); assert.deepEqual(await w.q('select id from push_subscriptions'), [])
    await w.q('update users set deleted_at = null where id = 2')
  })
  test('two windows of one device at once: one row, no error', async () => {
    await on(admin, 'first'); const all = await Promise.all(['a', 'b', 'c', 'd'].map((x) => admin.post('/super-admin/push', phone(x)))); assert.deepEqual(all.map((r) => r.status), [200, 200, 200, 200]); await w.one('select id from push_subscriptions')
  })
  test('a failed one is not sent again over a newer one', async () => {
    await on(admin, 'admin'); let first = true; w.outside.rules = [{ url: 'fcm.googleapis.com', answer: () => { const status = first ? 503 : 201; first = false; return { status } } }]
    await writes(SALES, LEAD, 'قديمة'); await rings(['admin']); await writes(SALES, LEAD, 'جديدة'); await rings(['admin', 'admin']); await new Promise((r) => setTimeout(r, 3300)); assert.equal(rang().length, 2)
  })
  test('an address the phone service no longer knows is forgotten; one that fails is tried again and kept', async () => {
    await on(admin, 'admin'); w.outside.rules = [{ url: 'fcm.googleapis.com', answer: { status: 503 } }]; await writes(SALES, LEAD, 'x')
    await new Promise((r) => setTimeout(r, 3600)); assert.deepEqual(rang(), ['admin', 'admin']); await w.one('select id from push_subscriptions')
    w.outside.rules = [{ url: 'fcm.googleapis.com', answer: { status: 410 } }]; await writes(SALES, LEAD, 'y'); await new Promise((r) => setTimeout(r, 500))
    assert.deepEqual(await w.q('select id from push_subscriptions'), []); assert.equal((await w.one("select count(*) n from crm_messages where body = 'y'")).n, 1)
  })
  test('a merchant has no way in, and an address outside the known services is refused', async () => {
    for (const [who, status] of [[shop, 409], [admin, 200]]) assert.equal((await who.post('/super-admin/push', phone('shop'))).status, status) // 409: the door of the platform sends a merchant's screen away
    assert.deepEqual((await w.q('select user_id from push_subscriptions')).map((r) => r.user_id), [1]); await w.q('delete from push_subscriptions')
    for (const endpoint of ['https://example.test/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.example.test/x', 'https://127.0.0.1/x', '']) assert.equal((await admin.post('/super-admin/push', { ...phone('x'), endpoint })).status, 422, endpoint)
    assert.equal((await admin.post('/super-admin/push', { ...phone('x'), p256dh: 'AAAA' })).status, 422); assert.deepEqual(await w.q('select id from push_subscriptions'), [])
  })
  test('the sending key is not readable in the settings', async () => { await admin.get('/super-admin/push', asks); const { value } = await w.one("select value from settings where key = 'web_push_keys'"); assert.ok(!Buffer.from(value, 'base64').toString().includes('privateKey')) })
  test('a push that breaks inside never touches the message', async () => {
    const late = await w.one("select count(*) n from crm_messages"); await w.q('alter table push_subscriptions rename to push_away')
    try { await writes(SALES, LEAD, 'بلا جدول'); assert.equal((await w.one('select count(*) n from crm_messages')).n, late.n + 1) } finally { await w.q('alter table push_away rename to push_subscriptions') }
  })
})

describe('what leaves', () => {
  test('the encryption is that of the standard: the example of RFC 8291', () => {
    const out = encrypt('When I grow up, I want to be a watermelon', 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'BTBZMqHH6r4Tts7J_aSIgg', { salt: 'DGv6ra1nlYgDCS1FRnbzlw', privateKey: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' })
    assert.equal(out.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })
  test('a phone opens an Arabic message with its own key', () => {
    const e = createECDH('prime256v1'); e.generateKeys(); const auth = Buffer.alloc(16, 9), box = encrypt('مرحبًا', e.getPublicKey('base64url'), auth.toString('base64url'))
    const mac = (k, ...d) => { const h = createHmac('sha256', k); d.forEach((x) => h.update(x)); return h.digest() }, theirs = box.subarray(21, 86)
    const prk = mac(box.subarray(0, 16), mac(mac(auth, e.computeSecret(theirs)), 'WebPush: info\0', e.getPublicKey(), theirs, '\x01'))
    const d = createDecipheriv('aes-128-gcm', mac(prk, 'Content-Encoding: aes128gcm\0\x01').subarray(0, 16), mac(prk, 'Content-Encoding: nonce\0\x01').subarray(0, 12)); d.setAuthTag(box.subarray(-16))
    assert.equal(Buffer.concat([d.update(box.subarray(86, -16)), d.final()]).toString(), 'مرحبًا\x02')
  })
  test('the sender signs for that service alone, for less than a day', () => {
    const keys = makeKeys(), [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(authorization('https://web.push.apple.com/abc', keys, 'https://x.test', 0)), [h, p, s] = t.split('.'), pub = Buffer.from(k, 'base64url')
    assert.deepEqual(JSON.parse(Buffer.from(p, 'base64url')), { aud: 'https://web.push.apple.com', exp: 43200, sub: 'https://x.test' })
    assert.ok(verify('sha256', Buffer.from(`${h}.${p}`), { key: createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: pub.subarray(1, 33).toString('base64url'), y: pub.subarray(33).toString('base64url') } }), dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')))
  })
  test('the four services and no other', () => {
    for (const u of ['https://fcm.googleapis.com/a', 'https://web.push.apple.com/a', 'https://updates.push.services.mozilla.com/a', 'https://wns2-x.notify.windows.com/a']) assert.ok(knownService(u), u)
    for (const u of ['https://evilpush.apple.com.x/a', 'https://fcm.googleapis.com:8080/a', 'https://u:p@fcm.googleapis.com/a', 'nonsense']) assert.ok(!knownService(u), u)
    assert.ok(!goodKeys(Buffer.alloc(65, 4).toString('base64url'), Buffer.alloc(16).toString('base64url')))
  })
})
