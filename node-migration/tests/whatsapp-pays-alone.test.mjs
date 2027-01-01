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
