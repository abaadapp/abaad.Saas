// A merchant who adds a card at Meta and goes on alone, with nothing asked of the platform: the same questions the platform's own
// review asks of Meta. What Meta contradicts, or Abaad stopped by its own hand, does not open by the merchant's word.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5, settings: { META_ABAAD_BUSINESS_IDS: '900' } }), owner = await w.as('admin_a'), boss = await w.as('super'), neighbour = await w.as('admin_b')
await w.wholePlan(); await w.q("insert into settings (business_id, key, value) values (null, 'whatsapp_enabled', '1'), (null, 'whatsapp_merchant_link_pilot', '1,2')")
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true where id in (1, 2)")
const SWITCH = '/super-admin/whatsapp/billing-lock/self', DONE = '/admin/integrations/whatsapp/billing/request'
const meta = ({ owner: id = '42', funding = { primary_funding_id: 'F1' }, fails = false } = {}) => { w.outside.rules = [
  { url: '/debug_token', answer: { json: { data: { is_valid: true, app_id: '1001', expires_at: 0, granular_scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'].map((scope) => ({ scope, target_ids: ['610'] })) } } } },
  { url: '/610/phone_numbers', answer: { json: { data: [{ id: '6190', display_phone_number: '+968 9000 0009' }] } } },
  { url: '/610', answer: fails ? { status: 500, json: {} } : { json: { id: '610', ownership_type: 'SELF', owner_business_info: { id, name: 'Owner' }, ...funding } } } ] }
const row = () => w.one("select state, code, evidence, stopped_at from whatsapp_billings where waba_id = '610'")
const off = async () => { await boss.post(SWITCH, { enabled: false }); assert.equal((await w.one("select value from settings where key = 'whatsapp_billing_self'")).value, '0') }
const press = async (who = owner) => { await w.q('delete from cache'); await who.post(DONE, { kind: 'business_app' }); return row() }
const card = async () => (await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.billing
beforeEach(async () => {
  for (const t of ['whatsapp_billing_events', 'whatsapp_billings', 'whatsapp_billing_trials', 'cache', 'jobs']) await w.q(`delete from ${t}`); await w.q("delete from settings where key = 'whatsapp_billing_self'"); await w.q("delete from whatsapp_connections where owner_type = 'business'")
  await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, coexistence, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '610', '6190', '+968 9000 0009', $1, 'active', true, true, false, now(), now(), now())", [w.sealed('t')]); meta()
})

test('stopped by the platform: the request waits for Abaad, as it always did', async () => { await off(); assert.equal((await card()).self, false); assert.equal((await press()).state, 'pending') })
test('nobody but the platform stops it', async () => { await owner.post(SWITCH, { enabled: false }); assert.equal((await w.q("select 1 from settings where key = 'whatsapp_billing_self'")).length, 0); assert.equal((await card()).self, true) })
test('with nothing asked of the platform: the merchant presses once and the number sends; the record says it was his word', async () => {
  assert.deepEqual([(await card()).self, (await card()).may_request], [true, true]); const r = await press(); assert.equal(r.state, 'proven'); assert.match(r.evidence.kind ?? JSON.parse(r.evidence).kind, /أكّده التاجر بنفسه/)
  assert.equal((await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.sends, true); assert.equal((await w.q("select 1 from whatsapp_billing_events where event = 'confirmed'")).length, 1)
})
test('who asked before, and waited, goes on alone too', async () => { await off(); assert.equal((await press()).state, 'pending'); await w.q("delete from settings where key = 'whatsapp_billing_self'"); assert.equal((await card()).may_request, true); assert.equal((await press()).state, 'proven') })
test('Meta says there is no card: told so, and after it is added the same button goes on', async () => {
  meta({ funding: {} }); assert.deepEqual([(await press()).state, (await row()).code], ['problem', 'billing_no_payment_method']); assert.equal((await card()).may_request, true); meta(); assert.equal((await press()).state, 'proven')
})
test('Meta refuses a message for the card: this number stops at once, and the merchant starts it again himself', async () => {
  await press(); const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '610', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '6190' }, statuses: [{ id: 'wamid.1', status: 'failed', timestamp: String(Math.floor(Date.now() / 1000)), recipient_id: '1', errors: [{ code: 131042, title: 'payment' }] }] } }] }] })
  await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body }); assert.deepEqual([(await row()).state, (await row()).code], ['problem', 'billing_payment_refused'])
  assert.equal((await card()).may_retry, true); await owner.post('/admin/integrations/whatsapp/billing/retry', { kind: 'business_app' }); assert.equal((await row()).state, 'proven')
})
test('the account is Abaad’s, or Meta does not answer: it does not open', async () => {
  meta({ owner: '900' }); assert.notEqual((await press()).state, 'proven'); await w.q('delete from whatsapp_billings')
  meta({ fails: true }); assert.notEqual((await press()).state, 'proven')
})
test('what Abaad stopped is not lifted by the merchant', async () => {
  await press(); await w.q("update whatsapp_billings set state = 'recheck', code = 'billing_revoked'"); assert.equal((await card()).self, false); assert.notEqual((await press()).state, 'proven'); assert.equal((await card()).self, false); assert.notEqual((await press()).state, 'proven')
})
test('stopped later: who runs goes on, the next one waits', async () => { await press(); await off(); assert.equal((await row()).state, 'proven'); await w.q('delete from whatsapp_billings'); assert.equal((await press()).state, 'pending') })
test('another shop presses: nothing of this one changes', async () => { await neighbour.post(DONE, { kind: 'business_app' }); assert.equal((await w.q('select 1 from whatsapp_billings')).length, 0) })

