// A merchant who adds a card at Meta and goes on alone: opened by the platform, only after a real trial, and through the same
// questions the platform's own review asks. What Meta contradicts, or Abaad has stopped, does not open by the merchant's word.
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
const passed = () => w.q("insert into whatsapp_billing_trials (business_id, waba_id, phone_number_id, state, message_limit, messages_used, opened_at, expires_at, opened_by_name, allowed_phones, passed_at, created_at, updated_at) values (1, '999', '9990', 'passed', 15, 3, now(), now(), 'x', '[]', now(), now(), now())")
const on = async () => { await passed(); await boss.post(SWITCH, { enabled: true }); assert.equal((await w.one("select value from settings where key = 'whatsapp_billing_self'")).value, '1') }
const press = async (who = owner) => { await w.q('delete from cache'); await who.post(DONE, { kind: 'business_app' }); return row() }
const card = async () => (await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.billing
beforeEach(async () => {
  for (const t of ['whatsapp_billing_events', 'whatsapp_billings', 'whatsapp_billing_trials', 'cache', 'jobs']) await w.q(`delete from ${t}`); await w.q("delete from settings where key = 'whatsapp_billing_self'"); await w.q("delete from whatsapp_connections where owner_type = 'business'")
  await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, coexistence, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '610', '6190', '+968 9000 0009', $1, 'active', true, true, false, now(), now(), now())", [w.sealed('t')]); meta()
})

test('closed: as it always was, the request waits for Abaad', async () => { assert.equal((await card()).self, false); assert.equal((await press()).state, 'pending') })
test('it does not open before a real trial has passed, nor for anyone but the platform', async () => {
  await boss.post(SWITCH, { enabled: true }); assert.equal((await w.q("select 1 from settings where key = 'whatsapp_billing_self' and value = '1'")).length, 0)
  await passed(); assert.ok([302, 403, 404].includes((await owner.post(SWITCH, { enabled: true })).status)); assert.equal((await w.q("select 1 from settings where key = 'whatsapp_billing_self' and value = '1'")).length, 0)
})
test('open: the merchant presses once and the number sends; the record says it was his word', async () => {
  await on(); assert.deepEqual([(await card()).self, (await card()).may_request], [true, true]); const r = await press(); assert.equal(r.state, 'proven'); assert.match(r.evidence.kind ?? JSON.parse(r.evidence).kind, /أكّده التاجر بنفسه/)
  assert.equal((await owner.get('/admin/integrations/whatsapp-business')).json.props.business_app.sends, true); assert.equal((await w.q("select 1 from whatsapp_billing_events where event = 'confirmed'")).length, 1)
})
test('who asked before it was opened goes on alone too', async () => { assert.equal((await press()).state, 'pending'); await on(); assert.equal((await card()).may_request, true); assert.equal((await press()).state, 'proven') })
test('Meta says there is no card: told so, and after it is added the same button goes on', async () => {
  await on(); meta({ funding: {} }); assert.deepEqual([(await press()).state, (await row()).code], ['problem', 'billing_no_payment_method']); assert.equal((await card()).may_request, true); meta(); assert.equal((await press()).state, 'proven')
})
test('Meta refuses a message for the card: this number stops at once, and the merchant starts it again himself', async () => {
  await on(); await press(); const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '610', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: '6190' }, statuses: [{ id: 'wamid.1', status: 'failed', timestamp: String(Math.floor(Date.now() / 1000)), recipient_id: '1', errors: [{ code: 131042, title: 'payment' }] }] } }] }] })
  await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body }); assert.deepEqual([(await row()).state, (await row()).code], ['problem', 'billing_payment_refused'])
  assert.equal((await card()).may_retry, true); await owner.post('/admin/integrations/whatsapp/billing/retry', { kind: 'business_app' }); assert.equal((await row()).state, 'proven')
})
test('the account is Abaad’s, or Meta does not answer: it does not open', async () => {
  await on(); meta({ owner: '900' }); assert.notEqual((await press()).state, 'proven'); await w.q('delete from whatsapp_billings')
  meta({ fails: true }); assert.equal((await press()).state, 'pending')
})
test('what Abaad stopped is not lifted by the merchant', async () => {
  await on(); await press(); await w.q("update whatsapp_billings set state = 'recheck', code = 'billing_revoked'"); assert.equal((await card()).self, false); assert.notEqual((await press()).state, 'proven'); assert.equal((await card()).self, false); assert.notEqual((await press()).state, 'proven')
})
test('the trial is taken back, or the switch is closed: the next one waits for Abaad, and who runs goes on', async () => {
  await on(); await press(); await w.q("update whatsapp_billing_trials set revoked_at = now()"); assert.equal((await row()).state, 'proven'); await w.q('delete from whatsapp_billings'); assert.equal((await press()).state, 'pending')
  await w.q('update whatsapp_billing_trials set revoked_at = null'); await boss.post(SWITCH, { enabled: false }); await w.q('delete from whatsapp_billings'); assert.equal((await press()).state, 'pending')
})
test('another shop presses: nothing of this one changes', async () => { await on(); await neighbour.post(DONE, { kind: 'business_app' }); assert.equal((await w.q('select 1 from whatsapp_billings')).length, 0) })
