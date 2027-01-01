// A number without a card answers who wrote to it, out of Meta's free replies of the month: replies alone, counted before they
// leave, and stopped before the thousand. A form is charged from the first one, so the lock holds it as before.
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { w, owner, neighbour, sent, sweep, published, runs, customer, fromSite, writes } from './flows-kit.mjs'

const boss = await w.as('super'), SWITCH = '/super-admin/whatsapp/billing-lock/free', open = (enabled = true) => boss.post(SWITCH, { enabled })
const facts = (more = {}) => JSON.stringify({ owner_known: true, abaad_known: true, reach: 1, funding: 'absent', token_sends: true, phone_in_account: true, ...more })
const billing = (state = 'unverified', code = null, more = {}) => w.q("insert into whatsapp_billings (business_id, waba_id, state, code, facts, checked_at, created_at, updated_at) values (1, '601', $1, $2, $3, now(), now(), now())", [state, code, facts(more)])
const used = async () => (await w.q("select split_part(value, ':', 2)::int n from whatsapp_flow_marks where kind = 'free'"))[0]?.n ?? 0
const count = async (n) => { await w.q("update whatsapp_flow_marks set value = split_part(value, ':', 1) || ':' || $1::text where kind = 'free'", [n]) }
const chat = async () => (await w.q('select id from whatsapp_chats where business_id = 1 order by id desc limit 1'))[0].id
const reply = async (text = 'أهلًا بك') => { const r = await owner.post(`/admin/whatsapp-inbox/${await chat()}/reply`, { body: text, client_key: crypto.randomUUID() }, { headers: { Accept: 'application/json' } }); return r }
const card = async () => (await owner.get('/admin/integrations/whatsapp')).text
beforeEach(async () => { await w.q("delete from settings where key = 'whatsapp_billing_free'"); await w.q('delete from whatsapp_billing_events'); await w.q('delete from whatsapp_billings'); await w.q("update whatsapp_connections set billing_exempt = false where owner_type = 'business'") })

test('closed: nothing leaves without proof of who pays, as before', async () => { await billing(); await writes('api', '96891110001', 'مرحبا'); w.outside.calls.length = 0; await reply(); assert.equal(sent().length, 0) })
test('open: a clerk answers who wrote, from the shop’s own number, and it is counted; who pays is not called proven', async () => {
  await billing(); await open(); await writes('api', '96891110001', 'مرحبا'); w.outside.calls.length = 0; const before = await used(), r = await reply(); assert.ok(r.status < 400, r.text.slice(0, 300)); assert.deepEqual(sent().map((c) => [c.url.includes('/6101/'), c.body.type, c.body.to]), [[true, 'text', '96891110001']]); assert.equal(await used(), before + 1); assert.equal((await w.one('select state from whatsapp_billings')).state, 'unverified')
})
test('Meta says there is no card: that is the very case', async () => { await billing('problem', 'billing_no_payment_method'); await open(); await writes('api', '96891110001', 'مرحبا'); w.outside.calls.length = 0; await reply(); assert.equal(sent().length, 1) })
test('an automation: words to who wrote within the day, and a form to nobody, with the reason said', async () => {
  await billing(); await open(); await published({}); await writes('api', '96891110002', 'مرحبا'); w.outside.calls.length = 0; const before = await used()
  await fromSite(await customer({ phone: '96891110002' })); await fromSite(await customer({ phone: '96891110003' })); await sweep()
  assert.deepEqual(sent().map((c) => [c.body.type, c.body.to]), [['text', '96891110002']]); assert.deepEqual((await runs()).map((r) => [r.recipient_phone, r.status, r.reason]).sort(), [['96891110002', 'sent', null], ['96891110003', 'skipped', 'needs_card']]); assert.equal(await used(), before + 1)
})
test('it stops before the thousand, two at once do not pass it, and a new month begins anew', async () => {
  await billing(); await open(); await writes('api', '96891110001', 'مرحبا'); await reply(); await count(949); w.outside.calls.length = 0
  await Promise.all([reply('١'), reply('٢'), reply('٣')]); assert.equal(sent().length, 1); assert.equal(await used(), 950); await reply(); assert.equal(sent().length, 1); assert.match(await card(), /انتهت ردودك المجانية|free_spent|stop_at/)
  await w.q("update whatsapp_flow_marks set value = '2020-01:950' where kind = 'free'"); await reply(); assert.equal(sent().length, 2); assert.equal(await used(), 1)
})
test('an account of Abaad or of a partner, one not read, one Abaad stopped, or one Meta refused for payment: nothing', async () => {
  await open(); await writes('api', '96891110001', 'مرحبا')
  for (const [s, c, f] of [['unverified', null, { abaad_access: 'owned' }], ['unverified', null, { partner_owned: true }], ['unverified', null, { owner_known: false }], ['recheck', 'billing_revoked', {}], ['problem', 'billing_payment_refused', {}]]) { await w.q('delete from whatsapp_billings'); await billing(s, c, f); w.outside.calls.length = 0; await reply(); assert.equal(sent().length, 0, `${s} ${c} ${JSON.stringify(f)}`) }
})
test('Meta refuses a reply for want of a card: the number stops at once, and does not try the next', async () => {
  await billing(); await open(); await writes('api', '96891110001', 'مرحبا'); w.outside.rules.unshift({ url: '/messages', answer: { status: 400, json: { error: { code: 131042, message: 'payment' } } } }); w.outside.calls.length = 0
  await reply(); assert.equal((await w.one('select code from whatsapp_billings')).code, 'billing_payment_refused'); await reply(); assert.equal(sent().length, 1)
})
test('the bell says it at 800 and when it stops; and a neighbour hears nothing', async () => {
  await billing(); await open(); await writes('api', '96891110001', 'مرحبا'); await reply(); const bell = async (who) => JSON.stringify((await who.get('/admin/notifications/feed')).json ?? '')
  assert.ok(!(await bell(owner)).includes('wa-free-')); await count(812); await w.q('delete from cache'); assert.match(await bell(owner), /812 من 1000/); assert.ok(!(await bell(neighbour)).includes('wa-free-')); await count(950); await w.q('delete from cache'); assert.match(await bell(owner), /توقفت ردود واتساب المجانية/)
})
test('only the platform opens it', async () => { await owner.post(SWITCH, { enabled: true }); assert.equal((await w.q("select 1 from settings where key = 'whatsapp_billing_free'")).length, 0); })