const reopen = () => boss.post('/super-admin/businesses/1/whatsapp/billing/reopen', { reason: 'يُراجع', kind: 'business_app' })
const now = async (...a) => { await w.q('delete from cache'); return a.length ? owner.post(...a) : row() }
test('Abaad stopped it, then the card is taken off and put back, or Meta refuses late: the stop is still Abaad’s', async () => {
  await press(); await reopen(); assert.equal((await row()).code, 'billing_revoked'); meta({ funding: {} }); await press(); meta(); assert.notEqual((await press()).state, 'proven'); assert.notEqual((await press()).state, 'proven'); assert.equal((await card()).self, false)
  await w.q("update whatsapp_billings set state = 'problem', code = 'billing_payment_refused'"); await now('/admin/integrations/whatsapp/billing/retry', { kind: 'business_app' }); assert.deepEqual([(await row()).state, (await row()).code], ['recheck', 'billing_revoked'])
})
test('Abaad stops it while Meta is being asked: the stop stands', async () => {
  let once = true; const rules = w.outside.rules; w.outside.rules = [{ url: 'primary_funding_id', answer: async () => { if (once) { once = false } else await reopen(); return { json: { id: '610', primary_funding_id: 'F1' } } } }, ...rules]
  await press(); assert.equal((await w.q("select 1 from whatsapp_billing_events where code = 'billing_revoked'")).length, 1, 'the stop came in between'); assert.notEqual((await row()).state, 'proven')
})
test('stopped and opened twice at once, it is what was said last', async () => {
  const two = await w.as('super'); for (let i = 0; i < 5; i++) { await Promise.all([boss.post(SWITCH, { enabled: true }), two.post(SWITCH, { enabled: true })]); await Promise.all([boss.post(SWITCH, { enabled: false }), two.post(SWITCH, { enabled: false })]); assert.equal((await card()).self, false) }
  assert.equal((await w.q("select 1 from settings where key = 'whatsapp_billing_self'")).length, 1)
})
test('Meta does not answer: the number stays closed, and the same button is there to press again', async () => { meta({ fails: true }); await press(); const c = await card(); assert.notEqual(c.state, 'proven'); assert.equal(c.may_request, true); meta(); assert.equal((await press()).state, 'proven') })
test('who went on alone is not called proven', async () => { await press(); const c = await card(); assert.deepEqual([c.label, c.self_confirmed], ['يعمل بتأكيد التاجر', true]) })
test('pressed twice at once, it works and stays so', async () => {
  const two = await w.as('admin_a'); for (const gap of [0, 20, 60, 120]) { await w.q('delete from whatsapp_billings'); await w.q('delete from cache'); const one = owner.post(DONE, { kind: 'business_app' }); await new Promise((r) => setTimeout(r, gap)); await Promise.all([one, two.post(DONE, { kind: 'business_app' })]); assert.equal((await row()).state, 'proven', String(gap)) }
})
test('Abaad may stop a number in any state, and stopping the way alone gives it back what needs a look', async () => {
  await card(); await w.q("insert into whatsapp_billings (business_id, waba_id, state, created_at, updated_at) values (1, '610', 'unverified', now(), now())"); await reopen(); assert.equal((await row()).code, 'billing_revoked')
  await w.q('delete from whatsapp_billings'); await w.q('delete from whatsapp_billing_events'); await press(); await off(); meta({ funding: { primary_funding_id: 'F2' } }); await press(); await w.q("update whatsapp_billings set state = 'recheck', code = 'billing_funding_changed'"); await w.q("insert into whatsapp_billing_events (business_id, waba_id, event, code, by_name, created_at) values (1, '610', 'recheck', 'billing_funding_changed', 'x', now())")
  await w.q("update whatsapp_billings set state = 'problem', code = 'billing_payment_refused'"); meta({ fails: true }); await now('/admin/integrations/whatsapp/billing/retry', { kind: 'business_app' }); assert.notEqual((await row()).state, 'proven')
})

// ── With no button (owner, 2027-01-02) ──
const CHECK = '/admin/integrations/whatsapp/billing/check'
const look = async (who = owner, body = { kind: 'business_app' }) => { await w.q("delete from cache where key like '%whatsapp-billing-check%'"); const r = await who.post(CHECK, body); return r.json?.state ?? JSON.parse(r.text).state }
const asked = () => w.outside.calls.filter((c) => c.url.includes('primary_funding_id')).length
const sweep = async () => { await w.q("delete from cache where key like '%whatsapp-billing-check%'"); const at = (await w.one("select to_char(now() at time zone 'Asia/Muscat', 'YYYY-MM-DD HH24:MI:SS') as t")).t; return w.command(at, 'whatsapp:own-billing', '--waiting') }
test('he comes back from the page of payment: no card yet, then one; the number starts with no button, and the record says who said so', async () => {
  meta({ funding: {} }); assert.equal(await look(), 'waiting'); assert.equal((await row()).state, 'problem'); assert.equal((await card()).watch, true)
  meta(); assert.equal(await look(), 'ready'); const r = await row(); assert.equal(r.state, 'proven'); assert.match(r.evidence.kind, /قالت Meta/); assert.equal((await card()).card_seen, true); assert.equal((await card()).watch, false)
  assert.equal((await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.sends, true); assert.equal(await look(), 'ready')
})
test('Meta does not say the card is there: silence opens nothing, and the button stays', async () => {
  for (const url of ['primary_funding_id']) { meta(); w.outside.rules.unshift({ url, answer: { status: 400, json: { error: { code: 100 } } } }) }
  assert.equal(await look(), 'waiting'); assert.notEqual((await row()).state, 'proven'); assert.equal((await card()).may_request, true)
})
test('asked at most once in twenty seconds, whatever the page asks', async () => {
  meta({ funding: {} }); await look(); const n = asked(); for (let i = 0; i < 5; i++) await owner.post(CHECK, { kind: 'business_app' }); assert.equal(asked(), n)
})
test('what it may not open: Abaad’s own account, what Abaad stopped, a message Meta refused, a shop the platform closed it for', async () => {
  meta({ owner: '900' }); await look(); assert.notEqual((await row()).state, 'proven'); await w.q('delete from whatsapp_billing_events'); await w.q('delete from whatsapp_billings'); meta()
  await press(); await reopen(); await look(); await sweep(); assert.equal((await row()).code, 'billing_revoked'); await w.q('delete from whatsapp_billing_events'); await w.q('delete from whatsapp_billings')
  await press(); await w.q("update whatsapp_billings set state = 'problem', code = 'billing_payment_refused'"); await look(); await sweep(); assert.equal((await row()).code, 'billing_payment_refused'); await w.q('delete from whatsapp_billing_events'); await w.q('delete from whatsapp_billings')
  await off(); assert.equal(await look(), 'none'); await sweep(); assert.equal((await w.q("select 1 from whatsapp_billings where state = 'proven'")).length, 0)
})
test('what Abaad stopped after Meta showed the card is not lifted by the card', async () => { await look(); assert.equal((await row()).state, 'proven'); await reopen(); await look(); await sweep(); assert.equal((await row()).code, 'billing_revoked') })
test('he closed the page: the background finds the card; who is quiet is asked seldom, and another shop’s page asks nothing of this number', async () => {
  meta({ funding: {} }); await look(); meta(); await sweep(); assert.equal((await row()).state, 'problem', 'asked a moment ago')
  await w.q("update whatsapp_billings set checked_at = checked_at - interval '10 minutes'"); await sweep(); assert.equal((await row()).state, 'proven')
  await w.q('delete from whatsapp_billing_events'); await w.q('delete from whatsapp_billings'); await w.q('delete from cache'); meta({ funding: {} }); await sweep(); await w.q("update whatsapp_billings set checked_at = checked_at - interval '30 minutes'"); let n = asked(); await sweep(); assert.equal(asked(), n, 'not opened: six hours')
  await w.q("update whatsapp_billings set checked_at = checked_at - interval '6 hours'"); await sweep(); assert.ok(asked() > n); n = asked(); assert.equal(await look(neighbour), 'none'); assert.equal(asked(), n)
})
test('the schedule itself asks: at its minute, and only while somebody waits', async () => {
  meta({ funding: {} }); await look(); meta(); await w.q("update whatsapp_billings set checked_at = checked_at - interval '10 minutes'"); await w.q("delete from cache where key like '%whatsapp-billing-check%'")
  const day = (await w.one("select to_char(now() at time zone 'Asia/Muscat', 'YYYY-MM-DD') as d")).d; await w.q("update whatsapp_billings set checked_at = checked_at - interval '2 days'")
  const ran = await w.minutes(`${day} 11:05:00`); assert.equal((await row()).state, 'proven', ran.out); const n = asked(); await w.minutes(`${day} 11:15:00`); assert.equal(asked(), n, 'nobody waits')
})

// Meta shows the field of the card to some applications only (#10 to the others). What it says of the account's health is open to all
const DENIED = { url: 'primary_funding_id', answer: { status: 400, json: { error: { code: 10, message: 'x' } } } }
const health = (pay) => ({ url: 'health_status', answer: pay === null ? { status: 500, json: {} } : { json: { health_status: { can_send_message: pay ? 'BLOCKED' : 'AVAILABLE', entities: [{ entity_type: 'WABA', id: '610', can_send_message: pay ? 'BLOCKED' : 'AVAILABLE', ...(pay ? { errors: [{ error_code: 141006, error_description: 'payment' }] } : {}) }] } } } })
const says = (pay) => { meta(); w.outside.rules = [DENIED, health(pay), ...w.outside.rules] }
test('the field of the card is closed to us: Meta complained of the payment and then stopped, so the number starts; its replies were free meanwhile', async () => {
  says(true); assert.equal(await look(), 'waiting'); assert.deepEqual([(await row()).state, (await row()).code], ['problem', 'billing_no_payment_method']); assert.equal((await card()).free.limit, 1000)
  says(null); assert.equal(await look(), 'waiting'); says(false); assert.equal(await look(), 'ready'); assert.match((await row()).evidence.kind, /قالت Meta/)
})
test('it never complained, or does not answer: silence starts nothing; and a press while it complains is not taken as a card', async () => {
  says(false); assert.equal(await look(), 'waiting'); await sweep(); assert.notEqual((await row()).state, 'proven'); assert.equal((await card()).may_request, true)
  says(true); assert.notEqual((await press()).state, 'proven'); assert.equal((await card()).free.limit, 1000, 'his free replies stay')
})
test('who already sends is not asked about the card, and a complaint does not stop him', async () => {
  await press(); says(true); w.outside.calls.length = 0; await w.q("update whatsapp_billings set checked_at = checked_at - interval '2 days'"); await w.command((await w.one("select to_char(now() at time zone 'Asia/Muscat', 'YYYY-MM-DD HH24:MI:SS') as t")).t, 'whatsapp:own-billing')
  assert.equal((await row()).state, 'proven'); assert.ok(!w.outside.calls.some((c) => /fields=health_status/.test(c.url)))
})
test('the payer changed, or a partner came in: a card on the account does not start it again alone', async () => {
  for (const code of ['billing_owner_changed', 'billing_partner_added', 'billing_funding_changed']) {
    await look(); assert.equal((await row()).state, 'proven'); await w.q("update whatsapp_billings set state = 'recheck', code = $1, checked_at = null", [code]); await w.q("insert into whatsapp_billing_events (business_id, waba_id, event, code, by_name, created_at) values (1, '610', 'recheck', $1, 'x', now())", [code])
    assert.equal(await look(), 'none'); await sweep(); assert.equal((await row()).code, code); assert.equal((await card()).watch, false)
    await w.q("update whatsapp_billings set state = 'problem', code = 'billing_no_payment_method'"); await look(); await sweep(); assert.notEqual((await row()).state, 'proven', code + ', with another reason written over it'); await w.q('delete from whatsapp_billing_events'); await w.q('delete from whatsapp_billings')
  }
})
test('a trial keeps its limit: a card does not lift it', async () => {
  await look(); await w.q("update whatsapp_billings set state = 'unverified', evidence = null"); await w.q('delete from whatsapp_billing_events')
  await w.q("insert into whatsapp_billing_trials (business_id, waba_id, phone_number_id, opened_by_name, state, message_limit, messages_used, allowed_phones, opened_at, expires_at, created_at, updated_at) values (1, '610', '6190', 'x', 'open', 15, 15, '[]', now(), now() + interval '1 day', now(), now())")
  await look(); await sweep(); assert.notEqual((await row()).state, 'proven')
})
test('links that no longer answer do not hold the place of who waits', async () => {
  for (let i = 0; i < 12; i++) await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, access_token, status, billing_exempt, token_expires_at, connected_at, created_at, updated_at) values ('business', 2, $1, $1, $2, 'active', false, now() - interval '1 day', now(), now(), now())", ['77' + i, w.sealed('x')])
  await sweep(); assert.equal((await row()).state, 'proven')
})
